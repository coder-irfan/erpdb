import { Prisma } from '@prisma/client'

import { SYSTEM_BASE_CURRENCY, normalizeToAfnDecimal, roundMoneyDecimal, toMoneyDecimal } from '@/utils/formatCurrency'
import { toUtcDateOnly } from '@/utils/utcDate'

export const COMMISSION_STATUSES = Object.freeze({
  DRAFT: 'DRAFT',
  APPROVED: 'APPROVED',
  INCLUDED: 'INCLUDED',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED',
  REVERSED: 'REVERSED'
})

export const COMMISSION_TRIGGERS = Object.freeze({
  PROJECT_APPROVED: 'PROJECT_APPROVED',
  PAYMENT_COLLECTED: 'PAYMENT_COLLECTED'
})

const contractIsEffectiveOn = date => ({
  start_date: { lte: date },
  AND: [
    { OR: [{ end_date: null }, { end_date: { gte: date } }] },
    { OR: [{ termination_date: null }, { termination_date: { gte: date } }] }
  ]
})

const monthFor = date => date.toISOString().slice(0, 7)

const toTargetCurrency = ({ amount, currency, exchangeRate, targetCurrency, targetExchangeRate }) => {
  const amountBase = normalizeToAfnDecimal(amount, currency, exchangeRate)

  if (targetCurrency === SYSTEM_BASE_CURRENCY) return roundMoneyDecimal(amountBase)

  const rate = toMoneyDecimal(targetExchangeRate)

  return rate.greaterThan(0) ? roundMoneyDecimal(amountBase.div(rate)) : new Prisma.Decimal(0)
}

const commissionDedupeKey = ({ triggerType, projectId, staffId, contractId, incomeId, payType }) =>
  triggerType === COMMISSION_TRIGGERS.PAYMENT_COLLECTED && payType === 'PERCENTAGE'
    ? `${triggerType}:${incomeId}:${staffId}:${contractId}`
    : `${triggerType}:${projectId}:${staffId}:${contractId}`

export const createEligibleCommissionDrafts = async (
  transaction,
  { projectId, triggerType, eventDate = new Date(), incomeId = null, actorUserId = null }
) => {
  const earnedDate = toUtcDateOnly(eventDate)

  if (!earnedDate || !Object.values(COMMISSION_TRIGGERS).includes(triggerType)) return { created: 0, skipped: 0 }

  const project = await transaction.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      project_manager_id: true,
      budget: true,
      currency: true,
      exchange_rate: true,
      members: { select: { staff_id: true } }
    }
  })

  if (!project) return { created: 0, skipped: 0 }

  let sourceAmount = project.budget
  let sourceCurrency = project.currency
  let sourceExchangeRate = project.exchange_rate
  let income = null

  if (triggerType === COMMISSION_TRIGGERS.PAYMENT_COLLECTED) {
    if (!incomeId) return { created: 0, skipped: 0 }

    income = await transaction.financeincome.findFirst({
      where: {
        id: incomeId,
        project_id: projectId,
        is_reversal: false,
        status: { in: ['PAID', 'PARTIAL'] },
        paid_amount: { gt: 0 }
      },
      select: {
        id: true,
        paid_amount: true,
        currency: true,
        exchange_rate: true,
        payment_date: true
      }
    })

    if (!income) return { created: 0, skipped: 0 }
    sourceAmount = income.paid_amount
    sourceCurrency = income.currency
    sourceExchangeRate = income.exchange_rate
  }

  const staffIds = [...new Set([project.project_manager_id, ...project.members.map(member => member.staff_id)].filter(Boolean))]

  if (!staffIds.length) return { created: 0, skipped: 0 }

  const contracts = await transaction.hrmstaffcontract.findMany({
    where: {
      staff_id: { in: staffIds },
      compensation_type: { in: ['PROJECT_ONLY', 'FIXED_PLUS_PROJECT'] },
      project_pay_type: { in: ['FIXED', 'PERCENTAGE'] },
      project_pay_trigger: triggerType,
      status: { is: { value: 'ACTIVE' } },
      ...contractIsEffectiveOn(earnedDate)
    },
    select: {
      id: true,
      staff_id: true,
      project_pay_type: true,
      project_pay_value: true,
      salary_currency: true,
      salary_exchange_rate: true
    },
    orderBy: { start_date: 'desc' }
  })

  const latestByStaff = new Map()

  contracts.forEach(contract => {
    if (!latestByStaff.has(contract.staff_id)) latestByStaff.set(contract.staff_id, contract)
  })

  let created = 0
  let skipped = 0

  for (const contract of latestByStaff.values()) {
    const sourceInContractCurrency = toTargetCurrency({
      amount: sourceAmount,
      currency: sourceCurrency,
      exchangeRate: sourceExchangeRate,
      targetCurrency: contract.salary_currency,
      targetExchangeRate: contract.salary_exchange_rate
    })

    const commissionAmount =
      contract.project_pay_type === 'PERCENTAGE'
        ? roundMoneyDecimal(sourceInContractCurrency.mul(contract.project_pay_value).div(100))
        : roundMoneyDecimal(contract.project_pay_value)

    if (commissionAmount.lessThanOrEqualTo(0)) {
      skipped += 1
      continue
    }

    const dedupeKey = commissionDedupeKey({
      triggerType,
      projectId,
      staffId: contract.staff_id,
      contractId: contract.id,
      incomeId,
      payType: contract.project_pay_type
    })

    const existing = await transaction.projectcommission.findUnique({
      where: { dedupe_key: dedupeKey },
      select: { id: true }
    })

    if (existing) {
      skipped += 1
      continue
    }

    await transaction.projectcommission.create({
      data: {
        dedupe_key: dedupeKey,
        project_id: projectId,
        staff_id: contract.staff_id,
        staff_contract_id: contract.id,
        finance_income_id: income?.id || null,
        trigger_type: triggerType,
        pay_type: contract.project_pay_type,
        pay_value: contract.project_pay_value,
        source_amount: contract.project_pay_type === 'PERCENTAGE' ? sourceInContractCurrency : new Prisma.Decimal(0),
        amount: commissionAmount,
        currency: contract.salary_currency,
        exchange_rate: contract.salary_currency === SYSTEM_BASE_CURRENCY ? new Prisma.Decimal(1) : contract.salary_exchange_rate,
        amount_base: normalizeToAfnDecimal(
          commissionAmount,
          contract.salary_currency,
          contract.salary_exchange_rate
        ),
        earned_date: earnedDate,
        payroll_month: monthFor(earnedDate),
        status: COMMISSION_STATUSES.DRAFT,
        created_by_user_id: actorUserId
      }
    })
    created += 1
  }

  return { created, skipped }
}

export const cancelUnpaidProjectCommissions = async (
  transaction,
  { projectId, reason, triggerType = null, incomeId = null }
) =>
  transaction.projectcommission.updateMany({
    where: {
      project_id: projectId,
      status: { in: [COMMISSION_STATUSES.DRAFT, COMMISSION_STATUSES.APPROVED] },
      finance_salary_id: null,
      ...(triggerType && { trigger_type: triggerType }),
      ...(incomeId && { finance_income_id: incomeId })
    },
    data: {
      status: COMMISSION_STATUSES.CANCELLED,
      notes: reason
    }
  })
