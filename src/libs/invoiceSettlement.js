import 'server-only'

import { Prisma } from '@prisma/client'

import { CENT_TOLERANCE, deriveSettlementStatus } from '@/libs/financialStatuses'
import { getSystemOption } from '@/libs/systemOptions'
import { toUtcDateOnly } from '@/utils/contractDuration'
import { roundMoney, subtractMoney, toFiniteNumber } from '@/utils/formatCurrency'

export class InvoiceSettlementError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'InvoiceSettlementError'
    this.code = code
  }
}

const getSettlementStatus = (paidAmount, invoiceAmount) => deriveSettlementStatus(invoiceAmount, paidAmount)

export const syncInvoiceSettlement = async (transaction, invoiceId, { allowReopen = false } = {}) => {
  if (!invoiceId) return null

  const invoice = await transaction.contractinvoice.findUnique({
    where: { id: invoiceId },
    select: {
      id: true,
      client_id: true,
      contract_id: true,
      invoice_type: true,
      amount: true,
      currency: true,
      issued_date: true,
      status: { select: { value: true } }
    }
  })

  if (!invoice) throw new InvoiceSettlementError('INVOICE_NOT_FOUND', 'Invoice not found.')

  const today = toUtcDateOnly(new Date())

  const legacyPayments = await transaction.financeincome.findMany({
    where: {
      invoice_id: invoiceId,
      OR: [
        { client_id: null },
        ...(invoice.invoice_type === 'CONTRACT' ? [{ contract_id: null }] : []),
        { payment_date: null }
      ]
    },
    select: {
      id: true,
      client_id: true,
      contract_id: true,
      payment_date: true,
      created_at: true
    }
  })

  for (const payment of legacyPayments) {
    const createdDate = toUtcDateOnly(payment.created_at)

    const fallbackPaymentDate =
      createdDate < invoice.issued_date ? invoice.issued_date : createdDate > today ? today : createdDate

    await transaction.financeincome.update({
      where: { id: payment.id },
      data: {
        client_id: payment.client_id || invoice.client_id,
        contract_id: invoice.invoice_type === 'DIRECT' ? null : payment.contract_id || invoice.contract_id,
        payment_date: payment.payment_date || fallbackPaymentDate
      }
    })
  }

  const [aggregate, invalidPayment] = await Promise.all([
    transaction.financeincome.aggregate({
      where: { invoice_id: invoiceId },
      _sum: { paid_amount: true }
    }),
    transaction.financeincome.findFirst({
      where: {
        invoice_id: invoiceId,
        OR: [
          { client_id: null },
          { client_id: { not: invoice.client_id } },
          ...(invoice.invoice_type === 'DIRECT'
            ? [{ contract_id: { not: null } }]
            : [{ contract_id: null }, { contract_id: { not: invoice.contract_id } }]),
          { currency: { not: invoice.currency } },
          { payment_date: null },
          { payment_date: { lt: invoice.issued_date } },
          { payment_date: { gt: today } }
        ]
      },
      select: { id: true }
    })
  ])

  if (invalidPayment) {
    throw new InvoiceSettlementError(
      'INVALID_INVOICE_PAYMENT_RELATION',
      'An invoice payment has inconsistent contract, client, currency, or payment-date data.'
    )
  }

  const invoiceAmount = roundMoney(invoice.amount)
  const paidAmount = roundMoney(aggregate._sum.paid_amount || 0)

  if (paidAmount - invoiceAmount > CENT_TOLERANCE) {
    throw new InvoiceSettlementError('INVOICE_OVERPAYMENT', 'The payment exceeds the invoice balance.')
  }

  const normalizedPaid = Math.min(invoiceAmount, Math.max(0, paidAmount))
  const remainingBalance = Math.max(0, subtractMoney(invoiceAmount, normalizedPaid))
  const statusValue = getSettlementStatus(normalizedPaid, invoiceAmount)

  if (invoice.status.value === 'CANCELLED') {
    if (normalizedPaid > CENT_TOLERANCE) {
      throw new InvoiceSettlementError(
        'ACCOUNTING_REVERSAL_REQUIRED',
        'A cancelled invoice cannot retain posted payments without an explicit accounting reversal.'
      )
    }

    return transaction.contractinvoice.update({
      where: { id: invoiceId },
      data: {
        paid_amount: new Prisma.Decimal(normalizedPaid),
        remaining_balance: new Prisma.Decimal(0)
      },
      select: {
        id: true,
        paid_amount: true,
        remaining_balance: true,
        status: { select: { id: true, label: true, value: true } }
      }
    })
  }

  // A paid invoice can only return to UNPAID through an explicit income refund
  // that posts a reversing journal entry. Ordinary edits and deletes cannot
  // silently roll back the invoice lifecycle.
  if (
    !allowReopen &&
    ['PARTIALLY_PAID', 'PAID'].includes(invoice.status.value) &&
    statusValue === 'UNPAID'
  ) {
    throw new InvoiceSettlementError(
      'INVOICE_STATUS_IMMUTABLE',
      'A partially paid or paid invoice cannot be reopened to unpaid.'
    )
  }

  const status = await getSystemOption(transaction, 'INVOICE_STATUS', statusValue)

  if (!status) {
    throw new InvoiceSettlementError(
      'INVOICE_STATUS_NOT_CONFIGURED',
      `The active ${statusValue} invoice status is not configured.`
    )
  }

  return transaction.contractinvoice.update({
    where: { id: invoiceId },
    data: {
      paid_amount: new Prisma.Decimal(normalizedPaid),
      remaining_balance: new Prisma.Decimal(remainingBalance),
      status_id: status.id
    },
    select: {
      id: true,
      paid_amount: true,
      remaining_balance: true,
      status: { select: { id: true, label: true, value: true } }
    }
  })
}

export const settlementTransactionOptions = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  maxWait: 10_000,
  timeout: 15_000
}
