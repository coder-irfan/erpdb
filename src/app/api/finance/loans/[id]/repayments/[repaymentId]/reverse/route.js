import { getFinanceLoanDictionary } from '@/data/dictionaries/financeLoan'
import { authorizeAction } from '@/libs/actionAuthorization'
import { LoanLedgerError, LOAN_REPAY_PERMISSIONS, normalizeLoan, reverseManualLoanRepayment } from '@/libs/financeLoans'
import { prisma } from '@/libs/prisma'
import { toUtcDateOnly } from '@/utils/contractDuration'

const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')
const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })

const messageFor = (dictionary, error) => {
  const messages = {
    REVERSAL_REASON_REQUIRED: dictionary.validation.reversalReasonRequired,
    INVALID_REVERSAL_DATE: dictionary.validation.reversalDateInvalid,
    REPAYMENT_NOT_FOUND: dictionary.messages.repaymentNotFound,
    REPAYMENT_NOT_REVERSIBLE: dictionary.messages.repaymentNotReversible,
    REPAYMENT_ALREADY_REVERSED: dictionary.messages.repaymentAlreadyReversed,
    REPAYMENT_REVERSAL_ORDER: dictionary.messages.repaymentReversalOrder
  }

  return messages[error.code] || error.message || dictionary.messages.operationFailed
}

export async function PATCH(request, routeContext) {
  const { id, repaymentId } = await routeContext.params
  let payload

  try {
    payload = await request.json()
  } catch {
    return errorResponse('Invalid request body.', 400, 'INVALID_REQUEST')
  }

  const dictionary = getFinanceLoanDictionary(localeFrom(payload?.locale))
  const authorization = await authorizeAction(LOAN_REPAY_PERMISSIONS)

  if (!authorization.authorized) {
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )
  }

  const reason = typeof payload?.reason === 'string' ? payload.reason : ''
  const reversalDate = toUtcDateOnly(payload?.reversal_date)

  try {
    const result = await prisma.$transaction(async transaction => {
      const reversed = await reverseManualLoanRepayment(transaction, {
        loanId: id,
        repaymentId,
        reversalDate,
        reason,
        createdByUserId: authorization.session.user.id
      })

      await transaction.auditlog.create({
        data: {
          user_id: authorization.session.user.id,
          action: 'FINANCE_LOAN_REPAYMENT_REVERSED',
          module: 'FINANCE',
          details: {
            loanId: id,
            originalRepaymentId: reversed.originalRepaymentId,
            reversalRepaymentId: reversed.reversalRepaymentId,
            reversedAmount: reversed.reversedAmount,
            currency: reversed.currency,
            reason,
            reversalDate: reversalDate?.toISOString() || null,
            executedByUserId: authorization.session.user.id
          }
        }
      })

      return reversed
    })

    return Response.json({
      success: true,
      data: normalizeLoan(result.loan),
      message: dictionary.messages.repaymentReversed
    })
  } catch (error) {
    if (error instanceof LoanLedgerError) {
      const validationError = ['REVERSAL_REASON_REQUIRED', 'INVALID_REVERSAL_DATE'].includes(error.code)

      return errorResponse(messageFor(dictionary, error), validationError ? 400 : 409, error.code)
    }

    return errorResponse(dictionary.messages.operationFailed, 500, 'LOAN_REPAYMENT_REVERSAL_FAILED')
  }
}
