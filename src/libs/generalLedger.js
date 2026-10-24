import 'server-only'

import { randomUUID } from 'node:crypto'

import { Prisma } from '@prisma/client'

import { roundMoneyDecimal, toMoneyDecimal } from '@/utils/formatCurrency'
import { toUtcDateOnly } from '@/utils/contractDuration'

const zero = () => new Prisma.Decimal(0)
const money = value => roundMoneyDecimal(value)

const nonNegativeMoney = (value, field) => {
  const amount = money(value)

  if (amount.lessThan(0)) throw new Error(`INVALID_LEDGER_${field}`)

  return amount
}

const equalMoney = (left, right) => money(left).equals(money(right))

export const createJournalId = () => `JRN-${randomUUID()}`

export const cashAccountCode = paymentMethod => {
  const kind = String(paymentMethod?.value || '').toUpperCase()
  const suffix = paymentMethod?.id ? `-${String(paymentMethod.id).slice(-12).toUpperCase()}` : ''

  return kind === 'BANK_TRANSFER' ? `CASH-BANK${suffix}` : `CASH-PETTY${suffix}`
}

const normalizeJournalLine = ({ line, currency, exchangeRate, defaults }) => {
  const debitAmount = nonNegativeMoney(line.debitAmount ?? 0, 'DEBIT_AMOUNT')
  const creditAmount = nonNegativeMoney(line.creditAmount ?? 0, 'CREDIT_AMOUNT')
  const debitBase = nonNegativeMoney(line.debitBase ?? 0, 'DEBIT_BASE')
  const creditBase = nonNegativeMoney(line.creditBase ?? 0, 'CREDIT_BASE')

  if (debitAmount.greaterThan(0) === creditAmount.greaterThan(0)) {
    throw new Error('INVALID_LEDGER_TRANSACTION_SIDE')
  }

  if (debitBase.greaterThan(0) === creditBase.greaterThan(0)) {
    throw new Error('INVALID_LEDGER_BASE_SIDE')
  }

  const isDebit = debitAmount.greaterThan(0)

  return {
    expense_id: line.expenseId || null,
    loan_id: line.loanId || defaults.loanId || null,
    loan_repayment_id: line.loanRepaymentId || defaults.loanRepaymentId || null,
    account_code: line.accountCode,
    entry_type: isDebit ? 'DEBIT' : 'CREDIT',
    transaction_amount: isDebit ? debitAmount : creditAmount,
    transaction_currency: currency,
    exchange_rate: toMoneyDecimal(exchangeRate),
    debit_amount: debitAmount,
    credit_amount: creditAmount,
    debit_base: debitBase,
    credit_base: creditBase,
    entry_date: defaults.entryDate,
    description: line.description || defaults.description,
    posted_by_user_id: defaults.postedByUserId || null
  }
}

/**
 * Creates an append-only journal header and a fully balanced set of ledger
 * lines. Values are kept as Prisma.Decimal through validation and persistence.
 */
export const postBalancedJournal = async (
  transaction,
  {
    journalId = createJournalId(),
    sourceType,
    sourceId = null,
    currency,
    exchangeRate,
    entryDate,
    description,
    postedByUserId = null,
    reversalOfJournalId = null,
    loanId = null,
    loanRepaymentId = null,
    lines
  }
) => {
  if (!sourceType || !currency || !Array.isArray(lines) || lines.length < 2) {
    throw new Error('INVALID_LEDGER_JOURNAL')
  }

  const date = toUtcDateOnly(entryDate) || new Date()
  const defaults = { entryDate: date, description, postedByUserId, loanId, loanRepaymentId }
  const entries = lines.map(line => normalizeJournalLine({ line, currency, exchangeRate, defaults }))

  const totals = entries.reduce(
    (result, entry) => ({
      debitAmount: result.debitAmount.plus(entry.debit_amount),
      creditAmount: result.creditAmount.plus(entry.credit_amount),
      debitBase: result.debitBase.plus(entry.debit_base),
      creditBase: result.creditBase.plus(entry.credit_base)
    }),
    { debitAmount: zero(), creditAmount: zero(), debitBase: zero(), creditBase: zero() }
  )

  if (!equalMoney(totals.debitAmount, totals.creditAmount) || !equalMoney(totals.debitBase, totals.creditBase)) {
    throw new Error('UNBALANCED_LEDGER_JOURNAL')
  }

  await transaction.generalledgerjournal.create({
    data: {
      id: journalId,
      source_type: sourceType,
      source_id: sourceId,
      transaction_currency: currency,
      exchange_rate: toMoneyDecimal(exchangeRate),
      entry_date: date,
      description,
      reversal_of_journal_id: reversalOfJournalId,
      posted_by_user_id: postedByUserId,
      entries: { create: entries }
    }
  })

  return journalId
}

export const postReversingJournal = async (
  transaction,
  {
    sourceJournalId,
    sourceType,
    sourceId = null,
    entryDate,
    description,
    postedByUserId = null,
    loanId = null,
    loanRepaymentId = null,
    expenseId = null
  }
) => {
  const source = await transaction.generalledgerjournal.findUnique({
    where: { id: sourceJournalId },
    select: {
      id: true,
      transaction_currency: true,
      exchange_rate: true,
      entries: {
        select: {
          account_code: true,
          debit_amount: true,
          credit_amount: true,
          debit_base: true,
          credit_base: true,
          loan_id: true
        }
      },
      reversals: { select: { id: true }, take: 1 }
    }
  })

  if (!source) throw new Error('LEDGER_JOURNAL_NOT_FOUND')
  if (source.reversals.length) throw new Error('LEDGER_JOURNAL_ALREADY_REVERSED')

  return postBalancedJournal(transaction, {
    sourceType,
    sourceId,
    currency: source.transaction_currency,
    exchangeRate: source.exchange_rate,
    entryDate,
    description,
    postedByUserId,
    reversalOfJournalId: source.id,
    loanId,
    loanRepaymentId,
    lines: source.entries.map(entry => ({
      expenseId: expenseId || null,
      accountCode: entry.account_code,
      debitAmount: entry.credit_amount,
      creditAmount: entry.debit_amount,
      debitBase: entry.credit_base,
      creditBase: entry.debit_base,
      loanId: entry.loan_id || loanId || null,
      description
    }))
  })
}
