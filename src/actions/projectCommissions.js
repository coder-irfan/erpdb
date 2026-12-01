'use server'

import { revalidatePath } from 'next/cache'

import { Prisma } from '@prisma/client'

import { i18n } from '@/configs/i18n'
import { getProjectsDictionary } from '@/data/dictionaries/projects'
import { authorizeAction } from '@/libs/actionAuthorization'
import {
  COMMISSION_STATUSES,
  COMMISSION_TRIGGERS,
  cancelUnpaidProjectCommissions,
  createEligibleCommissionDrafts
} from '@/libs/projectCommissions'
import { prisma } from '@/libs/prisma'
import { serializeData } from '@/libs/serialize'
import { roundMoneyDecimal, toMoneyDecimal } from '@/utils/formatCurrency'

const READ_PERMISSIONS = ['projects_commissions:read']
const MANAGE_PERMISSIONS = ['projects_commissions:manage']
const APPROVE_PERMISSIONS = ['projects_commissions:approve']
const REVERSE_PERMISSIONS = ['projects_commissions:reverse']
const MAX_REASON_LENGTH = 2000

const commissionSelect = {
  id: true,
  project_id: true,
  staff_id: true,
  staff_contract_id: true,
  finance_income_id: true,
  finance_salary_id: true,
  trigger_type: true,
  pay_type: true,
  pay_value: true,
  source_amount: true,
  amount: true,
  currency: true,
  exchange_rate: true,
  amount_base: true,
  earned_date: true,
  payroll_month: true,
  status: true,
  notes: true,
  approved_at: true,
  reversal_reason: true,
  created_at: true,
  updated_at: true,
  staff: { select: { id: true, first_name: true, last_name: true, position: true, profile_image: true } },
  staff_contract: { select: { id: true, contract_number: true } },
  finance_income: {
    select: { id: true, receipt_voucher_number: true, name: true, paid_amount: true, currency: true, payment_date: true }
  },
  finance_salary: { select: { id: true, timesheet_month: true, status: true } },
  approved_by_user: { select: { id: true, name: true, email: true } },
  reversal: { select: { id: true, status: true } },
  reversal_of: { select: { id: true, status: true } }
}

const localeFor = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)
const normalizeId = value => (typeof value === 'string' ? value.trim() : '')
const normalizeReason = value => (typeof value === 'string' ? value.trim() : '')

const getContext = async (payload, permissions) => {
  const locale = localeFor(payload?.locale)
  const dictionary = getProjectsDictionary(locale)
  const authorization = await authorizeAction(permissions)

  if (!authorization.authorized) {
    return {
      authorized: false,
      code: authorization.code,
      error:
        authorization.code === 'UNAUTHENTICATED'
          ? dictionary.messages.unauthenticated
          : dictionary.messages.forbidden,
      dictionary
    }
  }

  return { authorized: true, session: authorization.session, dictionary }
}

const revalidateCommissionPages = () => {
  revalidatePath('/[lang]/projects', 'page')
  revalidatePath('/[lang]/finance/salary', 'page')
  revalidatePath('/[lang]/hrm/staff', 'page')
}

const normalizeCommission = commission =>
  serializeData({
    ...commission,
    staff: {
      ...commission.staff,
      full_name: `${commission.staff.first_name} ${commission.staff.last_name}`.trim()
    }
  })

const message = (context, key, fallback) => context.dictionary.commissions?.messages?.[key] || fallback

const amountInPayrollCurrency = (commission, salary) => {
  if (commission.currency === salary.currency) return roundMoneyDecimal(commission.amount)
  if (salary.currency === 'AFN') return roundMoneyDecimal(commission.amount_base)

  const rate = toMoneyDecimal(salary.exchange_rate)

  return rate.greaterThan(0) ? roundMoneyDecimal(commission.amount_base.div(rate)) : new Prisma.Decimal(0)
}

const includeApprovedCommission = async (transaction, commission) => {
  const salary = await transaction.financesalary.findUnique({
    where: { staff_id_timesheet_month: { staff_id: commission.staff_id, timesheet_month: commission.payroll_month } },
    select: {
      id: true,
      status: true,
      currency: true,
      exchange_rate: true,
      commission_amount: true,
      payable_amount: true,
      amount_base: true
    }
  })

  if (!salary) return { included: false }
  if (salary.status !== 'DRAFT') return { included: false, locked: true }

  const payrollAmount = amountInPayrollCurrency(commission, salary)

  await transaction.financesalary.update({
    where: { id: salary.id },
    data: {
      commission_amount: roundMoneyDecimal(salary.commission_amount.add(payrollAmount)),
      payable_amount: roundMoneyDecimal(salary.payable_amount.add(payrollAmount)),
      amount_base: roundMoneyDecimal(salary.amount_base.add(commission.amount_base))
    }
  })
  await transaction.projectcommission.update({
    where: { id: commission.id },
    data: { status: COMMISSION_STATUSES.INCLUDED, finance_salary_id: salary.id }
  })

  return { included: true, salaryId: salary.id }
}

export const getProjectCommissions = async (projectId, payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const id = normalizeId(projectId)

  try {
    const [project, commissions, paidIncomes] = await Promise.all([
      prisma.project.findUnique({
        where: { id },
        select: { id: true, status: { select: { value: true } } }
      }),
      prisma.projectcommission.findMany({
        where: { project_id: id },
        select: commissionSelect,
        orderBy: [{ earned_date: 'desc' }, { created_at: 'desc' }]
      }),
      prisma.financeincome.findMany({
        where: {
          project_id: id,
          is_reversal: false,
          status: { in: ['PAID', 'PARTIAL'] },
          paid_amount: { gt: 0 },
          reversal: { is: null }
        },
        select: {
          id: true,
          receipt_voucher_number: true,
          name: true,
          paid_amount: true,
          currency: true,
          exchange_rate: true,
          payment_date: true
        },
        orderBy: { payment_date: 'desc' }
      })
    ])

    if (!project) return { success: false, code: 'NOT_FOUND', error: context.dictionary.messages.notFound }

    return {
      success: true,
      data: {
        commissions: commissions.map(normalizeCommission),
        paidIncomes: serializeData(paidIncomes),
        projectStatus: project.status.value
      }
    }
  } catch {
    return {
      success: false,
      code: 'COMMISSION_LOAD_FAILED',
      error: message(context, 'loadFailed', 'Commission records could not be loaded.')
    }
  }
}

export const generateProjectCommissionDrafts = async (projectId, payload = {}) => {
  const context = await getContext(payload, MANAGE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const id = normalizeId(projectId)
  const triggerType = payload?.trigger_type
  const incomeId = normalizeId(payload?.finance_income_id)

  if (!id || !Object.values(COMMISSION_TRIGGERS).includes(triggerType)) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: message(context, 'invalidTrigger', 'Choose a valid commission trigger.')
    }
  }

  try {
    const result = await prisma.$transaction(async transaction => {
      const project = await transaction.project.findUnique({
        where: { id },
        select: { id: true, status: { select: { value: true } } }
      })

      if (!project) return { error: 'NOT_FOUND' }
      if (triggerType === COMMISSION_TRIGGERS.PROJECT_APPROVED && project.status.value !== 'COMPLETED')
        return { error: 'PROJECT_NOT_COMPLETED' }

      const generated = await createEligibleCommissionDrafts(transaction, {
        projectId: id,
        triggerType,
        incomeId: incomeId || null,
        actorUserId: context.session.user.id
      })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'PROJECT_COMMISSION_DRAFTS_GENERATED',
          module: 'PROJECTS',
          details: { projectId: id, triggerType, incomeId: incomeId || null, ...generated }
        }
      })

      return generated
    })

    if (result.error === 'NOT_FOUND')
      return { success: false, code: result.error, error: context.dictionary.messages.notFound }
    if (result.error === 'PROJECT_NOT_COMPLETED')
      return {
        success: false,
        code: result.error,
        error: message(context, 'projectNotCompleted', 'Complete the project before generating completion commissions.')
      }

    revalidateCommissionPages()

    return {
      success: true,
      data: result,
      message:
        result.created > 0
          ? message(context, 'generated', 'Eligible commission drafts were created.')
          : message(context, 'nothingGenerated', 'No new eligible commissions were found.')
    }
  } catch {
    return {
      success: false,
      code: 'COMMISSION_GENERATION_FAILED',
      error: context.dictionary.messages.operationFailed
    }
  }
}

export const approveProjectCommission = async (commissionId, payload = {}) => {
  const context = await getContext(payload, APPROVE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const id = normalizeId(commissionId)

  try {
    const result = await prisma.$transaction(
      async transaction => {
        const commission = await transaction.projectcommission.findUnique({
          where: { id },
          select: {
            id: true,
            staff_id: true,
            payroll_month: true,
            status: true,
            amount: true,
            amount_base: true,
            currency: true,
            finance_salary_id: true
          }
        })

        if (!commission) return { error: 'NOT_FOUND' }
        if (commission.status !== COMMISSION_STATUSES.DRAFT) return { error: 'NOT_APPROVABLE' }

        const approved = await transaction.projectcommission.update({
          where: { id },
          data: {
            status: COMMISSION_STATUSES.APPROVED,
            approved_at: new Date(),
            approved_by_user_id: context.session.user.id
          },
          select: {
            id: true,
            staff_id: true,
            payroll_month: true,
            status: true,
            amount: true,
            amount_base: true,
            currency: true
          }
        })

        const inclusion = await includeApprovedCommission(transaction, approved)

        // Throw so Prisma rolls the approval update back as part of this transaction.
        if (inclusion.locked) {
          const error = new Error('PAYROLL_LOCKED')

          error.code = 'PAYROLL_LOCKED'
          throw error
        }

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'PROJECT_COMMISSION_APPROVED',
            module: 'PROJECTS',
            details: {
              commissionId: id,
              payrollMonth: commission.payroll_month,
              amount: commission.amount.toString(),
              currency: commission.currency,
              includedInPayroll: inclusion.included,
              financeSalaryId: inclusion.salaryId || null
            }
          }
        })

        return { included: inclusion.included }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    if (result.error === 'NOT_FOUND')
      return { success: false, code: result.error, error: message(context, 'notFound', 'Commission was not found.') }
    if (result.error === 'NOT_APPROVABLE')
      return {
        success: false,
        code: result.error,
        error: message(context, 'notApprovable', 'Only draft commissions can be approved.')
      }
    if (result.error === 'PAYROLL_LOCKED')
      return {
        success: false,
        code: result.error,
        error: message(context, 'payrollLocked', 'This payroll month is already finalized or paid.')
      }

    revalidateCommissionPages()

    return {
      success: true,
      data: result,
      message: result.included
        ? message(context, 'approvedAndIncluded', 'Commission approved and added to draft payroll.')
        : message(context, 'approved', 'Commission approved for payroll.')
    }
  } catch (error) {
    if (error?.code === 'PAYROLL_LOCKED')
      return {
        success: false,
        code: error.code,
        error: message(context, 'payrollLocked', 'This payroll month is already finalized or paid.')
      }

    return { success: false, code: 'COMMISSION_APPROVAL_FAILED', error: context.dictionary.messages.operationFailed }
  }
}

export const cancelProjectCommission = async (commissionId, payload = {}) => {
  const context = await getContext(payload, MANAGE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const id = normalizeId(commissionId)
  const reason = normalizeReason(payload?.reason)

  if (!reason || reason.length > MAX_REASON_LENGTH)
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: message(context, 'reasonRequired', 'Enter a short reason.')
    }

  try {
    const updated = await prisma.$transaction(async transaction => {
      const commission = await transaction.projectcommission.findUnique({
        where: { id },
        select: { id: true, project_id: true, status: true, finance_salary_id: true }
      })

      if (!commission) return null
      if (![COMMISSION_STATUSES.DRAFT, COMMISSION_STATUSES.APPROVED].includes(commission.status)) return false

      await transaction.projectcommission.update({
        where: { id },
        data: { status: COMMISSION_STATUSES.CANCELLED, notes: reason }
      })
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'PROJECT_COMMISSION_CANCELLED',
          module: 'PROJECTS',
          details: { commissionId: id, projectId: commission.project_id, reason }
        }
      })

      return true
    })

    if (updated === null)
      return { success: false, code: 'NOT_FOUND', error: message(context, 'notFound', 'Commission was not found.') }
    if (updated === false)
      return {
        success: false,
        code: 'COMMISSION_LOCKED',
        error: message(context, 'includedLocked', 'Included or paid commissions must be reversed through payroll.')
      }

    revalidateCommissionPages()

    return { success: true, message: message(context, 'cancelled', 'Commission cancelled.') }
  } catch {
    return { success: false, code: 'COMMISSION_CANCEL_FAILED', error: context.dictionary.messages.operationFailed }
  }
}

export const reverseUnpaidProjectCommissions = async (projectId, payload = {}) => {
  const context = await getContext(payload, REVERSE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const id = normalizeId(projectId)
  const reason = normalizeReason(payload?.reason)

  if (!id || !reason)
    return { success: false, code: 'VALIDATION_ERROR', error: message(context, 'reasonRequired', 'Enter a reason.') }

  const result = await prisma.$transaction(async transaction => {
    const cancelled = await cancelUnpaidProjectCommissions(transaction, { projectId: id, reason })

    await transaction.auditlog.create({
      data: {
        user_id: context.session.user.id,
        action: 'PROJECT_COMMISSIONS_CANCELLED',
        module: 'PROJECTS',
        details: { projectId: id, reason, count: cancelled.count }
      }
    })

    return cancelled
  })

  revalidateCommissionPages()

  return {
    success: true,
    data: { count: result.count },
    message: message(context, 'cancelled', 'Eligible commissions were cancelled.')
  }
}
