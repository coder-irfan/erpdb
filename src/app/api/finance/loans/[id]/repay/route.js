import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { getFinanceLoanDictionary } from '@/data/dictionaries/financeLoan'
import { authorizeAction } from '@/libs/actionAuthorization'
import { applyLoanRepayment, LoanLedgerError, LOAN_REPAY_PERMISSIONS, normalizeLoan } from '@/libs/financeLoans'
import { cashAccountCode, postBalancedJournal } from '@/libs/generalLedger'
import { prisma } from '@/libs/prisma'
import { repayFinanceLoanSchema } from '@/schemas/financeLoan'
import { toUtcDateOnly } from '@/utils/contractDuration'
import { SYSTEM_BASE_CURRENCY, formatCurrency, normalizeToAfnDecimal } from '@/utils/formatCurrency'

const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')
const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })

export async function PATCH(request, routeContext) {
  const { id } = await routeContext.params
  let payload

  try { payload = await request.json() } catch { return errorResponse('Invalid request body.', 400, 'INVALID_REQUEST') }

  const dictionary = getFinanceLoanDictionary(localeFrom(payload?.locale))

  const repaymentExceedsBalanceMessage =
    dictionary.validation?.repaymentExceedsBalance ||
    'Repayment amount cannot exceed the remaining balance of {balance}.'

  const authorization = await authorizeAction(LOAN_REPAY_PERMISSIONS)

  if (!authorization.authorized) return errorResponse(authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated, authorization.code === 'FORBIDDEN' ? 403 : 401, authorization.code)

  const validation = safeParse(repayFinanceLoanSchema(dictionary.validation), {
    repayment_amount: String(payload?.repayment_amount ?? ''),
    source: payload?.source || 'MANUAL',
    repayment_date: payload?.repayment_date || new Date().toISOString().slice(0, 10),
    payment_method_id: payload?.payment_method_id || '',
    reference_id: payload?.reference_id || '',
    notes: payload?.notes || ''
  })

  if (!validation.success) return errorResponse(validation.issues[0]?.message, 400, 'VALIDATION_ERROR')

  const repaymentDate = toUtcDateOnly(validation.output.repayment_date)

  if (!repaymentDate) return errorResponse(dictionary.validation.dateInvalid, 400, 'INVALID_REPAYMENT_DATE')

  const source = validation.output.source === 'MANUAL_BANK' ? 'MANUAL_BANK' : 'MANUAL_CASH'

  const referenceId = validation.output.reference_id

  try {
    const executionTimestamp = new Date()

    const result = await prisma.$transaction(async transaction => {
      const applied = await applyLoanRepayment(transaction, {
        loanId: id,
        amount: validation.output.repayment_amount,
        source,
        repaymentDate,
        paymentMethodId: validation.output.payment_method_id || null,
        referenceId,
        createdByUserId: authorization.session.user.id,
        notes: validation.output.notes,
        baseCurrency: SYSTEM_BASE_CURRENCY,
        fxSnapshotAt: executionTimestamp
      })

      let interestExpenseId = null

      if (applied.interestAmount > 0.005) {
        const expenseType = await transaction.option.upsert({
          where: { category_value: { category: 'EXPENSE_TYPE', value: 'LOAN_INTEREST_EXPENSE' } },
          update: { label: 'Loan Interest Expense', is_active: true },
          create: {
            category: 'EXPENSE_TYPE',
            label: 'Loan Interest Expense',
            value: 'LOAN_INTEREST_EXPENSE',
            color_code: 'warning',
            sort_order: 10,
            is_active: true
          },
          select: { id: true }
        })

        const interestAmount = new Prisma.Decimal(applied.interestAmount)

        const interestBase = normalizeToAfnDecimal(
          applied.interestAmount,
          applied.loan.currency,
          applied.repayment.exchange_rate
        )

        const paymentMethod = await transaction.option.findFirst({
          where: { id: validation.output.payment_method_id || undefined, category: 'PAYMENT_METHOD', is_active: true },
          select: { id: true, label: true, value: true }
        })

        if (!paymentMethod) throw new LoanLedgerError('PAYMENT_METHOD_REQUIRED', 'Select a valid cash wallet or bank account.')

        const payee =
          applied.loan.entity_name ||
          [applied.loan.staff?.first_name, applied.loan.staff?.last_name].filter(Boolean).join(' ') ||
          'Loan lender'

        const expense = await transaction.financeexpense.create({
          data: {
            voucher_number: `EXP-LI-${applied.repayment.id.slice(-12).toUpperCase()}`,
            payment_method_id: validation.output.payment_method_id || null,
            vendor_payee: payee,
            approval_status: 'PAID',
            approved_at: repaymentDate,
            paid_at: repaymentDate,
            expense_date: repaymentDate,
            details: `Interest component for loan repayment ${applied.loan.loan_number}`,
            expense_type_id: expenseType.id,
            quantity: 1,
            unit_price: interestAmount,
            sub_total: interestAmount,
            currency: applied.loan.currency,
            exchange_rate: applied.repayment.exchange_rate,
            fx_snapshot_at: executionTimestamp,
            amount_base: interestBase
          },
          select: { id: true }
        })

        await postBalancedJournal(transaction, {
          sourceType: 'LOAN_INTEREST_EXPENSE',
          sourceId: expense.id,
          currency: applied.loan.currency,
          exchangeRate: applied.repayment.exchange_rate,
          entryDate: repaymentDate,
          description: `Interest expense for loan ${applied.loan.loan_number}`,
          postedByUserId: authorization.session.user.id,
          loanId: applied.loan.id,
          loanRepaymentId: applied.repayment.id,
          lines: [
            { expenseId: expense.id, accountCode: 'EXPENSE-LOAN-INTEREST', debitAmount: interestAmount, debitBase: interestBase, description: `Interest expense for loan ${applied.loan.loan_number}` },
            { expenseId: expense.id, accountCode: cashAccountCode(paymentMethod), creditAmount: interestAmount, creditBase: interestBase, description: `Interest paid via ${paymentMethod.label}` }
          ]
        })

        interestExpenseId = expense.id
      }

      await transaction.auditlog.create({ data: { user_id: authorization.session.user.id, action: 'FINANCE_LOAN_REPAYMENT_RECORDED', module: 'FINANCE', details: { loanId: id, repaymentId: applied.repayment.id, appliedAmount: applied.appliedAmount, principalAmount: applied.principalAmount, interestAmount: applied.interestAmount, interestExpenseId, amountBaseAfn: applied.repayment.amount_base.toString(), fxRate: applied.repayment.exchange_rate.toString(), fxSnapshotAt: executionTimestamp.toISOString(), source, referenceId, executedByUserId: authorization.session.user.id } } })

      return applied
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

    return Response.json({ success: true, data: normalizeLoan(result.loan), appliedAmount: result.appliedAmount, principalAmount: result.principalAmount, interestAmount: result.interestAmount, repaymentId: result.repayment.id, message: dictionary.messages.repaid })
  } catch (error) {
    if (error instanceof LoanLedgerError) {
      const status = error.code === 'LOAN_NOT_FOUND' ? 404 : error.code === 'LOAN_OVERPAYMENT' ? 400 : 409

      const message =
        error.code === 'LOAN_OVERPAYMENT'
          ? repaymentExceedsBalanceMessage.replace(
              '{balance}',
              formatCurrency(error.remainingBalance, localeFrom(payload?.locale), error.currency)
            )
          : error.code === 'LOAN_NOT_ACTIVE'
            ? dictionary.messages.loanNotActive
            : error.code === 'REPAYMENT_REFERENCE_REQUIRED'
              ? dictionary.validation.paymentReferenceRequired
              : error.code === 'DUPLICATE_REPAYMENT_REFERENCE'
                ? dictionary.messages.duplicatePaymentReference
          : error.message

      return errorResponse(message, status, error.code)
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return errorResponse(dictionary.messages.repaymentBlocked, 409, 'DUPLICATE_REPAYMENT_REFERENCE')
    }

    return errorResponse(dictionary.messages.operationFailed, 500, 'LOAN_REPAYMENT_FAILED')
  }
}
