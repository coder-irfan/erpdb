import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { getFinanceLoanDictionary } from '@/data/dictionaries/financeLoan'
import { authorizeAction } from '@/libs/actionAuthorization'
import {
  applyLoanStatusTransition,
  cleanLoanText,
  getLoanSetup,
  LoanLedgerError,
  LOAN_APPROVE_PERMISSIONS,
  LOAN_DELETE_PERMISSIONS,
  LOAN_READ_PERMISSIONS,
  LOAN_STATUS_PERMISSIONS,
  LOAN_STATUS_VALUES,
  LOAN_UPDATE_PERMISSIONS,
  loanPayload,
  loanSelect,
  normalizeLoan,
  redactLoanForViewer,
  postLoanCancellationLedgerEntries,
  postLoanFundingLedgerEntries,
  prepareLoanData
} from '@/libs/financeLoans'
import { prisma } from '@/libs/prisma'
import { createFinanceLoanSchema } from '@/schemas/financeLoan'
import { toUtcDateOnly } from '@/utils/contractDuration'

const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')
const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })

export async function GET(request, routeContext) {
  const { id } = await routeContext.params
  const dictionary = getFinanceLoanDictionary(localeFrom(request.nextUrl.searchParams.get('locale')))
  const authorization = await authorizeAction(LOAN_READ_PERMISSIONS)

  if (!authorization.authorized)
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  const loan = await prisma.financeloan.findUnique({ where: { id }, select: loanSelect })

  if (!loan) return errorResponse(dictionary.messages.notFound, 404, 'LOAN_NOT_FOUND')

  const normalizedLoan = redactLoanForViewer(normalizeLoan(loan), authorization.session)

  if (!normalizedLoan) return errorResponse(dictionary.messages.forbidden, 403, 'FORBIDDEN')

  return Response.json({ success: true, data: normalizedLoan })
}

export async function PUT(request, routeContext) {
  const { id } = await routeContext.params
  let payload

  try {
    payload = await request.json()
  } catch {
    return errorResponse('Invalid request body.', 400, 'INVALID_REQUEST')
  }

  const dictionary = getFinanceLoanDictionary(localeFrom(payload?.locale))
  const authorization = await authorizeAction(LOAN_UPDATE_PERMISSIONS)

  if (!authorization.authorized)
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  try {
    const [current, setup] = await Promise.all([
      prisma.financeloan.findUnique({
        where: { id },
        select: {
          id: true,
          loan_type: true,
          total_amount: true,
          repaid_amount: true,
          currency: true,
          exchange_rate: true,
          amount_base: true,
          status: { select: { value: true } }
        }
      }),
      getLoanSetup()
    ])

    if (!current) return errorResponse(dictionary.messages.notFound, 404, 'LOAN_NOT_FOUND')

    if (current.status.value !== 'REQUESTED') {
      return errorResponse(
        dictionary.messages.repaymentLocked || dictionary.messages.deleteBlocked,
        409,
        'LOAN_TERMS_LOCKED'
      )
    }

    if (payload?.loan_type && payload.loan_type !== current.loan_type) {
      return errorResponse(dictionary.validation.statusInvalid, 409, 'LOAN_TYPE_LOCKED')
    }

    const validation = safeParse(createFinanceLoanSchema(dictionary.validation), loanPayload(payload, setup))

    if (!validation.success) return errorResponse(validation.issues[0]?.message, 400, 'VALIDATION_ERROR')

    const prepared = await prepareLoanData(validation.output, dictionary.validation, setup, current)

    if (!prepared.success) return errorResponse(prepared.error, 400, 'VALIDATION_ERROR')

    const updated = await prisma.$transaction(async transaction => {
      await transaction.loanrepaymentschedule.deleteMany({ where: { loan_id: id } })

      const loan = await transaction.financeloan.update({ where: { id }, data: prepared.data, select: loanSelect })

      if (prepared.schedule.length > 0) {
        await transaction.loanrepaymentschedule.createMany({
          data: prepared.schedule.map(item => ({
            ...item,
            loan_id: id,
            opening_principal: new Prisma.Decimal(item.opening_principal),
            principal_amount: new Prisma.Decimal(item.principal_amount),
            interest_amount: new Prisma.Decimal(item.interest_amount),
            payment_amount: new Prisma.Decimal(item.payment_amount),
            remaining_principal: new Prisma.Decimal(item.remaining_principal)
          }))
        })
      }

      const refreshed = await transaction.financeloan.findUnique({ where: { id }, select: loanSelect })

      await transaction.auditlog.create({
        data: {
          user_id: authorization.session.user.id,
          action: 'FINANCE_LOAN_UPDATED',
          module: 'FINANCE',
          details: { loanId: id, executedByUserId: authorization.session.user.id }
        }
      })

      return refreshed || loan
    })

    return Response.json({ success: true, data: normalizeLoan(updated), message: dictionary.messages.updated })
  } catch {
    return errorResponse(dictionary.messages.operationFailed, 500, 'LOAN_UPDATE_FAILED')
  }
}

export async function PATCH(request, routeContext) {
  const { id } = await routeContext.params
  let payload

  try {
    payload = await request.json()
  } catch {
    return errorResponse('Invalid request body.', 400, 'INVALID_REQUEST')
  }

  const dictionary = getFinanceLoanDictionary(localeFrom(payload?.locale))
  const nextStatus = String(payload?.status || '').toUpperCase()

  const authorization = await authorizeAction(
    ['APPROVED', 'ACTIVE'].includes(nextStatus) ? LOAN_APPROVE_PERMISSIONS : LOAN_STATUS_PERMISSIONS
  )

  if (!authorization.authorized)
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  if (!LOAN_STATUS_VALUES.includes(nextStatus)) {
    return errorResponse(
      dictionary.validation.statusInvalid || dictionary.messages.invalidRelation,
      400,
      'INVALID_LOAN_STATUS'
    )
  }

  try {
    const approver = await prisma.hrmstaff.findUnique({
      where: { user_id: authorization.session.user.id },
      select: { id: true }
    })

    const loan = await prisma.$transaction(
      async transaction => {
        const before = await transaction.financeloan.findUnique({
          where: { id },
          select: {
            id: true,
            loan_type: true,
            funding_payment_method_id: true,
            issue_date: true,
            status: { select: { value: true } }
          }
        })

        if (!before) throw new LoanLedgerError('LOAN_NOT_FOUND', 'Loan not found.')

        const cancellationReason = nextStatus === 'CANCELLED' ? cleanLoanText(payload?.reason) : ''

        const cancellationDate =
          nextStatus === 'CANCELLED' && before.status.value === 'ACTIVE' ? toUtcDateOnly(payload?.effective_date) : null

        if (nextStatus === 'CANCELLED' && !cancellationReason) {
          throw new LoanLedgerError('CANCELLATION_REASON_REQUIRED', 'A cancellation reason is required.')
        }

        if (
          nextStatus === 'CANCELLED' &&
          before.status.value === 'ACTIVE' &&
          (!cancellationDate || cancellationDate < before.issue_date || cancellationDate > toUtcDateOnly(new Date()))
        ) {
          throw new LoanLedgerError(
            'INVALID_CANCELLATION_DATE',
            'Select an effective date between the loan issue date and today.'
          )
        }

        const activatesLoan = before.status.value === 'APPROVED' && nextStatus === 'ACTIVE'

        let payoutMethod = null

        if (activatesLoan) {
          payoutMethod = await transaction.option.findFirst({
            where: {
              id:
                (before.loan_type === 'STAFF' ? payload?.payout_payment_method_id : before.funding_payment_method_id) ||
                '',
              category: 'PAYMENT_METHOD',
              value: { in: ['CASH', 'BANK_TRANSFER'] },
              is_active: true
            },
            select: { id: true, label: true, value: true }
          })

          if (!payoutMethod) {
            throw new LoanLedgerError('PAYOUT_ACCOUNT_REQUIRED', 'Select a valid cash wallet or bank account.')
          }
        }

        let updated = await applyLoanStatusTransition(transaction, {
          loanId: id,
          nextStatusValue: nextStatus,
          approvedById: approver?.id || null
        })

        if (activatesLoan && payoutMethod) {
          updated = await transaction.financeloan.update({
            where: { id },
            data: { funding_payment_method_id: payoutMethod.id },
            select: loanSelect
          })

          await postLoanFundingLedgerEntries(transaction, {
            loan: updated,
            paymentMethod: payoutMethod,
            postedByUserId: authorization.session.user.id
          })
        }

        let ledgerReversalPosted = false

        if (nextStatus === 'CANCELLED' && before.status.value === 'ACTIVE') {
          const fundingLedgerCount = await transaction.generalledgerentry.count({ where: { loan_id: id } })

          if (fundingLedgerCount > 0) {
            const fundingPaymentMethod = await transaction.option.findFirst({
              where: {
                id: updated.funding_payment_method_id || before.funding_payment_method_id || '',
                category: 'PAYMENT_METHOD'
              },
              select: { id: true, label: true, value: true }
            })

            if (!fundingPaymentMethod) {
              throw new LoanLedgerError(
                'CANCELLATION_PAYMENT_METHOD_MISSING',
                'This loan cannot be cancelled because its original cash account is unavailable.'
              )
            }

            await postLoanCancellationLedgerEntries(transaction, {
              loan: updated,
              paymentMethod: fundingPaymentMethod,
              postedByUserId: authorization.session.user.id,
              reason: cancellationReason,
              cancellationDate
            })
            ledgerReversalPosted = true
          }
        }

        await transaction.auditlog.create({
          data: {
            user_id: authorization.session.user.id,
            action: activatesLoan ? 'FINANCE_LOAN_DISBURSED' : 'FINANCE_LOAN_STATUS_UPDATED',
            module: 'FINANCE',
            details: {
              loanId: id,
              fromStatus: before.status.value,
              toStatus: nextStatus,
              ledgerReversalPosted,
              cancellationReason: nextStatus === 'CANCELLED' ? cancellationReason : null,
              cancellationEffectiveDate: cancellationDate?.toISOString() || null,
              ...(payoutMethod
                ? {
                    payoutPaymentMethodId: payoutMethod.id,
                    payoutAccount: payoutMethod.label,
                    payoutAccountType: payoutMethod.value
                  }
                : {})
            }
          }
        })

        return updated
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    return Response.json({ success: true, data: normalizeLoan(loan), message: dictionary.messages.updated })
  } catch (error) {
    if (error instanceof LoanLedgerError) {
      const status =
        error.code === 'LOAN_NOT_FOUND'
          ? 404
          : ['CANCELLATION_REASON_REQUIRED', 'INVALID_CANCELLATION_DATE'].includes(error.code)
            ? 400
            : 409

      const message =
        error.code === 'CANCELLATION_REASON_REQUIRED'
          ? dictionary.validation.cancellationReasonRequired || dictionary.validation.required
          : error.code === 'INVALID_CANCELLATION_DATE'
            ? dictionary.validation.cancellationDateInvalid || dictionary.validation.dateInvalid
            : error.message

      return errorResponse(message, status, error.code)
    }

    return errorResponse(dictionary.messages.operationFailed, 500, 'LOAN_STATUS_UPDATE_FAILED')
  }
}

export async function DELETE(request, routeContext) {
  const { id } = await routeContext.params
  const dictionary = getFinanceLoanDictionary(localeFrom(request.nextUrl.searchParams.get('locale')))
  const authorization = await authorizeAction(LOAN_DELETE_PERMISSIONS)

  if (!authorization.authorized)
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  try {
    await prisma.$transaction(
      async transaction => {
        const loan = await transaction.financeloan.findUnique({
          where: { id },
          select: {
            id: true,
            loan_number: true,
            loan_type: true,
            status: { select: { value: true } },
            repayments: { select: { id: true } },
            repayment_schedule: { select: { id: true } }
          }
        })

        if (!loan) throw new LoanLedgerError('LOAN_NOT_FOUND', 'Loan not found.')

        const repaymentIds = loan.repayments.map(repayment => repayment.id)
        const scheduleIds = loan.repayment_schedule.map(installment => installment.id)

        const ledgerJournals = await transaction.generalledgerjournal.findMany({
          where: {
            entries: {
              some: {
                OR: [{ loan_id: id }, ...(repaymentIds.length ? [{ loan_repayment_id: { in: repaymentIds } }] : [])]
              }
            }
          },
          select: {
            id: true,
            entries: { select: { loan_id: true, loan_repayment_id: true } }
          }
        })

        const journalIds = ledgerJournals.map(journal => journal.id)

        const includesUnrelatedLedgerEntry = ledgerJournals.some(journal =>
          journal.entries.some(
            entry => entry.loan_id !== id && (!entry.loan_repayment_id || !repaymentIds.includes(entry.loan_repayment_id))
          )
        )

        if (includesUnrelatedLedgerEntry) {
          throw new LoanLedgerError(
            'LOAN_HARD_DELETE_BLOCKED',
            'This loan shares a ledger journal with another record and cannot be permanently deleted.'
          )
        }

        if (journalIds.length) {
          const externalReversalCount = await transaction.generalledgerjournal.count({
            where: {
              id: { notIn: journalIds },
              reversal_of_journal_id: { in: journalIds }
            }
          })

          if (externalReversalCount) {
            throw new LoanLedgerError(
              'LOAN_HARD_DELETE_BLOCKED',
              'This loan has ledger reversals linked to another record and cannot be permanently deleted.'
            )
          }

          await transaction.generalledgerjournal.updateMany({
            where: { id: { in: journalIds } },
            data: { reversal_of_journal_id: null }
          })
          await transaction.generalledgerentry.deleteMany({ where: { journal_id: { in: journalIds } } })
          await transaction.generalledgerjournal.deleteMany({ where: { id: { in: journalIds } } })
        }

        await transaction.notification.deleteMany({
          where: {
            OR: [
              { entity_type: 'LOAN', entity_id: id },
              ...(scheduleIds.length ? [{ entity_type: 'LOAN_INSTALLMENT', entity_id: { in: scheduleIds } }] : []),
              { action_url: { contains: `loan=${id}` } }
            ]
          }
        })

        await transaction.financeloan.delete({ where: { id } })
        await transaction.auditlog.create({
          data: {
            user_id: authorization.session.user.id,
            action: 'FINANCE_LOAN_PERMANENTLY_DELETED',
            module: 'FINANCE',
            details: {
              loanId: id,
              loanNumber: loan.loan_number,
              loanType: loan.loan_type,
              status: loan.status.value,
              deletedByUserId: authorization.session.user.id,
              deletedRepayments: repaymentIds.length,
              deletedScheduleItems: scheduleIds.length,
              deletedLedgerJournals: journalIds.length
            }
          }
        })
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    return Response.json({ success: true, message: dictionary.messages.deleted })
  } catch (error) {
    if (error instanceof LoanLedgerError) {
      const status = error.code === 'LOAN_NOT_FOUND' ? 404 : 409

      const message =
        error.code === 'LOAN_HARD_DELETE_BLOCKED'
          ? dictionary.messages.hardDeleteBlocked || error.message
          : error.message

      return errorResponse(message, status, error.code)
    }

    return errorResponse(dictionary.messages.operationFailed, 500, 'LOAN_DELETE_FAILED')
  }
}
