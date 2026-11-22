'use server'

import { revalidatePath } from 'next/cache'

import { Prisma } from '@prisma/client'
import sanitizeHtml from 'sanitize-html'
import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { canTransitionStaffContractStatus, CONTRACT_STATUS_VALUES } from '@/data/contracts'
import { CONTRACT_TYPE_DOMAINS } from '@/data/contractTypes'
import { authorizeAction } from '@/libs/actionAuthorization'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { getContractStatusOptions } from '@/libs/contractStatuses'
import { getContractTypeOptions } from '@/libs/contractTypes'
import { prisma } from '@/libs/prisma'
import { nextSequentialNumber, withSequentialNumberRetry } from '@/libs/sequentialNumbers'
import { getBrandingSettings } from '@/libs/systemSettings'
import { createStaffContractSchema } from '@/schemas/hrm/contracts'
import { appendContractClauses } from '@/utils/contractClauses'
import { calculateContractEndDate, formatDateRangeDuration, getRemainingDays } from '@/utils/contractDuration'
import { SYSTEM_BASE_CURRENCY, convertToBaseCurrency } from '@/utils/formatCurrency'
import { getDictionary } from '@/utils/getDictionary'
import { toUtcDateOnly, utcDateKey } from '@/utils/utcDate'
import { replaceContractTemplateTokens } from '@/utils/contractTemplateTokens'

const CONTRACT_READ_PERMISSIONS = ['hrm_contract:read']
const CONTRACT_FORM_PERMISSIONS = ['hrm_contract:read', 'hrm_contract:create', 'hrm_contract:update']
const CONTRACT_CREATE_PERMISSIONS = ['hrm_contract:create']
const CONTRACT_UPDATE_PERMISSIONS = ['hrm_contract:update']
const CONTRACT_STATUS_PERMISSIONS = ['hrm_contract:change_status']
const CONTRACT_DELETE_PERMISSIONS = ['hrm_contract:delete']
const DEFAULT_PAGE_SIZE = 10
const MAX_PAGE_SIZE = 100

const CONTRACT_HTML_TAGS = [
  'p',
  'br',
  'strong',
  'em',
  's',
  'ul',
  'ol',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'hr',
  'pre',
  'code',
  'span',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td'
]

const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)
const normalizeId = value => (typeof value === 'string' ? value.trim() : '')
const nullableText = value => value?.trim() || null
const toDate = toUtcDateOnly
const toDateOnly = utcDateKey

const escapeHtml = value =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')

const sanitizeContractHtml = html =>
  sanitizeHtml(html || '', {
    allowedTags: CONTRACT_HTML_TAGS,
    allowedAttributes: {
      '*': ['style'],
      table: ['class'],
      th: ['colspan', 'rowspan', 'colwidth'],
      td: ['colspan', 'rowspan', 'colwidth']
    },
    allowedStyles: {
      '*': {
        'text-align': [/^(?:left|right|center|justify)$/],
        color: [/^#[0-9a-f]{3,8}$/i, /^rgb\(/i],
        'background-color': [/^#[0-9a-f]{3,8}$/i, /^rgb\(/i],
        'font-family': [/^[a-z0-9 ,"'-]+$/i],
        'font-size': [/^[0-9.]+(?:px|rem|em|pt|%)$/],
        'font-weight': [/^(?:[1-9]00|normal|bold)$/],
        'line-height': [/^[0-9.]+$/],
        'margin-left': [/^[0-9.]+(?:px|rem|em)$/]
      }
    }
  }).trim()

const compileTemplate = ({ template, clauses, staff, values, setup, contractNumber, contractType, duration }) => {
  const staffName = `${staff.first_name} ${staff.last_name}`.trim()
  const startDate = toDateOnly(toDate(values.start_date))
  const endDate = values.end_date ? toDateOnly(toDate(values.end_date)) : 'Open-ended'
  const amount = `${new Prisma.Decimal(values.base_salary).toFixed(2)} ${values.currency}`

  const projectPay =
    values.project_pay_type === 'PERCENTAGE'
      ? `${new Prisma.Decimal(values.project_pay_value || 0).toFixed(2)}% per eligible project`
      : `${new Prisma.Decimal(values.project_pay_value || 0).toFixed(2)} ${values.currency} per eligible project`

  const compensationTerms =
    values.compensation_type === 'FIXED'
      ? `Monthly salary: ${amount}`
      : values.compensation_type === 'PROJECT_ONLY'
        ? projectPay
        : `Monthly salary: ${amount}; project pay: ${projectPay}`

  const replacements = {
    STAFF_NAME: staffName,
    TAZKIRA_NO: staff.tazkira_no || 'N/A',
    POSITION: values.position_title,
    BASE_SALARY: amount,
    COMPENSATION_TERMS: compensationTerms,
    START_DATE: startDate,
    END_DATE: endDate,
    MONTHLY_SALARY: amount,
    COMPANY_NAME: setup.company_name,
    ORG_NAME: setup.company_name
  }

  const source = appendContractClauses(
    template || '<p>{STAFF_NAME} is employed as {POSITION} by {COMPANY_NAME} from {START_DATE}.</p>',
    clauses
  )

  const compiled = Object.entries(replacements).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, escapeHtml(value)),
    source
  )

  const templateValues = {
    name: staffName,
    first_name: staff.first_name,
    last_name: staff.last_name,
    father_name: staff.father_name || 'N/A',
    tazkira: replacements.TAZKIRA_NO,
    tazkira_no: replacements.TAZKIRA_NO,
    position: values.position_title,
    email: staff.email,
    phone: staff.phone,
    address: staff.address || 'N/A',
    join_date: toDateOnly(staff.join_date),
    probation_period: `${Math.trunc(values.probation_days || 90)} days`,
    notice_period: `${Math.trunc(values.notice_period_days || 30)} days`,
    contract_period: duration?.label || 'N/A',
    contract_number: contractNumber || '',
    contract_type: contractType?.label || '',
    amount,
    monthly_salary: amount,
    base_salary: amount,
    currency: values.currency,
    exchange_rate: new Prisma.Decimal(values.exchange_rate).toFixed(4),
    amount_base: staff.amount_base.toFixed(2),
    payment_terms: compensationTerms,
    compensation_terms: compensationTerms,
    start_date: startDate,
    end_date: endDate,
    created_date: toDateOnly(new Date()),
    company_name: setup.company_name,
    org_name: setup.company_name,
    org_address: setup.company_address || 'N/A',
    org_email: setup.company_email || 'N/A',
    org_phone: setup.company_phone || 'N/A',
    org_tax_id: setup.company_tax_id || 'N/A',
    signatory_name: setup.signatory_name || 'N/A',
    signatory_title: setup.signatory_title || 'N/A'
  }

  const compiledMustache = replaceContractTemplateTokens(compiled, templateValues, escapeHtml)

  return sanitizeContractHtml(compiledMustache)
}

const contractSelect = {
  id: true,
  previous_contract_id: true,
  staff_id: true,
  contract_number: true,
  contract_type_id: true,
  template_id: true,
  duration_id: true,
  start_date: true,
  end_date: true,
  document_url: true,
  content_html: true,
  legal_clause_ids: true,
  probation_days: true,
  notice_period_days: true,
  annual_leave_days: true,
  base_salary: true,
  salary_currency: true,
  salary_exchange_rate: true,
  compensation_type: true,
  project_pay_type: true,
  project_pay_value: true,
  project_pay_trigger: true,
  termination_date: true,
  termination_reason: true,
  payroll_frozen: true,
  renewal_review_required: true,
  final_settlement_required: true,
  status_id: true,
  created_at: true,
  updated_at: true,
  staff: {
    select: {
      id: true,
      first_name: true,
      last_name: true,
      profile_image: true,
      father_name: true,
      phone: true,
      tazkira_no: true,
      position: true,
      salary: true,
      salary_currency: true,
      salary_exchange_rate: true,
      amount_base: true,
      user: { select: { image: true } },
      leaves: {
        where: {
          status: { is: { value: 'APPROVED' } },
          leave_type: { is: { leave_behavior: 'PAID_BALANCE' } }
        },
        select: { start_date: true, end_date: true, total_days: true }
      }
    }
  },
  contract_type: { select: { id: true, label: true, value: true, category: true, is_active: true } },
  template: { select: { id: true, label: true, value: true, description: true, is_active: true } },
  duration: {
    select: {
      id: true,
      label: true,
      value: true,
      description: true,
      duration_amount: true,
      duration_unit: true,
      is_active: true
    }
  },
  status: { select: { id: true, label: true, value: true, color_code: true, is_active: true } },
  previous_contract: {
    select: {
      id: true,
      contract_number: true,
      start_date: true,
      end_date: true,
      status: { select: { id: true, label: true, value: true, color_code: true, is_active: true } }
    }
  },
  renewed_contract: {
    select: {
      id: true,
      contract_number: true,
      start_date: true,
      end_date: true,
      status: { select: { id: true, label: true, value: true, color_code: true, is_active: true } }
    }
  }
}

const getPaidLeaveDaysUsed = (leaves = [], contract) => {
  const yearStart = new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1))
  const yearEnd = new Date(Date.UTC(new Date().getUTCFullYear(), 11, 31, 23, 59, 59, 999))
  const periodStart = contract.start_date > yearStart ? contract.start_date : yearStart
  const contractEnd = contract.end_date || yearEnd
  const periodEnd = contractEnd < yearEnd ? contractEnd : yearEnd

  if (periodStart > periodEnd) return 0

  return Number(
    leaves
      .filter(leave => leave.start_date <= periodEnd && leave.end_date >= periodStart)
      .reduce((total, leave) => total + Number(leave.total_days), 0)
      .toFixed(1)
  )
}

const normalizeRelatedContract = contract =>
  contract
    ? {
        ...contract,
        start_date: contract.start_date.toISOString(),
        end_date: contract.end_date?.toISOString() ?? null
      }
    : null

const normalizeContract = contract => ({
  ...contract,

  // Prisma Decimal instances cannot cross the Server Component to Client Component boundary.
  base_salary: contract.base_salary.toFixed(2),
  salary_exchange_rate: contract.salary_exchange_rate.toFixed(4),
  project_pay_value: contract.project_pay_value.toFixed(2),
  lifecycle_classification: ['DRAFT', 'PENDING'].includes(contract.status.value)
    ? 'PENDING_ONBOARDING'
    : contract.status.value === 'TERMINATED'
      ? 'FINAL_SETTLEMENT'
      : contract.status.value === 'EXPIRED'
        ? 'RENEWAL_REVIEW'
        : 'ACTIVE_EMPLOYEE',
  start_date: contract.start_date.toISOString(),
  end_date: contract.end_date?.toISOString() ?? null,
  previous_contract: normalizeRelatedContract(contract.previous_contract),
  renewed_contract: normalizeRelatedContract(contract.renewed_contract),
  termination_date: contract.termination_date?.toISOString() ?? null,
  remaining_days: contract.end_date ? getRemainingDays(contract.end_date) : null,
  duration_label: formatDateRangeDuration(contract.start_date, contract.end_date),
  created_at: contract.created_at.toISOString(),
  updated_at: contract.updated_at.toISOString(),
  paid_leave_days_used: getPaidLeaveDaysUsed(contract.staff.leaves, contract),
  staff: {
    ...Object.fromEntries(Object.entries(contract.staff).filter(([key]) => key !== 'leaves')),
    full_name: `${contract.staff.first_name} ${contract.staff.last_name}`.trim(),
    salary: contract.staff.salary.toFixed(2),
    salary_exchange_rate: contract.staff.salary_exchange_rate.toFixed(4),
    amount_base: contract.staff.amount_base.toFixed(2)
  }
})

const getActionContext = async (payload, permissions) => {
  const locale = normalizeLocale(payload?.locale)
  const dictionary = await getDictionary(locale)
  const authorization = await authorizeAction(permissions)
  const translations = dictionary.hrmContracts

  if (!authorization.authorized) {
    return {
      authorized: false,
      code: authorization.code,
      error:
        authorization.code === 'UNAUTHENTICATED'
          ? translations.messages.unauthenticated
          : translations.messages.forbidden,
      translations
    }
  }

  return { authorized: true, session: authorization.session, translations }
}

const validateContract = (payload, translations) =>
  safeParse(createStaffContractSchema(translations.validation), {
    previous_contract_id: payload?.previous_contract_id || '',
    staff_id: payload?.staff_id,
    contract_type_id: payload?.contract_type_id,
    template_id: payload?.template_id,
    contract_duration: payload?.contract_duration || '',
    legal_clause_ids: Array.isArray(payload?.legal_clause_ids) ? payload.legal_clause_ids : [],
    start_date: payload?.start_date,
    end_date: payload?.end_date || '',
    document_url: payload?.document_url || '',
    status_id: payload?.status_id,
    probation_days: payload?.probation_days ?? 90,
    notice_period_days: payload?.notice_period_days ?? 30,
    annual_leave_days: payload?.annual_leave_days ?? 25,
    compensation_type: payload?.compensation_type || 'FIXED',
    base_salary: payload?.base_salary ?? 0,
    salary_currency: payload?.salary_currency || SYSTEM_BASE_CURRENCY,
    salary_exchange_rate: payload?.salary_exchange_rate ?? 1,
    project_pay_type: payload?.project_pay_type || 'NONE',
    project_pay_value: payload?.project_pay_value ?? 0,
    project_pay_trigger: payload?.project_pay_trigger || 'PROJECT_APPROVED',
    termination_date: payload?.termination_date || '',
    termination_reason: payload?.termination_reason || ''
  })

const validateDateRange = values => {
  if (!values.end_date) return true

  return toDate(values.end_date) >= toDate(values.start_date)
}

const validateCompensation = (values, translations) => {
  const baseSalary = Number(values.base_salary)
  const projectPayValue = Number(values.project_pay_value)
  const hasFixedSalary = ['FIXED', 'FIXED_PLUS_PROJECT'].includes(values.compensation_type)
  const hasProjectPay = ['PROJECT_ONLY', 'FIXED_PLUS_PROJECT'].includes(values.compensation_type)

  if (hasFixedSalary && baseSalary <= 0) return translations.validation.baseSalaryRequired
  if (hasProjectPay && (values.project_pay_type === 'NONE' || projectPayValue <= 0))
    return translations.validation.projectPayRequired
  if (values.project_pay_type === 'PERCENTAGE' && projectPayValue > 100) return translations.validation.percentageRange

  return null
}

const compensationData = values => {
  const hasFixedSalary = ['FIXED', 'FIXED_PLUS_PROJECT'].includes(values.compensation_type)
  const hasProjectPay = ['PROJECT_ONLY', 'FIXED_PLUS_PROJECT'].includes(values.compensation_type)
  const currency = values.salary_currency
  const exchangeRate = currency === SYSTEM_BASE_CURRENCY ? 1 : Number(values.salary_exchange_rate)

  return {
    compensation_type: values.compensation_type,
    base_salary: new Prisma.Decimal(hasFixedSalary ? values.base_salary : 0),
    salary_currency: currency,
    salary_exchange_rate: new Prisma.Decimal(exchangeRate),
    project_pay_type: hasProjectPay ? values.project_pay_type : 'NONE',
    project_pay_value: new Prisma.Decimal(hasProjectPay ? values.project_pay_value : 0),
    project_pay_trigger: hasProjectPay ? values.project_pay_trigger : 'PROJECT_APPROVED'
  }
}

const syncStaffCompensationSummary = async (transaction, staffId, compensation) => {
  const baseSalary = Number(compensation.base_salary)
  const exchangeRate = Number(compensation.salary_exchange_rate)

  await transaction.hrmstaff.update({
    where: { id: staffId },
    data: {
      salary: compensation.base_salary,
      salary_currency: compensation.salary_currency,
      salary_exchange_rate: compensation.salary_exchange_rate,
      amount_base: new Prisma.Decimal(
        convertToBaseCurrency(baseSalary, compensation.salary_currency, exchangeRate, SYSTEM_BASE_CURRENCY)
      )
    }
  })
}

const getValidatedRelations = async (values, currentContract = null) => {
  const [staff, contractType, policy, duration, clauses, status, setup] = await Promise.all([
    prisma.hrmstaff.findUnique({
      where: { id: values.staff_id },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        father_name: true,
        tazkira_no: true,
        position: true,
        email: true,
        phone: true,
        address: true,
        join_date: true,
        salary: true,
        salary_currency: true,
        salary_exchange_rate: true,
        amount_base: true
      }
    }),
    prisma.option.findFirst({
      where: {
        id: values.contract_type_id,
        category: {
          in: [
            CONTRACT_TYPE_DOMAINS.HRM,
            ...(currentContract?.contract_type_id === values.contract_type_id ? ['CONTRACT_POLICY'] : [])
          ]
        },
        ...(currentContract?.contract_type_id === values.contract_type_id ? {} : { is_active: true })
      },
      select: { id: true, category: true, label: true }
    }),
    prisma.option.findFirst({
      where: {
        id: values.template_id,
        category: 'CONTRACT_POLICY',
        ...(currentContract?.template_id === values.template_id ? {} : { is_active: true })
      },
      select: { id: true, label: true, description: true }
    }),
    values.contract_duration
      ? prisma.option.findFirst({
          where: {
            id: values.contract_duration,
            category: 'CONTRACT_DURATION',
            ...(currentContract?.duration_id === values.contract_duration ? {} : { is_active: true })
          },
          select: { id: true, label: true, value: true, description: true, duration_amount: true, duration_unit: true }
        })
      : null,
    values.legal_clause_ids.length
      ? prisma.option.findMany({
          where: { id: { in: values.legal_clause_ids }, category: 'CONTRACT_CLAUSE', is_active: true },
          select: { id: true, label: true, description: true, sort_order: true },
          orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
        })
      : [],
    prisma.option.findFirst({
      where: {
        id: values.status_id,
        category: 'CONTRACT_STATUS',
        ...(currentContract?.status_id === values.status_id ? {} : { is_active: true })
      },
      select: { id: true, value: true }
    }),
    getCompanySetupRecord()
  ])

  return {
    staff,
    contractType,
    policy,
    duration,
    clauses,
    status:
      status && (CONTRACT_STATUS_VALUES.includes(status.value) || currentContract?.status_id === status.id)
        ? status
        : null,
    setup
  }
}

const lifecycleData = ({ status, values, previousStatus = null, translations = null }) => {
  const today = toDate(new Date())
  const startDate = toDate(values.start_date)
  const endDate = values.end_date ? toDate(values.end_date) : null

  if (status === 'ACTIVE' && startDate > today) {
    const error = new Error(
      translations?.validation.contractStartDateNotReached || 'A contract cannot be activated before its start date.'
    )

    error.code = 'CONTRACT_START_DATE_NOT_REACHED'
    throw error
  }

  if (
    status === 'ACTIVE' &&
    (!endDate || endDate < today || (previousStatus === 'EXPIRED' && endDate.getTime() <= today.getTime()))
  ) {
    const error = new Error('An active contract must have an end date today or in the future.')

    error.code = previousStatus === 'EXPIRED' ? 'EXTENSION_REQUIRED' : 'ACTIVE_END_DATE_REQUIRED'
    throw error
  }

  if (status === 'TERMINATED') {
    const reason = values.termination_reason?.trim()
    const terminationDate = values.termination_date ? toDate(values.termination_date) : null

    if (!reason || !terminationDate) {
      const error = new Error('Termination date and reason are required.')

      error.code = 'TERMINATION_DETAILS_REQUIRED'
      throw error
    }

    if (terminationDate < startDate || terminationDate > today) {
      const error = new Error('Termination date must be between the contract start date and today.')

      error.code = 'INVALID_TERMINATION_DATE'
      throw error
    }

    return {
      payroll_frozen: true,
      renewal_review_required: false,
      final_settlement_required: true,
      termination_date: terminationDate,
      termination_reason: reason
    }
  }

  return {
    payroll_frozen: status !== 'ACTIVE',
    renewal_review_required: status === 'EXPIRED',
    final_settlement_required: false,
    termination_date: null,
    termination_reason: null
  }
}

const assertNoStaffContractOverlap = async (
  transaction,
  { contractId = null, excludedContractIds = [], staffId, startDate, endDate, translations }
) => {
  const excludedIds = [contractId, ...excludedContractIds].filter(Boolean)

  const overlappingContract = await transaction.hrmstaffcontract.findFirst({
    where: {
      staff_id: staffId,
      ...(excludedIds.length && { id: { notIn: excludedIds } }),
      status: { is: { category: 'CONTRACT_STATUS', value: { in: ['DRAFT', 'PENDING', 'ACTIVE'] } } },
      ...(endDate && { start_date: { lte: endDate } }),
      OR: [{ end_date: null }, { end_date: { gte: startDate } }]
    },
    select: { id: true }
  })

  if (!overlappingContract) return

  const error = new Error(translations.validation.contractOverlap)

  error.code = 'STAFF_CONTRACT_OVERLAP'
  throw error
}

const activateRenewalPredecessor = async (
  transaction,
  { contractId, previousContractId, staffId, startDate, endDate, translations }
) => {
  if (!previousContractId) return null

  const previousContract = await transaction.hrmstaffcontract.findUnique({
    where: { id: previousContractId },
    select: { id: true, staff_id: true, end_date: true }
  })

  if (!previousContract || previousContract.staff_id !== staffId || !previousContract.end_date) {
    const error = new Error(translations.validation.renewalSourceInvalid)

    error.code = 'INVALID_RENEWAL_SOURCE'
    throw error
  }

  if (startDate <= previousContract.end_date) {
    const error = new Error(translations.validation.renewalStartInvalid)

    error.code = 'INVALID_RENEWAL_START_DATE'
    throw error
  }

  await assertNoStaffContractOverlap(transaction, {
    contractId,
    excludedContractIds: [previousContract.id],
    staffId,
    startDate,
    endDate,
    translations
  })

  return previousContract
}

const syncStaffAccess = async (transaction, { staffId, status, terminationDate = null }) => {
  if (!['ACTIVE', 'DRAFT', 'EXPIRED', 'TERMINATED', 'CANCELLED'].includes(status)) return null

  const today = toDate(new Date())

  const activeContractCount = await transaction.hrmstaffcontract.count({
    where: {
      staff_id: staffId,
      status: { is: { value: 'ACTIVE' } },
      start_date: { lte: today },
      OR: [{ end_date: null }, { end_date: { gte: today } }]
    }
  })

  const hasActiveContract = activeContractCount > 0

  // A contract reaching its end date is not an employment termination.  The
  // expiration job calls this function every day, and previously converted a
  // staff record to TERMINATED whenever it found no current active contract.
  // Reserve TERMINATED (and its date) for an explicit contract termination;
  // expired, draft, or cancelled contracts simply deactivate the staff member.
  const isExplicitTermination = status === 'TERMINATED'

  const staff = await transaction.hrmstaff.update({
    where: { id: staffId },
    data: hasActiveContract
      ? {
          status: 'ACTIVE',
          termination_date: null
        }
      : {
          status: isExplicitTermination ? 'TERMINATED' : 'INACTIVE',
          termination_date: isExplicitTermination ? terminationDate || today : null
        },
    select: { user_id: true }
  })

  if (!staff.user_id) return { activeContractCount, accountUpdated: false, sessionsRevoked: 0 }

  await transaction.user.update({
    where: { id: staff.user_id },
    data: { account_status: hasActiveContract ? 'ACTIVE' : 'INACTIVE' }
  })

  const sessions = hasActiveContract
    ? { count: 0 }
    : await transaction.session.deleteMany({ where: { userId: staff.user_id } })

  return { activeContractCount, accountUpdated: true, sessionsRevoked: sessions.count }
}

export const runStaffContractExpiration = async () => {
  const expiredStatus = await prisma.option.findFirst({
    where: { category: 'CONTRACT_STATUS', value: 'EXPIRED', is_active: true },
    select: { id: true }
  })

  if (!expiredStatus) {
    return { expiredContracts: 0, affectedStaff: 0, skipped: true, reason: 'EXPIRED_STATUS_NOT_CONFIGURED' }
  }

  const today = toDate(new Date())

  return prisma.$transaction(
    async transaction => {
      const dueContracts = await transaction.hrmstaffcontract.findMany({
        where: {
          status: { is: { value: 'ACTIVE' } },
          end_date: { lt: today }
        },
        select: { staff_id: true, end_date: true }
      })

      if (dueContracts.length === 0) return { expiredContracts: 0, affectedStaff: 0 }

      await transaction.hrmstaffcontract.updateMany({
        where: {
          status: { is: { value: 'ACTIVE' } },
          end_date: { lt: today }
        },
        data: {
          status_id: expiredStatus.id,
          payroll_frozen: true,
          renewal_review_required: true
        }
      })

      const latestEndDateByStaff = new Map()

      for (const contract of dueContracts) {
        const previous = latestEndDateByStaff.get(contract.staff_id)

        if (!previous || contract.end_date > previous) latestEndDateByStaff.set(contract.staff_id, contract.end_date)
      }

      for (const [staffId, endDate] of latestEndDateByStaff) {
        await syncStaffAccess(transaction, { staffId, status: 'EXPIRED', terminationDate: endDate })
      }

      await transaction.auditlog.create({
        data: {
          action: 'HRM_CONTRACTS_AUTO_EXPIRED',
          module: 'HRM',
          details: { contractCount: dueContracts.length, staffCount: latestEndDateByStaff.size }
        }
      })

      return { expiredContracts: dueContracts.length, affectedStaff: latestEndDateByStaff.size }
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  )
}

const revalidateContractPaths = (id = null) => {
  revalidatePath('/[lang]/hrm/contracts', 'page')
  revalidatePath('/[lang]/hrm/staff', 'page')
  if (id) revalidatePath(`/[lang]/hrm/contracts/${id}/print`, 'page')
}

export const getStaffContracts = async (payload = {}) => {
  const context = await getActionContext(payload, CONTRACT_READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const requestedPage = Number.parseInt(payload.page, 10)
  const requestedLimit = Number.parseInt(payload.limit, 10)
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1

  const limit =
    Number.isFinite(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE

  const search = typeof payload.search === 'string' ? payload.search.trim() : ''
  const statusId = normalizeId(payload.statusId)
  const contractTypeId = normalizeId(payload.contractTypeId)
  const period = ['current', 'upcoming', 'expired'].includes(payload.period) ? payload.period : 'current'
  const searchTokens = search.split(/\s+/).filter(Boolean)

  try {
    const today = toDate(new Date())
    const inThirtyDays = new Date(today)

    inThirtyDays.setUTCDate(inThirtyDays.getUTCDate() + 30)
    inThirtyDays.setUTCHours(23, 59, 59, 999)

    const currentWhere = {
      status: { is: { value: { in: ['DRAFT', 'ACTIVE'] } } },
      start_date: { lte: today },
      OR: [{ end_date: null }, { end_date: { gte: today } }]
    }

    const upcomingWhere = { start_date: { gt: today } }
    const expiredWhere = { end_date: { lt: today } }
    const periodWhere = { current: currentWhere, upcoming: upcomingWhere, expired: expiredWhere }[period]
    const filters = [periodWhere]

    if (search) {
      filters.push({
        OR: [
          { contract_number: { contains: search } },
          {
            staff: {
              is: {
                AND: searchTokens.map(token => ({
                  OR: [{ first_name: { contains: token } }, { last_name: { contains: token } }]
                }))
              }
            }
          }
        ]
      })
    }

    if (statusId) filters.push({ status_id: statusId })
    if (contractTypeId) filters.push({ contract_type_id: contractTypeId })

    const where = { AND: filters }

    const orderBy =
      period === 'upcoming'
        ? [{ start_date: 'asc' }, { created_at: 'desc' }]
        : period === 'expired'
          ? [{ end_date: 'desc' }, { created_at: 'desc' }]
          : [{ end_date: 'asc' }, { created_at: 'desc' }]

    const [totalCount, contracts, currentCount, upcomingCount, expiredCount, expiringSoonCount] =
      await prisma.$transaction([
        prisma.hrmstaffcontract.count({ where }),
        prisma.hrmstaffcontract.findMany({
          where,
          select: contractSelect,
          orderBy,
          skip: (page - 1) * limit,
          take: limit
        }),
        prisma.hrmstaffcontract.count({ where: currentWhere }),
        prisma.hrmstaffcontract.count({ where: upcomingWhere }),
        prisma.hrmstaffcontract.count({ where: expiredWhere }),
        prisma.hrmstaffcontract.count({
          where: {
            status: { is: { value: { in: ['DRAFT', 'ACTIVE'] } } },
            start_date: { lte: today },
            end_date: { gte: today, lte: inThirtyDays }
          }
        })
      ])

    return {
      success: true,
      data: {
        contracts: contracts.map(normalizeContract),
        totalCount,
        page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
        summary: {
          current: currentCount,
          upcoming: upcomingCount,
          expired: expiredCount,
          expiringSoon: expiringSoonCount,
          active: currentCount
        }
      }
    }
  } catch {
    return { success: false, code: 'CONTRACTS_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getContractFormOptions = async (payload = {}) => {
  const context = await getActionContext(payload, CONTRACT_FORM_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const [staff, contractTypes, policies, clauses, statuses, setup, clients, leads, invoices, commonOptions] =
      await Promise.all([
        prisma.hrmstaff.findMany({
          where: { status: { not: 'TERMINATED' } },
          select: {
            id: true,
            first_name: true,
            last_name: true,
            position: true,
            salary: true,
            salary_currency: true,
            salary_exchange_rate: true,
            tazkira_no: true
          },
          orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }]
        }),
        getContractTypeOptions(),
        prisma.option.findMany({
          where: { category: 'CONTRACT_POLICY', is_active: true },
          select: { id: true, label: true, value: true, description: true },
          orderBy: { label: 'asc' }
        }),
        prisma.option.findMany({
          where: { category: 'CONTRACT_CLAUSE', is_active: true },
          select: { id: true, label: true, value: true, description: true, is_default: true, sort_order: true },
          orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
        }),
        getContractStatusOptions(),
        getCompanySetupRecord(),
        prisma.crmclient.findMany({
          where: { status: 'ACTIVE', NOT: { email: { endsWith: '.invalid' } } },
          select: { id: true, company_name: true, primary_contact_name: true, email: true },
          orderBy: { company_name: 'asc' },
          take: 500
        }),
        prisma.crmlead.findMany({
          select: { id: true, title: true, company_name: true, contact_name: true, email: true },
          orderBy: { created_at: 'desc' },
          take: 500
        }),
        prisma.contractinvoice.findMany({
          select: { id: true, invoice_number: true, client_id: true, amount: true, currency: true, issued_date: true },
          orderBy: { created_at: 'desc' },
          take: 500
        }),
        prisma.option.findMany({
          where: { category: { in: ['CONTRACT_DURATION', 'CONTRACT_COUNTRY', 'CONTRACT_LEVEL'] }, is_active: true },
          select: {
            id: true,
            category: true,
            label: true,
            value: true,
            description: true,
            duration_amount: true,
            duration_unit: true,
            is_default: true
          },
          orderBy: [{ category: 'asc' }, { sort_order: 'asc' }, { label: 'asc' }]
        })
      ])

    return {
      success: true,
      data: {
        staff: staff.map(item => ({
          ...item,
          full_name: `${item.first_name} ${item.last_name}`.trim(),
          salary: item.salary.toFixed(2),
          salary_exchange_rate: item.salary_exchange_rate.toFixed(4)
        })),
        contractTypes: contractTypes.filter(option => option.category === CONTRACT_TYPE_DOMAINS.HRM),
        policies,
        clauses,
        statuses,
        setup,
        clients,
        leads,
        invoices: invoices.map(invoice => ({
          ...invoice,
          amount: invoice.amount.toFixed(2),
          issued_date: invoice.issued_date.toISOString()
        })),
        templates: policies,
        options: {
          CONTRACT_TYPES: contractTypes,
          CONTRACT_STATUS: statuses,
          CONTRACT_DURATION: commonOptions.filter(option => option.category === 'CONTRACT_DURATION'),
          CONTRACT_COUNTRY: commonOptions.filter(option => option.category === 'CONTRACT_COUNTRY'),
          CONTRACT_LEVEL: commonOptions.filter(option => option.category === 'CONTRACT_LEVEL')
        },
        baseCurrency: SYSTEM_BASE_CURRENCY,
        exchangeRate: setup.usd_afn_exchange_rate || '65.0000'
      }
    }
  } catch {
    return { success: false, code: 'CONTRACT_OPTIONS_FAILED', error: context.translations.messages.optionsLoadFailed }
  }
}

export const getStaffContractById = async (id, payload = {}) => {
  const context = await getActionContext(
    payload,
    payload.intent === 'print' ? ['hrm_contract:print', 'hrm_staff_contracts:print'] : CONTRACT_READ_PERMISSIONS
  )

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const contractId = normalizeId(id)

  if (!contractId) return { success: false, code: 'CONTRACT_NOT_FOUND', error: context.translations.messages.notFound }

  try {
    const [contract, setup, branding] = await Promise.all([
      prisma.hrmstaffcontract.findUnique({ where: { id: contractId }, select: contractSelect }),
      getCompanySetupRecord(),
      getBrandingSettings()
    ])

    if (!contract) return { success: false, code: 'CONTRACT_NOT_FOUND', error: context.translations.messages.notFound }

    return {
      success: true,
      data: {
        contract: normalizeContract(contract),
        setup: { ...setup, company_logo: setup.company_logo || branding.lightLogoUrl || null }
      }
    }
  } catch {
    return { success: false, code: 'CONTRACT_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const createStaffContract = async (payload = {}) => {
  const context = await getActionContext(payload, CONTRACT_CREATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = validateContract(payload, context.translations)

  if (!validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues[0]?.message || context.translations.validation.invalidSubmission
    }
  }

  if (!validateDateRange(validation.output)) {
    return { success: false, code: 'INVALID_DATE_RANGE', error: context.translations.validation.endDateBeforeStart }
  }

  const compensationError = validateCompensation(validation.output, context.translations)

  if (compensationError) return { success: false, code: 'INVALID_COMPENSATION', error: compensationError }

  try {
    let relations = await getValidatedRelations(validation.output)

    if (!relations.staff)
      return { success: false, code: 'STAFF_NOT_FOUND', error: context.translations.messages.staffNotFound }
    if (!relations.contractType || !relations.policy || (validation.output.contract_duration && !relations.duration))
      return { success: false, code: 'POLICY_NOT_FOUND', error: context.translations.messages.policyNotFound }
    if (relations.clauses.length !== new Set(validation.output.legal_clause_ids).size)
      return { success: false, code: 'CLAUSE_NOT_FOUND', error: context.translations.validation.invalidSubmission }
    if (!relations.status)
      return { success: false, code: 'STATUS_NOT_FOUND', error: context.translations.messages.statusNotFound }

    if (relations.status.value === 'ACTIVE' && toDate(validation.output.start_date) > toDate(new Date())) {
      const draftStatus = await prisma.option.findFirst({
        where: { category: 'CONTRACT_STATUS', value: 'DRAFT', is_active: true },
        select: { id: true, value: true }
      })

      if (!draftStatus)
        return { success: false, code: 'STATUS_NOT_FOUND', error: context.translations.messages.statusNotFound }

      relations = { ...relations, status: draftStatus }
    }

    const previousContract = validation.output.previous_contract_id
      ? await prisma.hrmstaffcontract.findUnique({
          where: { id: validation.output.previous_contract_id },
          select: {
            id: true,
            staff_id: true,
            end_date: true,
            status: { select: { value: true } }
          }
        })
      : null

    if (
      validation.output.previous_contract_id &&
      (!previousContract ||
        previousContract.staff_id !== validation.output.staff_id ||
        !previousContract.end_date ||
        !['ACTIVE', 'EXPIRED'].includes(previousContract.status.value))
    ) {
      return {
        success: false,
        code: 'INVALID_RENEWAL_SOURCE',
        error: context.translations.validation.renewalSourceInvalid
      }
    }

    if (previousContract && toDate(validation.output.start_date) <= previousContract.end_date) {
      return {
        success: false,
        code: 'INVALID_RENEWAL_START_DATE',
        error: context.translations.validation.renewalStartInvalid
      }
    }

    const values = {
      ...validation.output,
      end_date:
        calculateContractEndDate(validation.output.start_date, relations.duration) || validation.output.end_date,
      position_title: relations.staff.position,
      base_salary: validation.output.base_salary,
      currency: validation.output.salary_currency,
      exchange_rate:
        validation.output.salary_currency === SYSTEM_BASE_CURRENCY ? 1 : validation.output.salary_exchange_rate
    }

    const effects = lifecycleData({ status: relations.status.value, values, translations: context.translations })

    const contract = await withSequentialNumberRetry(() =>
      prisma.$transaction(
        async transaction => {
          const startDate = toDate(validation.output.start_date)
          const endDate = toDate(values.end_date)

          if (['DRAFT', 'PENDING', 'ACTIVE'].includes(relations.status.value))
            await assertNoStaffContractOverlap(transaction, {
              staffId: values.staff_id,
              startDate,
              endDate,
              translations: context.translations
            })

          if (previousContract) {
            const existingRenewal = await transaction.hrmstaffcontract.findFirst({
              where: { previous_contract_id: previousContract.id },
              select: { id: true }
            })

            if (existingRenewal) {
              const error = new Error(context.translations.validation.contractAlreadyRenewed)

              error.code = 'CONTRACT_ALREADY_RENEWED'
              throw error
            }

            if (relations.status.value === 'ACTIVE')
              await activateRenewalPredecessor(transaction, {
                contractId: null,
                previousContractId: previousContract.id,
                staffId: values.staff_id,
                startDate,
                endDate,
                translations: context.translations
              })
          }

          const contractNumber = await nextSequentialNumber(transaction, 'staffContract', {
            prefix: `CTR-${String(new Date().getUTCFullYear()).slice(-2)}-`,
            digits: 3
          })

          const contentHtml = compileTemplate({
            template: relations.policy.description,
            clauses: relations.clauses,
            staff: relations.staff,
            values,
            setup: relations.setup,
            contractNumber,
            contractType: relations.contractType,
            duration: { label: formatDateRangeDuration(values.start_date, values.end_date) }
          })

          const created = await transaction.hrmstaffcontract.create({
            data: {
              previous_contract_id: previousContract?.id || null,
              staff_id: values.staff_id,
              contract_number: contractNumber,
              contract_type_id: values.contract_type_id,
              template_id: values.template_id,
              duration_id: values.contract_duration || null,
              legal_clause_ids: values.legal_clause_ids,
              start_date: toDate(validation.output.start_date),
              end_date: toDate(values.end_date),
              document_url: nullableText(validation.output.document_url),
              content_html: contentHtml,
              status_id: relations.status.id,
              probation_days: Math.trunc(validation.output.probation_days),
              notice_period_days: Math.trunc(validation.output.notice_period_days),
              annual_leave_days: Math.trunc(validation.output.annual_leave_days),
              ...compensationData(values),
              ...effects
            },
            select: contractSelect
          })

          await syncStaffAccess(transaction, {
            staffId: created.staff_id,
            status: relations.status.value,
            terminationDate: effects.termination_date
          })

          if (relations.status.value === 'ACTIVE') {
            await syncStaffCompensationSummary(transaction, created.staff_id, created)
          }

          await transaction.auditlog.create({
            data: {
              user_id: context.session.user.id,
              action: previousContract ? 'CONTRACT_RENEWED' : 'HRM_CONTRACT_CREATED',
              module: 'HRM',
              details: {
                contractId: created.id,
                contractNumber,
                staffId: created.staff_id,
                ...(previousContract && { previousContractId: previousContract.id })
              }
            }
          })

          return created
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      )
    )

    revalidateContractPaths(contract.id)

    return { success: true, data: normalizeContract(contract), message: context.translations.messages.created }
  } catch (error) {
    if (
      [
        'TERMINATION_DETAILS_REQUIRED',
        'INVALID_TERMINATION_DATE',
        'ACTIVE_END_DATE_REQUIRED',
        'CONTRACT_START_DATE_NOT_REACHED',
        'STAFF_CONTRACT_OVERLAP',
        'CONTRACT_ALREADY_RENEWED',
        'INVALID_RENEWAL_SOURCE',
        'INVALID_RENEWAL_START_DATE',
        'STATUS_NOT_FOUND'
      ].includes(error?.code)
    ) {
      return { success: false, code: error.code, error: error.message }
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { success: false, code: 'CONTRACT_NUMBER_CONFLICT', error: context.translations.messages.numberConflict }
    }

    return { success: false, code: 'CONTRACT_CREATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateStaffContract = async (id, payload = {}) => {
  const context = await getActionContext(payload, CONTRACT_UPDATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const contractId = normalizeId(id)
  const validation = validateContract(payload, context.translations)

  if (!contractId || !validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues?.[0]?.message || context.translations.validation.invalidSubmission
    }
  }

  if (!validateDateRange(validation.output)) {
    return { success: false, code: 'INVALID_DATE_RANGE', error: context.translations.validation.endDateBeforeStart }
  }

  const compensationError = validateCompensation(validation.output, context.translations)

  if (compensationError) return { success: false, code: 'INVALID_COMPENSATION', error: compensationError }

  try {
    const existing = await prisma.hrmstaffcontract.findUnique({
      where: { id: contractId },
      select: {
        id: true,
        previous_contract_id: true,
        staff_id: true,
        start_date: true,
        end_date: true,
        contract_number: true,
        contract_type_id: true,
        template_id: true,
        duration_id: true,
        status_id: true,
        termination_date: true,
        termination_reason: true,
        status: { select: { value: true } },
        previous_contract: {
          select: {
            id: true,
            staff_id: true,
            end_date: true,
            status: { select: { value: true } }
          }
        }
      }
    })

    if (!existing) return { success: false, code: 'CONTRACT_NOT_FOUND', error: context.translations.messages.notFound }

    if (existing.status.value !== 'DRAFT')
      return {
        success: false,
        code: 'CONTRACT_EDIT_LOCKED',
        error: context.translations.messages.contractEditLocked
      }

    if (existing.status_id !== validation.output.status_id)
      return {
        success: false,
        code: 'STATUS_CHANGE_REQUIRES_ACTION',
        error: context.translations.validation.statusChangeRequiresAction
      }

    if (
      existing.previous_contract_id &&
      (!existing.previous_contract ||
        existing.previous_contract.staff_id !== validation.output.staff_id ||
        !existing.previous_contract.end_date ||
        !['ACTIVE', 'EXPIRED'].includes(existing.previous_contract.status.value))
    ) {
      return {
        success: false,
        code: 'INVALID_RENEWAL_SOURCE',
        error: context.translations.validation.renewalSourceInvalid
      }
    }

    if (
      existing.previous_contract &&
      toDate(validation.output.start_date) <= toDate(existing.previous_contract.end_date)
    ) {
      return {
        success: false,
        code: 'INVALID_RENEWAL_START_DATE',
        error: context.translations.validation.renewalStartInvalid
      }
    }

    const relations = await getValidatedRelations(validation.output, existing)

    if (!relations.staff)
      return { success: false, code: 'STAFF_NOT_FOUND', error: context.translations.messages.staffNotFound }
    if (!relations.contractType || !relations.policy || (validation.output.contract_duration && !relations.duration))
      return { success: false, code: 'POLICY_NOT_FOUND', error: context.translations.messages.policyNotFound }
    if (relations.clauses.length !== new Set(validation.output.legal_clause_ids).size)
      return { success: false, code: 'CLAUSE_NOT_FOUND', error: context.translations.validation.invalidSubmission }
    if (!relations.status)
      return { success: false, code: 'STATUS_NOT_FOUND', error: context.translations.messages.statusNotFound }

    if (!canTransitionStaffContractStatus(existing.status.value, relations.status.value)) {
      return {
        success: false,
        code: 'INVALID_STATUS_TRANSITION',
        error: context.translations.validation.statusTransitionInvalid
      }
    }

    const values = {
      ...validation.output,
      end_date:
        calculateContractEndDate(validation.output.start_date, relations.duration) || validation.output.end_date,
      termination_date: validation.output.termination_date || existing.termination_date,
      termination_reason: validation.output.termination_reason || existing.termination_reason,
      position_title: relations.staff.position,
      base_salary: validation.output.base_salary,
      currency: validation.output.salary_currency,
      exchange_rate:
        validation.output.salary_currency === SYSTEM_BASE_CURRENCY ? 1 : validation.output.salary_exchange_rate
    }

    const effects = lifecycleData({
      status: relations.status.value,
      values,
      previousStatus: existing.status.value,
      translations: context.translations
    })

    const contentHtml = compileTemplate({
      template: relations.policy.description,
      clauses: relations.clauses,
      staff: relations.staff,
      values,
      setup: relations.setup,
      contractNumber: existing.contract_number,
      contractType: relations.contractType,
      duration: { label: formatDateRangeDuration(values.start_date, values.end_date) }
    })

    const contract = await prisma.$transaction(
      async transaction => {
        const renewalActivated =
          relations.status.value === 'ACTIVE' &&
          existing.status.value !== 'ACTIVE' &&
          Boolean(existing.previous_contract_id)

        if (renewalActivated)
          await activateRenewalPredecessor(transaction, {
            contractId,
            previousContractId: existing.previous_contract_id,
            staffId: values.staff_id,
            startDate: toDate(validation.output.start_date),
            endDate: toDate(values.end_date),
            translations: context.translations
          })

        if (['DRAFT', 'PENDING', 'ACTIVE'].includes(relations.status.value) && !renewalActivated)
          await assertNoStaffContractOverlap(transaction, {
            contractId,
            staffId: values.staff_id,
            startDate: toDate(validation.output.start_date),
            endDate: toDate(values.end_date),
            translations: context.translations
          })

        const updated = await transaction.hrmstaffcontract.update({
          where: { id: contractId },
          data: {
            staff_id: values.staff_id,
            contract_type_id: values.contract_type_id,
            template_id: values.template_id,
            duration_id: values.contract_duration || null,
            legal_clause_ids: values.legal_clause_ids,
            start_date: toDate(validation.output.start_date),
            end_date: toDate(values.end_date),
            document_url: nullableText(validation.output.document_url),
            content_html: contentHtml,
            status_id: validation.output.status_id,
            probation_days: Math.trunc(validation.output.probation_days),
            notice_period_days: Math.trunc(validation.output.notice_period_days),
            annual_leave_days: Math.trunc(validation.output.annual_leave_days),
            ...compensationData(values),
            ...effects
          },
          select: contractSelect
        })

        const accessSync = await syncStaffAccess(transaction, {
          staffId: updated.staff_id,
          status: relations.status.value,
          terminationDate: effects.termination_date || (relations.status.value === 'EXPIRED' ? updated.end_date : null)
        })

        if (relations.status.value === 'ACTIVE') {
          await syncStaffCompensationSummary(transaction, updated.staff_id, updated)
        }

        if (existing.staff_id !== updated.staff_id) {
          await syncStaffAccess(transaction, {
            staffId: existing.staff_id,
            status: 'TERMINATED',
            terminationDate: toDate(new Date())
          })
        }

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: renewalActivated ? 'CONTRACT_RENEWED' : 'HRM_CONTRACT_UPDATED',
            module: 'HRM',
            details: { contractId, contractNumber: updated.contract_number, staffId: updated.staff_id, accessSync }
          }
        })

        return updated
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    revalidateContractPaths(contract.id)

    return { success: true, data: normalizeContract(contract), message: context.translations.messages.updated }
  } catch (error) {
    if (
      [
        'TERMINATION_DETAILS_REQUIRED',
        'INVALID_TERMINATION_DATE',
        'ACTIVE_END_DATE_REQUIRED',
        'CONTRACT_START_DATE_NOT_REACHED',
        'EXTENSION_REQUIRED',
        'INVALID_RENEWAL_SOURCE',
        'INVALID_RENEWAL_START_DATE',
        'STAFF_CONTRACT_OVERLAP',
        'STATUS_NOT_FOUND'
      ].includes(error?.code)
    ) {
      return { success: false, code: error.code, error: error.message }
    }

    return { success: false, code: 'CONTRACT_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteStaffContract = async (id, payload = {}) => {
  const context = await getActionContext(payload, CONTRACT_DELETE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const contractId = normalizeId(id)

  if (!contractId) return { success: false, code: 'CONTRACT_NOT_FOUND', error: context.translations.messages.notFound }

  try {
    const deleted = await prisma.$transaction(
      async transaction => {
        const contract = await transaction.hrmstaffcontract.findUnique({
          where: { id: contractId },
          select: {
            id: true,
            contract_number: true,
            staff_id: true,
            status: { select: { value: true } },
            _count: { select: { project_commissions: true } }
          }
        })

        if (!contract) return { notFound: true }
        if (contract.status.value !== 'DRAFT') return { notAllowed: true }
        if (contract._count.project_commissions > 0) return { notAllowed: true }

        await transaction.hrmstaffcontract.delete({ where: { id: contractId } })

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'HRM_CONTRACT_DRAFT_DELETED',
            module: 'HRM',
            entity_type: 'hrmstaffcontract',
            entity_id: contract.id,
            details: {
              contractId: contract.id,
              contractNumber: contract.contract_number,
              staffId: contract.staff_id
            }
          }
        })

        return { contract }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    if (deleted.notFound)
      return { success: false, code: 'CONTRACT_NOT_FOUND', error: context.translations.messages.notFound }

    if (deleted.notAllowed)
      return {
        success: false,
        code: 'CONTRACT_DELETE_NOT_ALLOWED',
        error: context.translations.messages.deleteNotAllowed
      }

    revalidateContractPaths(contractId)

    return { success: true, message: context.translations.messages.deleted }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025')
      return { success: false, code: 'CONTRACT_NOT_FOUND', error: context.translations.messages.notFound }

    return { success: false, code: 'CONTRACT_DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateStaffContractStatus = async (id, statusId, payload = {}) => {
  const context = await getActionContext(payload, CONTRACT_STATUS_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const contractId = normalizeId(id)
  const normalizedStatusId = normalizeId(statusId)

  if (!contractId || !normalizedStatusId) {
    return { success: false, code: 'INVALID_STATUS', error: context.translations.validation.statusInvalid }
  }

  try {
    const [status, existing] = await Promise.all([
      prisma.option.findFirst({
        where: {
          id: normalizedStatusId,
          category: 'CONTRACT_STATUS',
          value: { in: CONTRACT_STATUS_VALUES },
          is_active: true
        },
        select: { id: true, value: true }
      }),
      prisma.hrmstaffcontract.findUnique({
        where: { id: contractId },
        select: {
          id: true,
          previous_contract_id: true,
          staff_id: true,
          start_date: true,
          end_date: true,
          status: { select: { value: true } }
        }
      })
    ])

    if (!status)
      return { success: false, code: 'STATUS_NOT_FOUND', error: context.translations.messages.statusNotFound }
    if (!existing) return { success: false, code: 'CONTRACT_NOT_FOUND', error: context.translations.messages.notFound }

    if (!canTransitionStaffContractStatus(existing.status.value, status.value)) {
      return {
        success: false,
        code: 'INVALID_STATUS_TRANSITION',
        error: context.translations.validation.statusTransitionInvalid
      }
    }

    const effects = lifecycleData({
      status: status.value,
      previousStatus: existing.status.value,
      values: {
        start_date: existing.start_date,
        end_date: existing.end_date,
        termination_date: payload?.termination_date,
        termination_reason: payload?.termination_reason
      },
      translations: context.translations
    })

    const contract = await prisma.$transaction(
      async transaction => {
        const renewalActivated =
          status.value === 'ACTIVE' && existing.status.value !== 'ACTIVE' && Boolean(existing.previous_contract_id)

        if (renewalActivated)
          await activateRenewalPredecessor(transaction, {
            contractId,
            previousContractId: existing.previous_contract_id,
            staffId: existing.staff_id,
            startDate: existing.start_date,
            endDate: existing.end_date,
            translations: context.translations
          })

        if (['DRAFT', 'PENDING', 'ACTIVE'].includes(status.value) && !renewalActivated)
          await assertNoStaffContractOverlap(transaction, {
            contractId,
            staffId: existing.staff_id,
            startDate: existing.start_date,
            endDate: existing.end_date,
            translations: context.translations
          })

        const updated = await transaction.hrmstaffcontract.update({
          where: { id: contractId },
          data: { status_id: status.id, ...effects },
          select: contractSelect
        })

        const accessSync = await syncStaffAccess(transaction, {
          staffId: updated.staff_id,
          status: status.value,
          terminationDate: effects.termination_date || (status.value === 'EXPIRED' ? updated.end_date : null)
        })

        if (status.value === 'ACTIVE') {
          await syncStaffCompensationSummary(transaction, updated.staff_id, updated)
        }

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: renewalActivated ? 'CONTRACT_RENEWED' : 'HRM_CONTRACT_STATUS_UPDATED',
            module: 'HRM',
            details: {
              contractId,
              contractNumber: updated.contract_number,
              previousStatus: existing.status.value,
              status: status.value,
              terminationDate: effects.termination_date,
              terminationReason: effects.termination_reason,
              payrollFrozen: effects.payroll_frozen,
              finalSettlementRequired: effects.final_settlement_required,
              accessSync
            }
          }
        })

        return updated
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    revalidateContractPaths(contract.id)

    return { success: true, data: normalizeContract(contract), message: context.translations.messages.statusUpdated }
  } catch (error) {
    if (
      [
        'TERMINATION_DETAILS_REQUIRED',
        'INVALID_TERMINATION_DATE',
        'ACTIVE_END_DATE_REQUIRED',
        'CONTRACT_START_DATE_NOT_REACHED',
        'EXTENSION_REQUIRED',
        'INVALID_RENEWAL_SOURCE',
        'INVALID_RENEWAL_START_DATE',
        'STAFF_CONTRACT_OVERLAP',
        'STATUS_NOT_FOUND'
      ].includes(error?.code)
    ) {
      return { success: false, code: error.code, error: error.message }
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return { success: false, code: 'CONTRACT_NOT_FOUND', error: context.translations.messages.notFound }
    }

    return { success: false, code: 'STATUS_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}
