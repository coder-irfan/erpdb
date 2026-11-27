'use server'

import { revalidatePath } from 'next/cache'

import sanitizeHtml from 'sanitize-html'
import slugify from 'slugify'
import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { getSystemStatusValues, isSystemStatusCategory } from '@/data/systemStatuses'
import { authorizeAction } from '@/libs/actionAuthorization'
import { hasAgencyServices } from '@/libs/appMode'
import { prisma } from '@/libs/prisma'
import { createOptionSchema, OPTION_CATEGORY_PATTERN } from '@/schemas/options'
import { getDictionary } from '@/utils/getDictionary'
import { sanitizeContractTemplateHtml } from '@/utils/contractTemplateHtml'

const DEFAULT_PAGE_SIZE = 10
const MAX_PAGE_SIZE = 100
const DURATION_UNITS = new Set(['DAY', 'MONTH', 'YEAR'])

const AGENCY_ONLY_CATEGORIES = new Set([
  'CONTRACT_SERVICE_TYPE',
  'HOSTING_PLAN',
  'DOMAIN_TLD',
  'GRAPHIC_DESIGN_DELIVERABLE'
])

const CATEGORY_PATHS = {
  CONTRACT_POLICY: '/[lang]/options/contract-management/contract-templates',
  CONTRACT_CLAUSE: '/[lang]/options/contract-management/contracts',
  CONTRACT_DURATION: '/[lang]/options/contract-management/contracts',
  COUNTRY: '/[lang]/options/contract-management/countries',
  CONTRACT_LANGUAGE: '/[lang]/options/contract-management/countries',
  CONTRACT_TYPE_HRM: '/[lang]/options/contract-management/contract-types',
  CONTRACT_TYPE_CUSTOMER: '/[lang]/options/contract-management/contract-types',
  CONTRACT_TYPE_OTHER: '/[lang]/options/contract-management/contract-types',
  STAFF_POSITION: '/[lang]/options/hrm/positions',
  LEAVE_TYPE: '/[lang]/options/hrm/leave-types',
  PAYROLL_STATUS: '/[lang]/options/hrm/payroll',
  PAYROLL_PAYMENT_METHOD: '/[lang]/options/hrm/payroll',
  LEAD_STATUS: '/[lang]/options/crm/leads',
  LEAD_SOURCE: '/[lang]/options/crm/leads',
  VISITOR_PURPOSE: '/[lang]/options/crm/visitors',
  INCOME_TYPE: '/[lang]/options/finance/income-categories',
  EXPENSE_TYPE: '/[lang]/options/finance-management/expense-categories',
  INVOICE_STATUS: '/[lang]/options/contract-management/invoices',
  PAYMENT_METHOD: '/[lang]/options/contract-management/invoices',
  HOSTING_PLAN: '/[lang]/options/contract-management/hosting-domain',
  DOMAIN_TLD: '/[lang]/options/contract-management/hosting-domain',
  GRAPHIC_DESIGN_DELIVERABLE: '/[lang]/options/contract-management/graphic-design'
}

const CATEGORY_PERMISSION_KEYS = {
  STAFF_POSITION: 'options_hrm_positions',
  LEAVE_TYPE: 'options_hrm_leave_types',
  PAYROLL_STATUS: 'options_hrm_payroll',
  PAYROLL_PAYMENT_METHOD: 'options_hrm_payroll',
  LEAD_STATUS: 'options_crm_leads',
  LEAD_SOURCE: 'options_crm_leads',
  VISITOR_PURPOSE: 'options_crm_visitors',
  CONTRACT_TYPE_HRM: 'options_contract_types',
  CONTRACT_TYPE_CUSTOMER: 'options_contract_types',
  CONTRACT_TYPE_OTHER: 'options_contract_types',
  CONTRACT_POLICY: 'options_contract_templates',
  CONTRACT_CLAUSE: 'options_contract_policies',
  CONTRACT_DURATION: 'options_contract_policies',
  COUNTRY: 'options_contract_countries',
  CONTRACT_LANGUAGE: 'options_contract_countries',
  INVOICE_STATUS: 'options_invoices',
  PAYMENT_METHOD: 'options_invoices',
  INVENTORY_CATEGORY: 'options_inventory_categories',
  INCOME_TYPE: 'options_income_categories',
  EXPENSE_TYPE: 'options_expense_categories',
  HOSTING_PLAN: 'options_hosting_domain',
  DOMAIN_TLD: 'options_hosting_domain',
  GRAPHIC_DESIGN_DELIVERABLE: 'options_graphic_design'
}

const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)
const normalizeId = value => (typeof value === 'string' ? value.trim() : '')
const isValidCategory = category => typeof category === 'string' && OPTION_CATEGORY_PATTERN.test(category)
const isUnavailableCategory = category => !hasAgencyServices() && AGENCY_ONLY_CATEGORIES.has(category)

const unavailableCategoryError = translations => ({
  success: false,
  code: 'AGENCY_FEATURE_DISABLED',
  error: translations.messages.invalidCategory
})

const durationLabel = ({ amount, unit }) =>
  `${amount} ${unit === 'DAY' ? 'Day' : unit === 'MONTH' ? 'Month' : 'Year'}${amount === 1 ? '' : 's'}`

const durationError = locale => {
  if (locale === 'fa') return 'یک عدد صحیح وارد کنید و روز، ماه یا سال را انتخاب کنید.'
  if (locale === 'ps') return 'یوه بشپړه شمېره دننه کړئ او ورځ، میاشت یا کال وټاکئ.'

  return 'Enter a whole number and choose Day, Month, or Year.'
}

const normalizeDuration = payload => {
  const amountText =
    typeof payload?.duration_amount === 'string' || typeof payload?.duration_amount === 'number'
      ? String(payload.duration_amount).trim()
      : ''

  const amount = Number(amountText)
  const unit = typeof payload?.duration_unit === 'string' ? payload.duration_unit.trim().toUpperCase() : ''

  if (!/^[1-9]\d*$/.test(amountText) || !Number.isSafeInteger(amount) || !DURATION_UNITS.has(unit)) return null

  return { amount, unit }
}

const immutableStatusError = translations => ({
  success: false,
  code: 'SYSTEM_STATUS_IMMUTABLE',
  error:
    translations.messages.systemStatusImmutable ||
    'System workflow statuses are fixed by the application and cannot be changed from options.'
})

const getCategoryPermission = (category, action) => {
  const key = CATEGORY_PERMISSION_KEYS[category]

  return key ? [`${key}:${action}`] : ['options:read']
}

const getReadPermissions = category => [
  ...getCategoryPermission(category, 'read'),
  ...(category === 'STAFF_POSITION' ? ['hrm:read', 'hrm:write'] : []),
  ...(category === 'LEAVE_TYPE' ? ['hrm:read', 'hrm:write', 'hrm_leave:read', 'hrm_leave:write'] : []),
  ...(category.startsWith('PAYROLL_') ? ['hrm_payroll:read', 'hrm_payroll:write'] : []),
  ...(category.startsWith('LEAD_') ? ['crm:read', 'crm:write', 'crm_lead:read', 'crm_lead:write'] : []),
  ...(category === 'VISITOR_PURPOSE' ? ['crm:read', 'crm:write', 'crm_visitor:read', 'crm_visitor:write'] : []),
  ...(['INCOME_TYPE', 'EXPENSE_TYPE'].includes(category) ? ['finance:read', 'finance:write'] : []),
  ...(category.startsWith('CONTRACT_') ? ['contracts:read', 'contracts:write', 'hrm:read'] : [])
]

const getActionContext = async (payload, permissions) => {
  const locale = normalizeLocale(payload?.locale)
  const dictionary = await getDictionary(locale)
  const authorization = await authorizeAction(permissions)
  const translations = dictionary.optionsManagement

  if (!authorization.authorized) {
    const error =
      authorization.code === 'UNAUTHENTICATED' ? translations.messages.unauthenticated : translations.messages.forbidden

    return { authorized: false, code: authorization.code, error, translations }
  }

  return { authorized: true, session: authorization.session, locale, translations }
}

const normalizeOption = option => ({
  id: option.id,
  name: option.label,
  value: option.value,
  category: option.category,
  description: option.description,
  duration_amount: option.duration_amount,
  duration_unit: option.duration_unit,
  leave_behavior: option.leave_behavior,
  is_active: option.is_active,
  is_default: option.is_default,
  is_in_use: Object.values(option._count || {}).some(count => Number(count) > 0),
  sort_order: option.sort_order,
  created_at: option.created_at.toISOString(),
  updated_at: option.updated_at.toISOString()
})

const optionDependencyCountSelect = {
  contract_types: true,
  contract_statuses: true,
  leave_types: true,
  leave_statuses: true,
  expense_payment_methods: true,
  income_payment_methods: true,
  loan_repayment_methods: true,
  lead_sources: true,
  lead_statuses: true,
  project_statuses: true,
  project_priorities: true,
  task_statuses: true,
  task_priorities: true,
  contract_statuses_ref: true,
  contract_types_ref: true,
  contract_templates_ref: true,
  staff_contract_templates: true,
  staff_contract_durations: true,
  contract_countries: true,
  crm_client_countries: true,
  crm_lead_countries: true,
  project_countries: true,
  contract_levels: true,
  invoice_statuses: true,
  income_types: true,
  expense_types: true,
  loan_statuses: true,
  inventory_categories: true,
  inventory_statuses: true
}

const getOptionUsage = async (option, client = prisma) => {
  const relationCounts = Object.fromEntries(
    Object.entries(option._count || {}).map(([relation, count]) => [relation, Number(count) || 0])
  )

  const relationCount = Object.values(relationCounts).reduce((total, count) => total + count, 0)

  const [staffPositionCount, durationContractCount] = await Promise.all([
    option.category === 'STAFF_POSITION'
      ? client.hrmstaff.count({ where: { position: option.label } })
      : Promise.resolve(0),
    option.category === 'CONTRACT_DURATION'
      ? client.contract.count({ where: { contract_duration: option.id } })
      : Promise.resolve(0)
  ])

  return {
    total: relationCount + staffPositionCount + durationContractCount,
    breakdown: {
      ...relationCounts,
      ...(staffPositionCount ? { staff_positions: staffPositionCount } : {}),
      ...(durationContractCount ? { duration_contracts: durationContractCount } : {})
    }
  }
}

const deactivationConfirmationRequired = (translations, usage) => ({
  success: false,
  code: 'OPTION_IN_USE_CONFIRMATION_REQUIRED',
  error:
    translations.messages.deactivationInUseWarning ||
    'This option is used by existing records. Confirm deactivation to keep those historical values while blocking new use.',
  usageCount: usage.total,
  usageBreakdown: usage.breakdown,
  data: { usageCount: usage.total, usageBreakdown: usage.breakdown }
})

const sanitizeDescription = (description, category) => {
  if (!description) return null

  if (category === 'STAFF_POSITION') {
    return sanitizeHtml(description, { allowedTags: [], allowedAttributes: {} }).trim() || null
  }

  return sanitizeContractTemplateHtml(description) || null
}

const getUniqueValue = async (category, name, excludedId = null) => {
  const baseValue = slugify(name, { lower: true, strict: true, trim: true }) || 'option'
  let value = baseValue
  let suffix = 2

  while (true) {
    const existing = await prisma.option.findUnique({
      where: { category_value: { category, value } },
      select: { id: true }
    })

    if (!existing || existing.id === excludedId) return value

    value = `${baseValue}-${suffix}`
    suffix += 1
  }
}

const revalidateOptionPaths = category => {
  revalidatePath('/[lang]/options', 'page')

  if (CATEGORY_PATHS[category]) revalidatePath(CATEGORY_PATHS[category], 'page')

  if (category === 'STAFF_POSITION') revalidatePath('/[lang]/hrm/staff', 'page')
  if (category === 'LEAVE_TYPE') revalidatePath('/[lang]/hrm/leaves', 'page')
  if (category.startsWith('LEAD_')) revalidatePath('/[lang]/crm/leads', 'page')
  if (category === 'VISITOR_PURPOSE') revalidatePath('/[lang]/crm/visitors', 'page')

  if (category === 'INCOME_TYPE') {
    revalidatePath('/[lang]/finance/income', 'page')
    revalidatePath('/[lang]/finance/incomes', 'page')
  }

  if (category === 'EXPENSE_TYPE') {
    revalidatePath('/[lang]/finance/expenses', 'page')
  }

  if (category.startsWith('CONTRACT_')) revalidatePath('/[lang]/contracts', 'page')

  if (category === 'INVOICE_STATUS' || category === 'PAYMENT_METHOD') {
    revalidatePath('/[lang]/contracts/invoices', 'page')
  }
}

export const getOptionsByCategory = async (category, payload = {}) => {
  const context = await getActionContext(payload, getReadPermissions(category))

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  if (isUnavailableCategory(category)) return unavailableCategoryError(context.translations)

  if (!isValidCategory(category)) {
    return { success: false, code: 'INVALID_CATEGORY', error: context.translations.messages.invalidCategory }
  }

  try {
    const options = await prisma.option.findMany({
      where: {
        category,
        is_active: true,
        ...(isSystemStatusCategory(category) && { value: { in: getSystemStatusValues(category) } })
      },
      orderBy: { label: 'asc' }
    })

    return { success: true, data: options.map(normalizeOption) }
  } catch {
    return { success: false, code: 'OPTIONS_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getOptionsListPaginated = async (payload = {}) => {
  const category = typeof payload.category === 'string' ? payload.category : ''
  const context = await getActionContext(payload, getCategoryPermission(category, 'read'))

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  if (isUnavailableCategory(category)) return unavailableCategoryError(context.translations)

  if (!isValidCategory(category)) {
    return { success: false, code: 'INVALID_CATEGORY', error: context.translations.messages.invalidCategory }
  }

  const requestedPage = Number.parseInt(payload.page, 10)
  const requestedLimit = Number.parseInt(payload.limit, 10)
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1

  const limit =
    Number.isFinite(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE

  const search = typeof payload.search === 'string' ? payload.search.trim() : ''

  const where = {
    category,
    ...(isSystemStatusCategory(category) && { value: { in: getSystemStatusValues(category) } }),
    ...(search && {
      OR: [{ label: { contains: search } }, { value: { contains: search } }, { description: { contains: search } }]
    })
  }

  try {
    const [totalCount, options] = await prisma.$transaction([
      prisma.option.count({ where }),
      prisma.option.findMany({
        where,
        include: { _count: { select: optionDependencyCountSelect } },
        orderBy: { label: 'asc' },
        skip: (page - 1) * limit,
        take: limit
      })
    ])

    return {
      success: true,
      data: {
        options: options.map(normalizeOption),
        totalCount,
        page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit))
      }
    }
  } catch {
    return { success: false, code: 'OPTIONS_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const createOption = async (payload = {}) => {
  const context = await getActionContext(payload, getCategoryPermission(payload?.category, 'manage'))

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  if (isUnavailableCategory(payload?.category)) return unavailableCategoryError(context.translations)

  const isDuration = payload?.category === 'CONTRACT_DURATION'
  const duration = isDuration ? normalizeDuration(payload) : null

  if (isDuration && !duration) {
    return {
      success: false,
      code: 'INVALID_CONTRACT_DURATION',
      error: durationError(context.locale)
    }
  }

  const validation = safeParse(createOptionSchema(context.translations.validation), {
    name: duration ? durationLabel(duration) : payload.name,
    category: payload.category,
    description: payload.description ?? '',
    is_active: payload.is_active ?? true,
    duration_amount: duration ? String(duration.amount) : '',
    duration_unit: duration?.unit || '',
    leave_behavior: payload.leave_behavior || 'PAID_BALANCE'
  })

  if (!validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues[0]?.message || context.translations.validation.invalidSubmission
    }
  }

  if (isSystemStatusCategory(validation.output.category)) return immutableStatusError(context.translations)

  try {
    const duplicate = await prisma.option.findFirst({
      where: { category: validation.output.category, label: validation.output.name },
      select: { id: true }
    })

    if (duplicate) {
      return { success: false, code: 'OPTION_EXISTS', error: context.translations.messages.exists }
    }

    const value = await getUniqueValue(validation.output.category, validation.output.name)

    const option = await prisma.$transaction(async transaction => {
      const createdOption = await transaction.option.create({
        data: {
          category: validation.output.category,
          label: validation.output.name,
          value,
          description: sanitizeDescription(validation.output.description, validation.output.category),
          is_active: validation.output.is_active,
          ...(validation.output.category === 'CONTRACT_DURATION' && {
            duration_amount: duration.amount,
            duration_unit: duration.unit
          }),
          leave_behavior: validation.output.category === 'LEAVE_TYPE' ? validation.output.leave_behavior : null
        }
      })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'OPTION_CREATED',
          module: 'OPTIONS',
          details: { optionId: createdOption.id, category: createdOption.category, optionName: createdOption.label }
        }
      })

      return createdOption
    })

    revalidateOptionPaths(option.category)

    return { success: true, data: normalizeOption(option), message: context.translations.messages.created }
  } catch (error) {
    if (error?.code === 'P2002') {
      return { success: false, code: 'OPTION_EXISTS', error: context.translations.messages.exists }
    }

    return { success: false, code: 'OPTION_CREATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateOption = async (id, payload = {}) => {
  const context = await getActionContext(payload, getCategoryPermission(payload?.category, 'manage'))

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  if (isUnavailableCategory(payload?.category)) return unavailableCategoryError(context.translations)

  const optionId = normalizeId(id)

  const isDuration = payload?.category === 'CONTRACT_DURATION'
  const duration = isDuration ? normalizeDuration(payload) : null

  if (isDuration && !duration) {
    return {
      success: false,
      code: 'INVALID_CONTRACT_DURATION',
      error: durationError(context.locale)
    }
  }

  const validation = safeParse(createOptionSchema(context.translations.validation), {
    name: duration ? durationLabel(duration) : payload.name,
    category: payload.category,
    description: payload.description ?? '',
    is_active: payload.is_active ?? true,
    duration_amount: duration ? String(duration.amount) : '',
    duration_unit: duration?.unit || '',
    leave_behavior: payload.leave_behavior || 'PAID_BALANCE'
  })

  if (!optionId || !validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues?.[0]?.message || context.translations.validation.invalidSubmission
    }
  }

  if (isSystemStatusCategory(validation.output.category)) return immutableStatusError(context.translations)

  try {
    const [currentOption, duplicate] = await Promise.all([
      prisma.option.findUnique({
        where: { id: optionId },
        select: {
          id: true,
          category: true,
          label: true,
          is_active: true,
          leave_behavior: true,
          _count: { select: optionDependencyCountSelect }
        }
      }),
      prisma.option.findFirst({
        where: {
          category: validation.output.category,
          label: validation.output.name,
          NOT: { id: optionId }
        },
        select: { id: true }
      })
    ])

    if (!currentOption || currentOption.category !== validation.output.category) {
      return { success: false, code: 'OPTION_NOT_FOUND', error: context.translations.messages.notFound }
    }

    if (currentOption.is_active !== validation.output.is_active) {
      return {
        success: false,
        code: 'STATUS_CHANGE_REQUIRES_TOGGLE',
        error:
          context.translations.messages.statusChangeRequiresToggle ||
          'Use the Activate or Deactivate action to change an option status.'
      }
    }

    if (
      currentOption.category === 'LEAVE_TYPE' &&
      currentOption._count.leave_types > 0 &&
      validation.output.leave_behavior !== currentOption.leave_behavior
    ) {
      return {
        success: false,
        code: 'LEAVE_BEHAVIOR_LOCKED',
        error: context.translations.messages.leaveBehaviorLocked
      }
    }

    if (duplicate) {
      return { success: false, code: 'OPTION_EXISTS', error: context.translations.messages.exists }
    }

    const value = await getUniqueValue(validation.output.category, validation.output.name, optionId)

    const option = await prisma.$transaction(async transaction => {
      const updatedOption = await transaction.option.update({
        where: { id: optionId },
        data: {
          label: validation.output.name,
          value,
          description: sanitizeDescription(validation.output.description, validation.output.category),
          is_active: validation.output.is_active,
          ...(validation.output.category === 'CONTRACT_DURATION' && {
            duration_amount: duration.amount,
            duration_unit: duration.unit
          }),
          leave_behavior: validation.output.category === 'LEAVE_TYPE' ? validation.output.leave_behavior : null
        }
      })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'OPTION_UPDATED',
          module: 'OPTIONS',
          details: { optionId, category: updatedOption.category, optionName: updatedOption.label }
        }
      })

      return updatedOption
    })

    revalidateOptionPaths(option.category)

    return { success: true, data: normalizeOption(option), message: context.translations.messages.updated }
  } catch (error) {
    if (error?.code === 'P2002') {
      return { success: false, code: 'OPTION_EXISTS', error: context.translations.messages.exists }
    }

    return { success: false, code: 'OPTION_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const toggleOptionStatus = async (id, isActive, payload = {}) => {
  const optionId = normalizeId(id)

  const currentOption = optionId
    ? await prisma.option.findUnique({ where: { id: optionId }, select: { category: true } })
    : null

  const context = await getActionContext(payload, getCategoryPermission(currentOption?.category, 'manage'))

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  if (isUnavailableCategory(currentOption?.category)) return unavailableCategoryError(context.translations)

  if (!optionId || typeof isActive !== 'boolean') {
    return { success: false, code: 'INVALID_STATUS', error: context.translations.validation.statusInvalid }
  }

  try {
    const existingOption = await prisma.option.findUnique({
      where: { id: optionId },
      select: {
        id: true,
        category: true,
        label: true,
        is_active: true,
        _count: { select: optionDependencyCountSelect }
      }
    })

    if (!existingOption) {
      return { success: false, code: 'OPTION_NOT_FOUND', error: context.translations.messages.notFound }
    }

    // Workflow statuses are application-owned state-machine values and are never configurable.
    if (isSystemStatusCategory(existingOption.category)) return immutableStatusError(context.translations)

    const isDeactivation = existingOption.is_active && !isActive
    const usage = isDeactivation ? await getOptionUsage(existingOption) : { total: 0, breakdown: {} }

    if (isDeactivation && usage.total > 0 && !payload?.confirmInUse) {
      return deactivationConfirmationRequired(context.translations, usage)
    }

    const option = await prisma.$transaction(async transaction => {
      const updatedOption = await transaction.option.update({ where: { id: optionId }, data: { is_active: isActive } })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'OPTION_STATUS_UPDATED',
          module: 'OPTIONS',
          details: {
            optionId,
            category: updatedOption.category,
            optionName: updatedOption.label,
            previousIsActive: existingOption.is_active,
            isActive,
            usageCount: usage.total,
            usageBreakdown: usage.breakdown,
            confirmedInUseDeactivation: Boolean(isDeactivation && usage.total > 0)
          }
        }
      })

      return updatedOption
    })

    revalidateOptionPaths(option.category)

    return {
      success: true,
      data: { ...normalizeOption(option), usageCount: usage.total, usageBreakdown: usage.breakdown },
      usageCount: usage.total,
      usageBreakdown: usage.breakdown,
      message: context.translations.messages.statusUpdated
    }
  } catch {
    return { success: false, code: 'OPTION_STATUS_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteOption = async (id, payload = {}) => {
  const optionId = normalizeId(id)

  const currentOption = optionId
    ? await prisma.option.findUnique({ where: { id: optionId }, select: { category: true } })
    : null

  const context = await getActionContext(payload, getCategoryPermission(currentOption?.category, 'manage'))

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  if (isUnavailableCategory(currentOption?.category)) return unavailableCategoryError(context.translations)

  if (!optionId) return { success: false, code: 'OPTION_NOT_FOUND', error: context.translations.messages.notFound }

  try {
    const option = await prisma.option.findUnique({
      where: { id: optionId },
      select: {
        id: true,
        category: true,
        label: true,
        _count: { select: optionDependencyCountSelect }
      }
    })

    if (!option) {
      return { success: false, code: 'OPTION_NOT_FOUND', error: context.translations.messages.notFound }
    }

    if (isSystemStatusCategory(option.category)) return immutableStatusError(context.translations)

    const usage = await getOptionUsage(option)

    if (usage.total > 0) {
      return { success: false, code: 'OPTION_IN_USE', error: context.translations.messages.inUse }
    }

    await prisma.$transaction(async transaction => {
      await transaction.option.delete({ where: { id: option.id } })
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'OPTION_DELETED',
          module: 'OPTIONS',
          details: { optionId: option.id, category: option.category, optionName: option.label }
        }
      })
    })

    revalidateOptionPaths(option.category)

    return { success: true, message: context.translations.messages.deleted }
  } catch (error) {
    if (error?.code === 'P2003') {
      return { success: false, code: 'OPTION_IN_USE', error: context.translations.messages.inUse }
    }

    return { success: false, code: 'OPTION_DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}
