'use server'

import { revalidatePath } from 'next/cache'

import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { CONTRACT_STATUS_VALUES, canTransitionCustomerContractStatus } from '@/data/contracts'
import { CONTRACT_TYPE_DOMAINS } from '@/data/contractTypes'
import { STATUS_GROUPS } from '@/data/systemStatuses'
import { authorizeAction } from '@/libs/actionAuthorization'
import { hasAgencyServices } from '@/libs/appMode'
import { runContractExpirationAuditCore } from '@/libs/contractExpirationAudit'
import { getContractStatusOptions } from '@/libs/contractStatuses'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { getContractTypeOptions } from '@/libs/contractTypes'
import { compileCustomerContractTemplate } from '@/libs/customerContractTemplate'
import { prisma } from '@/libs/prisma'
import { nextSequentialNumber, withSequentialNumberRetry } from '@/libs/sequentialNumbers'
import { createContractSchema } from '@/schemas/contracts'
import { appendContractClauses } from '@/utils/contractClauses'
import { hasAnyPermission } from '@/utils/rbac'
import {
  calculateContractEndDate,
  formatDateRangeDuration,
  getRemainingDays,
  toUtcDateOnly
} from '@/utils/contractDuration'
import {
  SYSTEM_BASE_CURRENCY,
  convertToBaseCurrency,
  sumBaseAtLockedRatesToUsd,
  toFiniteNumber
} from '@/utils/formatCurrency'
import { getDictionary } from '@/utils/getDictionary'
import { serializeDatabaseContractMetadata } from '@/utils/databaseContractMetadata'
import { serializeGraphicDesignContractMetadata } from '@/utils/graphicDesignContractMetadata'
import { serializeHostingContractMetadata } from '@/utils/hostingContractMetadata'
import { serializeWebsiteContractMetadata } from '@/utils/websiteContractMetadata'

const FORM_PERMISSIONS = [
  'contracts:read',
  'contracts:create',
  'contracts:update',
  'contracts_other:read',
  'contracts_other:create',
  'contracts_other:update'
]

const DEFAULT_PAGE_SIZE = 10
const MAX_PAGE_SIZE = 100
const DRAFT_VALUES = STATUS_GROUPS.DRAFT_CONTRACT
const ACTIVE_PROJECT_STATUS_VALUES = STATUS_GROUPS.ACTIVE_PROJECT
const CONTRACT_CONTEXTS = ['CUSTOMER', 'OTHERS']
const agencyServicesEnabled = hasAgencyServices()

const SERVICE_NUMBER_PREFIXES = {
  WEBSITE_DEVELOPMENT: 'WD',
  GRAPHIC_DESIGN: 'GD',
  HOSTING_DOMAIN: 'HD',
  DATABASE: 'D'
}

const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)
const normalizeId = value => (typeof value === 'string' ? value.trim() : '')

const normalizeContractContext = value => (CONTRACT_CONTEXTS.includes(value) ? value : null)

const hasControlledLifecycle = contractContext => ['CUSTOMER', 'OTHERS'].includes(contractContext)

const getContractPermission = (contractContext, action) =>
  `${contractContext === 'OTHERS' ? 'contracts_other' : 'contracts'}:${action}`

const getContextTypeCategories = contractContext => [
  CONTRACT_TYPE_DOMAINS[contractContext],
  ...(['CUSTOMER', 'OTHERS'].includes(contractContext) ? ['CONTRACT_TYPE'] : [])
]

const getContractScopeWhere = contractContext =>
  contractContext === 'OTHERS'
    ? {
        contract_type: { is: { category: { in: getContextTypeCategories(contractContext) } } },
        client_id: null,
        vendor_id: { not: null }
      }
    : {
        contract_type: { is: { category: { in: getContextTypeCategories(contractContext) } } },
        client_id: { not: null },
        ...(!agencyServicesEnabled && { service_type_id: null })
      }

const getContext = async (payload, permissions) => {
  const locale = normalizeLocale(payload?.locale)
  const [authorization, dictionary] = await Promise.all([authorizeAction(permissions), getDictionary(locale)])
  const translations = dictionary.contractsMain

  if (!authorization.authorized) {
    return {
      authorized: false,
      code: authorization.code,
      error:
        authorization.code === 'UNAUTHENTICATED'
          ? translations.messages.unauthenticated
          : translations.messages.forbidden,
      locale,
      translations
    }
  }

  return { authorized: true, session: authorization.session, locale, translations }
}

const contractSelect = {
  id: true,
  previous_contract_id: true,
  client_id: true,
  vendor_id: true,
  lead_id: true,
  contract_number: true,
  title: true,
  status_id: true,
  total_amount: true,
  contract_duration: true,
  contract_type_id: true,
  service_type_id: true,
  service_metadata: true,
  template_id: true,
  content_html: true,
  legal_clause_ids: true,
  country_id: true,
  percentage: true,
  currency: true,
  exchange_rate: true,
  amount_base: true,
  level_id: true,
  signed_date: true,
  start_date: true,
  end_date: true,
  renewal_status: true,
  document_url: true,
  account_manager_id: true,
  created_by_user_id: true,
  created_at: true,
  updated_at: true,
  client: {
    select: {
      id: true,
      company_name: true,
      primary_contact_name: true,
      email: true,
      phone: true,
      address: true,
      tax_id: true
    }
  },
  vendor: {
    select: {
      id: true,
      company_name: true,
      contact_name: true,
      email: true,
      phone: true,
      address: true,
      is_active: true
    }
  },
  status: { select: { id: true, label: true, value: true, color_code: true, is_active: true } },
  contract_type: { select: { id: true, label: true, value: true, category: true, is_active: true } },
  service_type: { select: { id: true, label: true, value: true, category: true, is_active: true } },
  template: { select: { id: true, label: true, value: true, description: true, is_active: true } },
  country: { select: { id: true, label: true, value: true } },
  level: { select: { id: true, label: true, value: true } },
  account_manager: {
    select: {
      id: true,
      first_name: true,
      last_name: true,
      email: true,
      phone: true,
      position: true,
      user: { select: { image: true } }
    }
  },
  created_by_user: { select: { name: true } },
  previous_contract: {
    select: {
      id: true,
      contract_number: true,
      start_date: true,
      end_date: true,
      status: { select: { id: true, label: true, value: true, color_code: true } }
    }
  },
  renewed_contract: {
    select: {
      id: true,
      contract_number: true,
      start_date: true,
      end_date: true,
      status: { select: { id: true, label: true, value: true, color_code: true } }
    }
  },
  _count: { select: { projects: true, invoices: true, incomes: true, notifications: true } }
}

const canHardDeleteContract = contract =>
  contract?.status?.value === 'DRAFT' &&
  !contract.signed_date &&
  !contract.document_url &&
  ['projects', 'invoices', 'incomes', 'notifications'].every(key => Number(contract?._count?.[key] || 0) === 0)

const normalizeRelatedContract = contract =>
  contract
    ? {
        ...contract,
        start_date: contract.start_date.toISOString(),
        end_date: contract.end_date.toISOString()
      }
    : null

const normalizeContract = (contract, durationOptions = new Map()) => ({
  ...contract,
  total_amount: contract.total_amount.toFixed(2),
  exchange_rate: contract.exchange_rate.toFixed(4),
  amount_base: contract.amount_base.toFixed(2),
  percentage: contract.percentage?.toFixed(2) ?? null,
  amount_usd: convertToBaseCurrency(contract.total_amount, contract.currency, contract.exchange_rate, 'USD').toFixed(2),
  signed_date: contract.signed_date?.toISOString() ?? null,
  start_date: contract.start_date.toISOString(),
  end_date: contract.end_date.toISOString(),
  created_at: contract.created_at.toISOString(),
  updated_at: contract.updated_at.toISOString(),
  remaining_days: getRemainingDays(contract.end_date),
  duration_option: durationOptions.get(contract.contract_duration) ?? null,
  previous_contract: normalizeRelatedContract(contract.previous_contract),
  renewed_contract: normalizeRelatedContract(contract.renewed_contract),
  account_manager: contract.account_manager
    ? {
        ...contract.account_manager,
        full_name: `${contract.account_manager.first_name} ${contract.account_manager.last_name}`.trim()
      }
    : null
})

const localizeContractStatus = (contract, statusLabels = {}) => ({
  ...contract,
  status: contract.status
    ? { ...contract.status, label: statusLabels[contract.status.value] || contract.status.label }
    : contract.status
})

const getDurationMap = async contracts => {
  const ids = [...new Set(contracts.map(contract => contract.contract_duration).filter(Boolean))]

  if (ids.length === 0) return new Map()

  const options = await prisma.option.findMany({
    where: { id: { in: ids }, category: 'CONTRACT_DURATION' },
    select: { id: true, label: true, value: true, description: true, duration_amount: true, duration_unit: true }
  })

  return new Map(options.map(option => [option.id, option]))
}

const getTabWhere = tab => {
  const today = toUtcDateOnly(new Date())
  const inThirtyDays = new Date(today)

  inThirtyDays.setUTCDate(inThirtyDays.getUTCDate() + 30)

  if (tab === 'ACTIVE') {
    return { status: { is: { value: 'ACTIVE' } }, end_date: { gte: today } }
  }

  if (tab === 'EXPIRING') {
    return { status: { is: { value: 'ACTIVE' } }, end_date: { gte: today, lte: inThirtyDays } }
  }

  if (tab === 'DRAFT') return { status: { is: { value: { in: DRAFT_VALUES } } } }

  if (tab === 'EXPIRED') {
    return {
      OR: [
        { status: { is: { value: 'EXPIRED' } } },
        { AND: [{ status: { is: { value: 'ACTIVE' } } }, { end_date: { lt: today } }] }
      ]
    }
  }

  if (tab === 'CANCELLED') return { status: { is: { value: 'CANCELLED' } } }

  return { status: { isNot: { value: 'CANCELLED' } } }
}

const validateRelations = async (values, currentContract = null) => {
  const countryCategory = 'COUNTRY'
  const currentClauseIds = Array.isArray(currentContract?.legal_clause_ids) ? currentContract.legal_clause_ids : []

  const categories = [
    ['status', values.status_id, 'CONTRACT_STATUS', currentContract?.status_id],
    ['duration', values.contract_duration, 'CONTRACT_DURATION', currentContract?.contract_duration],
    ['country', values.country_id, countryCategory, currentContract?.country_id],
    ['level', values.level_id, 'CONTRACT_LEVEL', currentContract?.level_id]
  ]

  const [client, lead, manager, contractType, serviceType, template, clauses, setup, ...optionResults] =
    await Promise.all([
      values.client_id
        ? prisma.crmclient.findUnique({
            where: { id: values.client_id },
            select: {
              id: true,
              company_name: true,
              primary_contact_name: true,
              email: true,
              phone: true,
              address: true,
              tax_id: true,
              status: true,
              service_leads: values.service_type_id
                ? {
                    where: { service_type_id: values.service_type_id },
                    select: { id: true },
                    orderBy: { created_at: 'desc' },
                    take: 1
                  }
                : false
            }
          })
        : null,
      values.lead_id ? prisma.crmlead.findUnique({ where: { id: values.lead_id }, select: { id: true } }) : null,
      values.account_manager_id
        ? prisma.hrmstaff.findFirst({
            where: { id: values.account_manager_id, status: 'ACTIVE' },
            select: { id: true, first_name: true, last_name: true, email: true, phone: true, position: true }
          })
        : null,
      prisma.option.findFirst({
        where: {
          id: values.contract_type_id,
          category: {
            in: getContextTypeCategories(values.target_category)
          },
          ...(currentContract?.contract_type_id === values.contract_type_id ? {} : { is_active: true })
        },
        select: { id: true, label: true, value: true, description: true, category: true }
      }),
      values.service_type_id
        ? prisma.option.findFirst({
            where: {
              id: values.service_type_id,
              category: 'CONTRACT_SERVICE_TYPE',
              ...(currentContract?.service_type_id === values.service_type_id ? {} : { is_active: true })
            },
            select: { id: true, label: true, value: true, category: true, is_active: true }
          })
        : null,
      values.template_id
        ? prisma.option.findFirst({
            where: {
              id: values.template_id,
              category: 'CONTRACT_POLICY',
              ...(currentContract?.template_id === values.template_id ? {} : { is_active: true })
            },
            select: { id: true, label: true, value: true, description: true }
          })
        : null,
      values.legal_clause_ids.length
        ? prisma.option.findMany({
            where: {
              id: { in: values.legal_clause_ids },
              category: 'CONTRACT_CLAUSE',
              OR: [{ is_active: true }, { id: { in: currentClauseIds } }]
            },
            select: { id: true, label: true, description: true, sort_order: true },
            orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
          })
        : [],
      getCompanySetupRecord(),
      ...categories.map(([, id, category, currentId]) =>
        id
          ? prisma.option.findFirst({
              where: { id, category, ...(id === currentId ? {} : { is_active: true }) },
              select: {
                id: true,
                label: true,
                value: true,
                description: true,
                duration_amount: true,
                duration_unit: true
              }
            })
          : null
      )
    ])

  const statusOption = optionResults[categories.findIndex(([key]) => key === 'status')]

  const statusIsCanonical =
    statusOption &&
    (CONTRACT_STATUS_VALUES.includes(statusOption.value) || currentContract?.status_id === statusOption.id)

  return {
    client,
    lead,
    manager,
    contractType,
    serviceType,
    template,
    clauses,
    setup,
    ...Object.fromEntries(
      categories.map(([key], index) => [key, key === 'status' && !statusIsCanonical ? null : optionResults[index]])
    )
  }
}

const validationPayload = (payload, contractContext) => ({
  target_category: contractContext,
  client_id: payload?.client_id,
  vendor_id: payload?.vendor_id || '',
  vendor_name: payload?.vendor_name || '',
  vendor_contact_name: payload?.vendor_contact_name || '',
  vendor_contact_email: payload?.vendor_contact_email || '',
  vendor_phone: payload?.vendor_phone || '',
  vendor_address: payload?.vendor_address || '',
  previous_contract_id: payload?.previous_contract_id || '',
  lead_id: payload?.lead_id || '',
  title: payload?.title,
  contract_type_id: payload?.contract_type_id,
  service_type_id: payload?.service_type_id || '',
  service_metadata: payload?.service_metadata,
  template_id: payload?.template_id || '',
  contract_duration: payload?.contract_duration || '',
  legal_clause_ids: Array.isArray(payload?.legal_clause_ids) ? payload.legal_clause_ids : [],
  total_amount: String(payload?.total_amount ?? ''),
  currency: payload?.currency,
  exchange_rate: String(payload?.exchange_rate ?? ''),
  start_date: payload?.start_date,
  end_date: payload?.end_date || '',
  status_id: payload?.status_id,
  country_id: payload?.country_id || '',
  level_id: payload?.level_id || '',
  account_manager_id: payload?.account_manager_id || '',
  termination_reason: payload?.termination_reason || ''
})

const prepareContractData = async (values, translations, currentContract = null) => {
  const relations = await validateRelations(values, currentContract)
  const isOther = values.target_category === 'OTHERS'
  const isCustomer = values.target_category === 'CUSTOMER'

  if (
    (!isOther && !relations.client) ||
    !relations.contractType ||
    ((isCustomer || isOther) && !relations.template) ||
    !relations.status ||
    (values.contract_duration && !relations.duration) ||
    relations.clauses.length !== new Set(values.legal_clause_ids).size
  ) {
    return { success: false, error: translations.validation.invalidOption }
  }

  if (
    isCustomer &&
    relations.client.status !== 'ACTIVE' &&
    (!currentContract || currentContract.client_id !== values.client_id)
  ) {
    return { success: false, error: translations.validation.activeClientRequired }
  }

  const serviceTypeId = values.service_type_id || currentContract?.service_type_id || null

  if (serviceTypeId && !relations.serviceType && serviceTypeId !== currentContract?.service_type_id) {
    return { success: false, error: translations.validation.invalidOption }
  }

  const serviceType = relations.serviceType || currentContract?.service_type || null
  const eligibleServiceLead = relations.client?.service_leads?.[0] || null

  if (
    isCustomer &&
    serviceTypeId &&
    !eligibleServiceLead &&
    !(currentContract?.client_id === values.client_id && currentContract?.service_type_id === serviceTypeId)
  ) {
    return { success: false, error: translations.validation.invalidOption }
  }

  let serviceMetadata = values.service_metadata ?? currentContract?.service_metadata ?? null
  let serviceAmount = null

  if (serviceType?.value === 'WEBSITE_DEVELOPMENT') {
    try {
      serviceMetadata = serializeWebsiteContractMetadata(serviceMetadata)
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  if (serviceType?.value === 'DATABASE') {
    try {
      serviceMetadata = serializeDatabaseContractMetadata(serviceMetadata)
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  if (serviceType?.value === 'GRAPHIC_DESIGN') {
    try {
      serviceMetadata = serializeGraphicDesignContractMetadata(serviceMetadata)
      const deliverableIds = [...new Set(serviceMetadata.designItems.map(item => item.deliverableId))]

      const historicalDeliverableIds = new Set(
        Array.isArray(currentContract?.service_metadata?.designItems)
          ? currentContract.service_metadata.designItems.map(item => item?.deliverableId).filter(Boolean)
          : []
      )

      const deliverableCount = await prisma.option.count({
        where: {
          id: { in: deliverableIds },
          category: 'GRAPHIC_DESIGN_DELIVERABLE',
          OR: [{ is_active: true }, { id: { in: [...historicalDeliverableIds] } }]
        }
      })

      if (deliverableCount !== deliverableIds.length) {
        return { success: false, error: translations.validation.invalidOption }
      }

      serviceAmount = serviceMetadata.designItems.reduce((total, item) => total + item.quantity * item.unitPrice, 0)
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  if (serviceType?.value === 'HOSTING_DOMAIN') {
    try {
      serviceMetadata = serializeHostingContractMetadata(serviceMetadata)

      const planIds = [...new Set(serviceMetadata.hostingItems.map(item => item.planId))]
      const tlds = [...new Set(serviceMetadata.domainItems.map(item => item.tld))]

      const historicalHostingPlanIds = new Set(
        Array.isArray(currentContract?.service_metadata?.hostingItems)
          ? currentContract.service_metadata.hostingItems.map(item => item?.planId).filter(Boolean)
          : []
      )

      const historicalTlds = new Set(
        Array.isArray(currentContract?.service_metadata?.domainItems)
          ? currentContract.service_metadata.domainItems.map(item => item?.tld).filter(Boolean)
          : []
      )

      const [planCount, tldCount] = await Promise.all([
        planIds.length
          ? prisma.option.count({
              where: {
                id: { in: planIds },
                category: 'HOSTING_PLAN',
                OR: [{ is_active: true }, { id: { in: [...historicalHostingPlanIds] } }]
              }
            })
          : 0,
        tlds.length
          ? prisma.option.count({
              where: {
                value: { in: tlds },
                category: 'DOMAIN_TLD',
                OR: [{ is_active: true }, { value: { in: [...historicalTlds] } }]
              }
            })
          : 0
      ])

      if (planCount !== planIds.length || tldCount !== tlds.length) {
        return { success: false, error: translations.validation.invalidOption }
      }

      serviceAmount = [...serviceMetadata.hostingItems, ...serviceMetadata.domainItems].reduce(
        (total, item) => total + item.quantity * item.unitPrice,
        0
      )
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  if (values.lead_id && !relations.lead) return { success: false, error: translations.validation.invalidOption }

  if (values.account_manager_id && !relations.manager) {
    return { success: false, error: translations.validation.invalidManager }
  }

  if (isOther && (!values.account_manager_id || !relations.manager)) {
    return { success: false, error: translations.validation.invalidManager }
  }

  if (
    isOther &&
    (!values.vendor_name || !values.vendor_contact_name || !values.vendor_contact_email || !values.country_id)
  ) {
    return { success: false, error: translations.validation.required }
  }

  if ((values.country_id && !relations.country) || (values.level_id && !relations.level)) {
    return { success: false, error: translations.validation.invalidOption }
  }

  const startDate = toUtcDateOnly(values.start_date)

  const manualEndDate = serviceMetadata?.endDateMode === 'MANUAL'
  const calculatedEndDate = relations.duration ? calculateContractEndDate(startDate, relations.duration) : null
  const endDate = manualEndDate ? toUtcDateOnly(values.end_date) : calculatedEndDate || toUtcDateOnly(values.end_date)

  const amount = serviceAmount ?? toFiniteNumber(values.total_amount)
  const exchangeRate = toFiniteNumber(values.exchange_rate)

  if (!startDate || !endDate || endDate < startDate) {
    return { success: false, error: translations.validation.durationInvalid }
  }

  if (amount <= 0) return { success: false, error: translations.validation.amountInvalid }
  if (exchangeRate <= 0) return { success: false, error: translations.validation.exchangeRateInvalid }

  const baseCurrency = SYSTEM_BASE_CURRENCY
  const amountBase = convertToBaseCurrency(amount, values.currency, exchangeRate, baseCurrency)

  return {
    success: true,
    data: {
      client_id: isOther ? null : values.client_id,
      vendor_id: isOther ? values.vendor_id || null : null,
      lead_id: values.lead_id || eligibleServiceLead?.id || currentContract?.lead_id || null,
      title: values.title,
      status_id: values.status_id,
      total_amount: new Prisma.Decimal(amount),
      contract_duration: values.contract_duration || null,
      contract_type_id: values.contract_type_id,
      service_type_id: serviceTypeId,
      service_metadata: serviceMetadata,
      template_id: values.template_id,
      legal_clause_ids: values.legal_clause_ids,
      country_id: values.country_id || null,
      level_id: values.level_id || null,
      currency: values.currency,
      exchange_rate: new Prisma.Decimal(exchangeRate),
      amount_base: new Prisma.Decimal(amountBase),
      start_date: startDate,
      end_date: endDate,

      // Customer renewal reminders are a Hosting & Domain cron concern. Generic
      // and vendor contracts do not opt into an automatic renewal workflow.
      auto_renew: false,
      account_manager_id: values.account_manager_id || null,
      renewal_status:
        relations.status.value === 'ACTIVE'
          ? 'ACTIVE'
          : relations.status.value === 'EXPIRED'
            ? 'EXPIRED'
            : relations.status.value === 'TERMINATED'
              ? 'TERMINATED'
              : 'NOT_APPLICABLE'
    },
    relations,
    statusValue: relations.status.value
  }
}

const compileCustomerContent = (prepared, contractNumber) => {
  const manager = prepared.relations.manager
    ? {
        ...prepared.relations.manager,
        full_name: `${prepared.relations.manager.first_name} ${prepared.relations.manager.last_name}`.trim()
      }
    : null

  return compileCustomerContractTemplate({
    template: appendContractClauses(prepared.relations.template.description, prepared.relations.clauses),
    contract: prepared.data,
    client: prepared.relations.client,
    accountManager: manager,
    setup: prepared.relations.setup,
    contractNumber,
    contractType: prepared.relations.contractType,
    durationLabel: formatDateRangeDuration(prepared.data.start_date, prepared.data.end_date)
  })
}

const compileOtherContent = (prepared, contractNumber, values) => {
  const manager = prepared.relations.manager
    ? {
        ...prepared.relations.manager,
        full_name: `${prepared.relations.manager.first_name} ${prepared.relations.manager.last_name}`.trim()
      }
    : null

  return compileCustomerContractTemplate({
    template: appendContractClauses(prepared.relations.template.description, prepared.relations.clauses),
    contract: prepared.data,
    client: {
      company_name: values.vendor_name,
      primary_contact_name: values.vendor_contact_name,
      email: values.vendor_contact_email,
      phone: values.vendor_phone || null,
      address: values.vendor_address || null,
      tax_id: null
    },
    accountManager: manager,
    setup: prepared.relations.setup,
    contractNumber,
    contractType: prepared.relations.contractType,
    durationLabel: formatDateRangeDuration(prepared.data.start_date, prepared.data.end_date)
  })
}

const validateActiveEndDate = (statusValue, endDate) => statusValue !== 'ACTIVE' || endDate > toUtcDateOnly(new Date())

const nextContractDay = endDate => {
  const nextDate = toUtcDateOnly(endDate)

  nextDate.setUTCDate(nextDate.getUTCDate() + 1)

  return nextDate
}

const renewalError = (code, message) => Object.assign(new Error(message), { code })

// Renewals are deliberately restricted to Hosting & Domain contracts.  A new
// term inherits its commercial relationship but remains a draft until reviewed
// and activated; it does not extend or alter the predecessor.
const validateHostingRenewalSource = async ({
  transaction,
  values,
  prepared,
  translations,
  renewalContractId = null
}) => {
  const previousContractId = normalizeId(values.previous_contract_id)

  if (!previousContractId) return null

  const previousContract = await transaction.contract.findFirst({
    where: {
      AND: [
        { id: previousContractId },
        getContractScopeWhere('CUSTOMER'),
        { service_type: { is: { value: 'HOSTING_DOMAIN' } } }
      ]
    },
    select: {
      id: true,
      client_id: true,
      end_date: true,
      status: { select: { value: true } }
    }
  })

  if (
    !previousContract ||
    !['ACTIVE', 'EXPIRED'].includes(previousContract.status.value) ||
    prepared.relations.serviceType?.value !== 'HOSTING_DOMAIN' ||
    previousContract.client_id !== prepared.data.client_id
  ) {
    throw renewalError('INVALID_RENEWAL_SOURCE', translations.validation.renewalSourceInvalid)
  }

  const expectedStartDate = nextContractDay(previousContract.end_date)

  if (prepared.data.start_date.getTime() !== expectedStartDate.getTime()) {
    throw renewalError('INVALID_RENEWAL_START_DATE', translations.validation.renewalStartInvalid)
  }

  const existingRenewal = await transaction.contract.findUnique({
    where: { previous_contract_id: previousContract.id },
    select: { id: true }
  })

  if (existingRenewal && existingRenewal.id !== renewalContractId) {
    throw renewalError('CONTRACT_ALREADY_RENEWED', translations.validation.contractAlreadyRenewed)
  }

  return previousContract
}

const revalidateContracts = () => {
  revalidatePath('/[lang]/contracts', 'page')
  revalidatePath('/[lang]/contracts/others', 'page')
  revalidatePath('/[lang]/contracts/invoices', 'page')
  revalidatePath('/[lang]/crm/clients', 'page')
  revalidatePath('/[lang]/projects', 'page')
}

const upsertContractVendor = (transaction, values) =>
  transaction.contractvendor.upsert({
    where: { email: values.vendor_contact_email.toLowerCase() },
    update: {
      company_name: values.vendor_name,
      contact_name: values.vendor_contact_name,
      phone: values.vendor_phone || null,
      address: values.vendor_address || null,
      is_active: true
    },
    create: {
      company_name: values.vendor_name,
      contact_name: values.vendor_contact_name,
      email: values.vendor_contact_email.toLowerCase(),
      phone: values.vendor_phone || null,
      address: values.vendor_address || null
    },
    select: { id: true }
  })

export const getContracts = async (payload = {}) => {
  const scope = payload.scope === 'ALL' ? 'ALL' : normalizeContractContext(payload.scope) || 'CUSTOMER'

  const context = await getContext(
    payload,
    scope === 'ALL' ? ['contracts:read', 'contracts_other:read'] : [getContractPermission(scope, 'read')]
  )

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const requestedPage = Number.parseInt(payload.page, 10)
  const requestedLimit = Number.parseInt(payload.limit, 10)
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1

  const limit =
    Number.isFinite(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE

  const search = typeof payload.search === 'string' ? payload.search.trim() : ''
  const statusFilter = typeof payload.statusFilter === 'string' ? payload.statusFilter : 'ALL'
  const serviceTypeId = normalizeId(payload.serviceTypeId)
  const contractTypeId = normalizeId(payload.contractTypeId)
  const clientId = normalizeId(payload.clientId)
  const includeSummary = payload.includeSummary === true
  const fromDate = payload.fromDate ? toUtcDateOnly(payload.fromDate) : null
  const toDate = payload.toDate ? toUtcDateOnly(payload.toDate) : null
  const today = toUtcDateOnly(new Date())
  const inThirtyDays = new Date(today)

  inThirtyDays.setUTCDate(inThirtyDays.getUTCDate() + 30)

  if (toDate) toDate.setUTCDate(toDate.getUTCDate() + 1)

  const statusWhere = getTabWhere(statusFilter)

  const scopeWhere =
    scope === 'ALL'
      ? {
          OR: [
            ...(hasAnyPermission(context.session, ['contracts:read']) ? [getContractScopeWhere('CUSTOMER')] : []),
            ...(hasAnyPermission(context.session, ['contracts_other:read']) ? [getContractScopeWhere('OTHERS')] : [])
          ]
        }
      : getContractScopeWhere(scope)

  const where = {
    AND: [
      statusWhere,
      scopeWhere,
      serviceTypeId && { service_type_id: serviceTypeId },
      contractTypeId && { contract_type_id: contractTypeId },
      clientId && { client_id: clientId },
      fromDate || toDate
        ? { end_date: { ...(fromDate ? { gte: fromDate } : {}), ...(toDate ? { lt: toDate } : {}) } }
        : null,
      search
        ? {
            OR: [
              { contract_number: { contains: search } },
              { title: { contains: search } },
              { client: { is: { company_name: { contains: search } } } },
              { vendor: { is: { company_name: { contains: search } } } },
              { vendor: { is: { contact_name: { contains: search } } } },
              { vendor: { is: { email: { contains: search } } } }
            ]
          }
        : null
    ].filter(Boolean)
  }

  // KPIs must describe the exact result set the user is looking at, including
  // text, party, status, and date filters.  Keeping this as the same `where`
  // clause also prevents service tabs from leaking values from another service.
  const summaryScopeWhere = where

  const activeWhere = {
    AND: [summaryScopeWhere, { status: { is: { value: 'ACTIVE' } }, end_date: { gte: today } }]
  }

  const expiringWhere = { ...activeWhere, end_date: { gte: today, lte: inThirtyDays } }
  const draftWhere = { AND: [summaryScopeWhere, { status: { is: { value: { in: DRAFT_VALUES } } } }] }

  try {
    const statuses = await getContractStatusOptions(context.translations.statusLabels)

    const [totalCount, contracts] = await prisma.$transaction([
      prisma.contract.count({ where }),
      prisma.contract.findMany({
        where,
        select: contractSelect,
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      })
    ])

    const durationMap = await getDurationMap(contracts)
    let summary

    if (includeSummary) {
      const [active, expiring, monthly, drafts, scopeTotalCount, totalValue, customerCount, vendorCount, summaryRows] =
        await prisma.$transaction([
          prisma.contract.aggregate({ where: activeWhere, _count: { _all: true }, _sum: { amount_base: true } }),
          prisma.contract.aggregate({ where: expiringWhere, _count: { _all: true }, _sum: { amount_base: true } }),
          prisma.contract.aggregate({ where: activeWhere, _sum: { amount_base: true } }),
          prisma.contract.count({ where: draftWhere }),
          prisma.contract.count({ where: summaryScopeWhere }),
          prisma.contract.aggregate({ where: summaryScopeWhere, _sum: { amount_base: true } }),
          prisma.contract.count({ where: { AND: [summaryScopeWhere, { client_id: { not: null } }] } }),
          prisma.contract.count({ where: { AND: [summaryScopeWhere, { vendor_id: { not: null } }] } }),
          prisma.contract.findMany({
            where: summaryScopeWhere,
            select: { amount_base: true, exchange_rate: true, end_date: true, status: { select: { value: true } } }
          })
        ])

      const activeSummaryRows = summaryRows.filter(
        row => row.status?.value === 'ACTIVE' && row.end_date >= today
      )

      const expiringSummaryRows = activeSummaryRows.filter(row => row.end_date <= inThirtyDays)

      summary = {
        activeCount: active._count._all,
        activeValue: toFiniteNumber(active._sum.amount_base),
        activeValueUsd: sumBaseAtLockedRatesToUsd(activeSummaryRows),
        expiringCount: expiring._count._all,
        expiringValue: toFiniteNumber(expiring._sum.amount_base),
        expiringValueUsd: sumBaseAtLockedRatesToUsd(expiringSummaryRows),
        monthlyActiveRevenue: toFiniteNumber(monthly._sum.amount_base),
        monthlyActiveRevenueUsd: sumBaseAtLockedRatesToUsd(activeSummaryRows),
        draftCount: drafts,
        totalCount: scopeTotalCount,
        totalValue: toFiniteNumber(totalValue._sum.amount_base),
        totalValueUsd: sumBaseAtLockedRatesToUsd(summaryRows),
        customerCount,
        vendorCount
      }
    }

    return {
      success: true,
      data: {
        contracts: contracts.map(contract => {
          const normalized = localizeContractStatus(
            normalizeContract(contract, durationMap),
            context.translations.statusLabels
          )

          return { ...normalized, can_delete: canHardDeleteContract(contract) }
        }),
        totalCount,
        page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
        baseCurrency: SYSTEM_BASE_CURRENCY,
        statuses,
        ...(summary && { summary })
      }
    }
  } catch {
    return { success: false, code: 'CONTRACTS_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getExpiringContracts = async (payload = {}) => {
  const context = await getContext(payload, ['contracts:read'])

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const requestedPage = Number.parseInt(payload.page, 10)
  const requestedLimit = Number.parseInt(payload.limit, 10)
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1

  const limit =
    Number.isFinite(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE

  const search = typeof payload.search === 'string' ? payload.search.trim() : ''
  const serviceTypeId = normalizeId(payload.serviceTypeId)
  const includeSummary = payload.includeSummary === true
  const statusFilter = typeof payload.statusFilter === 'string' ? payload.statusFilter : 'ALL'
  const today = toUtcDateOnly(new Date())
  const threshold = new Date(today)

  threshold.setUTCDate(threshold.getUTCDate() + 31)

  const baseWhere = {
    AND: [
      getContractScopeWhere('CUSTOMER'),
      { end_date: { lte: threshold } },

      // The renewal queue is for live agreements approaching their end date
      // and agreements that have genuinely expired.  Closed, cancelled, and
      // draft records must never affect renewal work or its KPIs.
      { status: { is: { value: { in: ['ACTIVE', 'EXPIRED'] } } } }
    ]
  }

  const statusWhere =
    statusFilter === 'ACTIVE'
      ? { status: { is: { value: 'ACTIVE' } }, end_date: { gte: today } }
      : statusFilter === 'EXPIRING'
        ? { end_date: { gte: today, lte: threshold }, status: { is: { value: 'ACTIVE' } } }
        : statusFilter === 'EXPIRED'
          ? {
              OR: [
                { status: { is: { value: 'EXPIRED' } } },
                { status: { is: { value: 'ACTIVE' } }, end_date: { lt: today } }
              ]
            }
          : {}

  const where = {
    AND: [
      baseWhere,
      statusWhere,
      serviceTypeId && { service_type_id: serviceTypeId },
      search
        ? {
            OR: [
              { contract_number: { contains: search } },
              { title: { contains: search } },
              { client: { is: { company_name: { contains: search } } } },
              { client: { is: { primary_contact_name: { contains: search } } } }
            ]
          }
        : null
    ].filter(Boolean)
  }

  const overdueWhere = { AND: [where, { end_date: { lt: today } }] }

  const expiringWhere = {
    AND: [where, { status: { is: { value: 'ACTIVE' } }, end_date: { gte: today, lte: threshold } }]
  }

  try {
    const statuses = await getContractStatusOptions(context.translations.statusLabels)

    const [totalCount, contracts, serviceTypes] = await prisma.$transaction([
      prisma.contract.count({ where }),
      prisma.contract.findMany({
        where,
        select: contractSelect,
        orderBy: [{ end_date: 'asc' }, { created_at: 'asc' }],
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.option.findMany({
        where: agencyServicesEnabled ? { category: 'CONTRACT_SERVICE_TYPE', is_active: true } : { id: { in: [] } },
        select: { id: true, label: true, value: true },
        orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
      })
    ])

    const durationMap = await getDurationMap(contracts)
    let summary

    if (includeSummary) {
      const [allCount, expiringCount, overdueCount, risk, riskRows] = await prisma.$transaction([
        prisma.contract.count({ where }),
        prisma.contract.count({ where: expiringWhere }),
        prisma.contract.count({ where: overdueWhere }),
        prisma.contract.aggregate({ where, _sum: { amount_base: true } }),
        prisma.contract.findMany({ where, select: { amount_base: true, exchange_rate: true } })
      ])

      summary = {
        totalExpiring: allCount,
        expiringCount,
        overdueCount,
        expiringValue: toFiniteNumber(risk._sum.amount_base),
        expiringValueUsd: sumBaseAtLockedRatesToUsd(riskRows)
      }
    }

    return {
      success: true,
      data: {
        contracts: contracts.map(contract =>
          localizeContractStatus(normalizeContract(contract, durationMap), context.translations.statusLabels)
        ),
        totalCount,
        page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
        baseCurrency: SYSTEM_BASE_CURRENCY,
        statuses,
        serviceTypes,
        ...(summary && { summary })
      }
    }
  } catch {
    return { success: false, code: 'EXPIRING_CONTRACTS_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getContractFormOptions = async (payload = {}) => {
  const context = await getContext(payload, FORM_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const serviceTypeValue = agencyServicesEnabled ? normalizeId(payload.serviceTypeValue) : ''

    const [clients, vendors, leads, staff, options, contractTypes, serviceTypes, templates, clauses, statuses, setup] =
      await Promise.all([
        prisma.crmclient.findMany({
          where: {
            status: 'ACTIVE',
            NOT: { email: { endsWith: '.invalid' } },
            ...(agencyServicesEnabled &&
              serviceTypeValue && {
                service_leads: { some: { service_type: { is: { value: serviceTypeValue } } } }
              })
          },
          select: {
            id: true,
            company_name: true,
            primary_contact_name: true,
            email: true,
            phone: true,
            address: true
          },
          orderBy: { company_name: 'asc' },
          take: 500
        }),
        prisma.contractvendor.findMany({
          where: { is_active: true },
          select: { id: true, company_name: true, contact_name: true, email: true, phone: true, address: true },
          orderBy: { company_name: 'asc' },
          take: 500
        }),
        prisma.crmlead.findMany({
          where: !agencyServicesEnabled ? { service_type_id: null } : undefined,
          select: { id: true, title: true, company_name: true, contact_name: true, email: true },
          orderBy: { created_at: 'desc' },
          take: 500
        }),
        prisma.hrmstaff.findMany({
          where: { status: 'ACTIVE' },
          select: { id: true, first_name: true, last_name: true, position: true, email: true },
          orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }]
        }),
        prisma.option.findMany({
          where: {
            category: {
              in: [
                'CONTRACT_TYPE',
                'CONTRACT_DURATION',
                'CONTRACT_COUNTRY',
                'COUNTRY',
                'CONTRACT_LANGUAGE',
                'CONTRACT_LEVEL',
                ...(agencyServicesEnabled ? ['HOSTING_PLAN', 'DOMAIN_TLD', 'GRAPHIC_DESIGN_DELIVERABLE'] : [])
              ]
            },
            is_active: true
          },
          select: {
            id: true,
            category: true,
            label: true,
            value: true,
            description: true,
            duration_amount: true,
            duration_unit: true,
            is_default: true,
            color_code: true
          },
          orderBy: [{ category: 'asc' }, { sort_order: 'asc' }, { label: 'asc' }]
        }),
        getContractTypeOptions(),
        agencyServicesEnabled
          ? prisma.option.findMany({
              where: { category: 'CONTRACT_SERVICE_TYPE', is_active: true },
              select: { id: true, category: true, label: true, value: true, is_active: true, sort_order: true },
              orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
            })
          : Promise.resolve([]),
        prisma.option.findMany({
          where: { category: 'CONTRACT_POLICY', is_active: true },
          select: { id: true, label: true, value: true, description: true },
          orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
        }),
        prisma.option.findMany({
          where: { category: 'CONTRACT_CLAUSE', is_active: true },
          select: { id: true, label: true, value: true, description: true, is_default: true, sort_order: true },
          orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
        }),
        getContractStatusOptions(context.translations.statusLabels),
        getCompanySetupRecord()
      ])

    return {
      success: true,
      data: {
        clients,
        vendors,
        leads,
        staff: staff.map(person => ({ ...person, full_name: `${person.first_name} ${person.last_name}`.trim() })),
        options: Object.fromEntries(
          [
            'CONTRACT_TYPE',
            'CONTRACT_DURATION',
            'CONTRACT_COUNTRY',
            'COUNTRY',
            'CONTRACT_LANGUAGE',
            'CONTRACT_LEVEL',
            ...(agencyServicesEnabled ? ['HOSTING_PLAN', 'DOMAIN_TLD', 'GRAPHIC_DESIGN_DELIVERABLE'] : [])
          ]
            .map(category => [category, options.filter(option => option.category === category)])
            .concat([
              ['CONTRACT_STATUS', statuses],
              ['CONTRACT_TYPES', contractTypes],
              ...Object.entries(CONTRACT_TYPE_DOMAINS).map(([domain, category]) => [
                `CONTRACT_TYPE_${domain}`,
                contractTypes.filter(option => option.category === category)
              ])
            ])
        ),
        templates,
        clauses,
        serviceTypes,
        baseCurrency: SYSTEM_BASE_CURRENCY,
        exchangeRate: setup.usd_afn_exchange_rate || '65.0000'
      }
    }
  } catch {
    return { success: false, code: 'OPTIONS_LOAD_FAILED', error: context.translations.messages.optionsLoadFailed }
  }
}

export const getContractDetail = async (id, payload = {}) => {
  const contractContext = normalizeContractContext(payload.scope) || 'CUSTOMER'
  const action = payload.intent === 'print' ? 'print' : 'read'
  const context = await getContext(payload, [getContractPermission(contractContext, action)])

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const contractId = normalizeId(id)

  if (!contractId) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

  try {
    const contract = await prisma.contract.findFirst({
      where: { AND: [{ id: contractId }, getContractScopeWhere(contractContext)] },
      select: {
        ...contractSelect,
        notifications: {
          select: { id: true, reminder_type: true, sent_at: true, recipient_email: true, status: true },
          orderBy: { sent_at: 'desc' }
        }
      }
    })

    if (!contract) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    const durationMap = await getDurationMap([contract])

    const normalized = localizeContractStatus(
      normalizeContract(contract, durationMap),
      context.translations.statusLabels
    )

    return {
      success: true,
      data: {
        ...normalized,
        can_delete: canHardDeleteContract(contract),
        notifications: contract.notifications.map(notification => ({
          ...notification,
          sent_at: notification.sent_at.toISOString()
        }))
      }
    }
  } catch {
    return { success: false, code: 'DETAIL_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const createContract = async (payload = {}, moduleContext = 'CUSTOMER') => {
  const contractContext = normalizeContractContext(moduleContext)
  const context = await getContext(payload, [getContractPermission(contractContext, 'create')])

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  if (!contractContext) {
    return { success: false, code: 'INVALID_CONTRACT_CONTEXT', error: context.translations.validation.invalidOption }
  }

  if (
    !agencyServicesEnabled &&
    contractContext === 'CUSTOMER' &&
    (normalizeId(payload.service_type_id) || payload.service_metadata != null)
  ) {
    return { success: false, code: 'AGENCY_SERVICE_DISABLED', error: context.translations.validation.invalidOption }
  }

  const validation = safeParse(
    createContractSchema(context.translations.validation),
    validationPayload(payload, contractContext)
  )

  if (!validation.success) {
    return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message }
  }

  const prepared = await prepareContractData(validation.output, context.translations)

  if (!prepared.success) return { success: false, code: 'VALIDATION_ERROR', error: prepared.error }

  if (hasControlledLifecycle(contractContext) && prepared.statusValue !== 'DRAFT') {
    return {
      success: false,
      code: 'INVALID_STATUS_TRANSITION',
      error: context.translations.validation.newContractMustBeDraft
    }
  }

  if (!validateActiveEndDate(prepared.statusValue, prepared.data.end_date)) {
    return {
      success: false,
      code: 'ACTIVE_END_DATE_REQUIRED',
      error: context.translations.validation.activeEndDateRequired
    }
  }

  try {
    const contract = await withSequentialNumberRetry(() =>
      prisma.$transaction(
        async transaction => {
          const previousContract = await validateHostingRenewalSource({
            transaction,
            values: validation.output,
            prepared,
            translations: context.translations
          })

          const servicePrefix = SERVICE_NUMBER_PREFIXES[prepared.relations.serviceType?.value]

          const contractNumber = await nextSequentialNumber(transaction, 'contract', {
            prefix: servicePrefix
              ? `${servicePrefix}-${String(new Date().getUTCFullYear()).slice(-2)}-`
              : `CON-${new Date().getUTCFullYear()}-`,
            digits: servicePrefix ? 3 : 4
          })

          const vendor =
            validation.output.target_category === 'OTHERS'
              ? await upsertContractVendor(transaction, validation.output)
              : null

          const contractData = {
            ...prepared.data,
            previous_contract_id: previousContract?.id || null,
            vendor_id: vendor?.id || null,
            content_html:
              validation.output.target_category === 'OTHERS'
                ? compileOtherContent(prepared, contractNumber, validation.output)
                : compileCustomerContent(prepared, contractNumber)
          }

          const created = await transaction.contract.create({
            data: { ...contractData, contract_number: contractNumber, created_by_user_id: context.session.user.id }
          })

          await transaction.auditlog.create({
            data: {
              user_id: context.session.user.id,
              action: 'CONTRACT_CREATED',
              module: 'CONTRACTS',
              details: {
                contractId: created.id,
                contractNumber,
                clientId: created.client_id,
                vendorId: created.vendor_id,
                internalOwnerId: created.account_manager_id,
                ...(previousContract && {
                  previousContractId: previousContract.id,
                  renewal: true
                })
              }
            }
          })

          return created
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      )
    )

    revalidateContracts()

    return { success: true, data: { id: contract.id }, message: context.translations.messages.created }
  } catch (error) {
    if (['INVALID_RENEWAL_SOURCE', 'INVALID_RENEWAL_START_DATE', 'CONTRACT_ALREADY_RENEWED'].includes(error?.code)) {
      return { success: false, code: error.code, error: error.message }
    }

    if (error?.code === 'P2002')
      return { success: false, code: 'DUPLICATE', error: context.translations.messages.duplicate }

    return { success: false, code: 'CREATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateContract = async (id, payload = {}, moduleContext = 'CUSTOMER') => {
  const contractContext = normalizeContractContext(moduleContext)
  const context = await getContext(payload, [getContractPermission(contractContext, 'update')])

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const contractId = normalizeId(id)

  if (
    !agencyServicesEnabled &&
    contractContext === 'CUSTOMER' &&
    (normalizeId(payload.service_type_id) || payload.service_metadata != null)
  ) {
    return { success: false, code: 'AGENCY_SERVICE_DISABLED', error: context.translations.validation.invalidOption }
  }

  const validation = contractContext
    ? safeParse(createContractSchema(context.translations.validation), validationPayload(payload, contractContext))
    : null

  if (!contractId || !validation?.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation?.issues?.[0]?.message || context.translations.validation.invalidOption
    }
  }

  try {
    const current = await prisma.contract.findFirst({
      where: { AND: [{ id: contractId }, getContractScopeWhere(contractContext)] },
      select: contractSelect
    })

    if (!current) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    const prepared = await prepareContractData(validation.output, context.translations, current)

    if (!prepared.success) return { success: false, code: 'VALIDATION_ERROR', error: prepared.error }

    if (current.previous_contract_id) {
      try {
        await validateHostingRenewalSource({
          transaction: prisma,
          values: { ...validation.output, previous_contract_id: current.previous_contract_id },
          prepared,
          translations: context.translations,
          renewalContractId: current.id
        })
      } catch (error) {
        return { success: false, code: error.code || 'INVALID_RENEWAL_SOURCE', error: error.message }
      }
    }

    if (
      current.renewed_contract &&
      (prepared.data.start_date.getTime() !== current.start_date.getTime() ||
        prepared.data.end_date.getTime() !== current.end_date.getTime() ||
        prepared.data.client_id !== current.client_id ||
        prepared.data.service_type_id !== current.service_type_id)
    ) {
      return {
        success: false,
        code: 'RENEWAL_HISTORY_LOCKED',
        error: context.translations.validation.renewalHistoryLocked
      }
    }

    if (hasControlledLifecycle(contractContext) && prepared.statusValue !== current.status.value) {
      return {
        success: false,
        code: 'STATUS_CHANGE_REQUIRES_ACTION',
        error: context.translations.validation.statusChangeRequiresAction
      }
    }

    if (
      !prepared.data.total_amount.equals(current.total_amount) ||
      prepared.data.currency !== current.currency ||
      !prepared.data.exchange_rate.equals(current.exchange_rate) ||
      !prepared.data.amount_base.equals(current.amount_base)
    )
      return { success: false, code: 'CONTRACT_FINANCIALS_LOCKED', error: context.translations.messages.locked }

    if (!validateActiveEndDate(prepared.statusValue, prepared.data.end_date)) {
      return {
        success: false,
        code: 'ACTIVE_END_DATE_REQUIRED',
        error: context.translations.validation.activeEndDateRequired
      }
    }

    const isTermination = current.status.value !== 'TERMINATED' && prepared.statusValue === 'TERMINATED'
    const isActivation = current.status.value !== 'ACTIVE' && prepared.statusValue === 'ACTIVE'
    const terminationReason = validation.output.termination_reason.trim()
    const terminationEffectiveDate = isTermination ? toUtcDateOnly(payload.effective_date) : null

    if (isTermination && !terminationReason) {
      return {
        success: false,
        code: 'TERMINATION_REASON_REQUIRED',
        error: context.translations.validation.terminationReasonRequired
      }
    }

    if (
      isTermination &&
      (!terminationEffectiveDate ||
        terminationEffectiveDate < current.start_date ||
        terminationEffectiveDate > toUtcDateOnly(new Date()))
    ) {
      return {
        success: false,
        code: 'TERMINATION_EFFECTIVE_DATE_INVALID',
        error: context.translations.validation.terminationEffectiveDateInvalid
      }
    }

    const contractData = {
      ...prepared.data,
      renewal_status:
        prepared.statusValue === 'TERMINATED'
          ? 'TERMINATED'
          : prepared.statusValue === 'EXPIRED'
            ? 'EXPIRED'
            : prepared.statusValue === 'ACTIVE'
              ? 'ACTIVE'
              : 'NOT_APPLICABLE',
      content_html:
        validation.output.target_category === 'OTHERS'
          ? compileOtherContent(prepared, current.contract_number, validation.output)
          : compileCustomerContent(prepared, current.contract_number)
    }

    await prisma.$transaction(async transaction => {
      const vendor =
        validation.output.target_category === 'OTHERS'
          ? await upsertContractVendor(transaction, validation.output)
          : null

      await transaction.contract.update({
        where: { id: contractId },
        data: { ...contractData, vendor_id: vendor?.id || null }
      })
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: isTermination ? 'CONTRACT_TERMINATED' : 'CONTRACT_UPDATED',
          module: 'CONTRACTS',
          details: {
            contractId,
            contractNumber: current.contract_number,
            fromStatus: current.status.value,
            toStatus: prepared.statusValue,
            vendorId: vendor?.id || null,
            internalOwnerId: prepared.data.account_manager_id,
            ...(isTermination
              ? {
                  reason: terminationReason,
                  effectiveDate: terminationEffectiveDate.toISOString(),
                  billingFrozen: true,
                  terminatedAt: new Date().toISOString()
                }
              : {}),
            ...(isActivation ? { countdownStartedAt: new Date().toISOString() } : {})
          }
        }
      })
    })

    revalidateContracts()

    return { success: true, message: context.translations.messages.updated }
  } catch {
    return { success: false, code: 'UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateContractStatus = async (id, statusId, payload = {}) => {
  const contractContext = normalizeContractContext(payload.scope) || 'CUSTOMER'
  const context = await getContext(payload, [getContractPermission(contractContext, 'change_status')])

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const contractId = normalizeId(id)
  const normalizedStatusId = normalizeId(statusId)

  if (!contractId || !normalizedStatusId) {
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.invalidOption }
  }

  try {
    const [contract, status, cancelledProjectStatus, activeLinkedProjects] = await Promise.all([
      prisma.contract.findFirst({
        where: { AND: [{ id: contractId }, getContractScopeWhere(contractContext)] },
        select: {
          id: true,
          contract_number: true,
          previous_contract_id: true,
          start_date: true,
          end_date: true,
          status_id: true,
          status: { select: { value: true } },
          previous_contract: {
            select: {
              id: true,
              end_date: true,
              status: { select: { value: true } }
            }
          }
        }
      }),
      prisma.option.findFirst({
        where: {
          id: normalizedStatusId,
          category: 'CONTRACT_STATUS',
          value: { in: CONTRACT_STATUS_VALUES },
          is_active: true
        },
        select: { id: true, value: true }
      }),
      prisma.option.findFirst({
        where: { category: 'PROJECT_STATUS', value: 'CANCELLED', is_active: true },
        select: { id: true }
      }),
      prisma.project.findMany({
        where: {
          contract_id: contractId,
          status: { is: { value: { in: ACTIVE_PROJECT_STATUS_VALUES } } }
        },
        select: { id: true, project_code: true }
      })
    ])

    if (!contract) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    if (!status)
      return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.invalidOption }

    if (contract.status_id === status.id) {
      return { success: true, message: context.translations.messages.statusUpdated }
    }

    if (
      hasControlledLifecycle(contractContext) &&
      !canTransitionCustomerContractStatus(contract.status.value, status.value)
    ) {
      return {
        success: false,
        code: 'INVALID_STATUS_TRANSITION',
        error: context.translations.validation.invalidStatusTransition
      }
    }

    if (
      hasControlledLifecycle(contractContext) &&
      status.value === 'EXPIRED' &&
      contract.end_date >= toUtcDateOnly(new Date())
    ) {
      return {
        success: false,
        code: 'CONTRACT_NOT_YET_EXPIRED',
        error: context.translations.validation.contractNotYetExpired
      }
    }

    if (!validateActiveEndDate(status.value, contract.end_date)) {
      return {
        success: false,
        code: 'ACTIVE_END_DATE_REQUIRED',
        error: context.translations.validation.activeEndDateRequired
      }
    }

    const isRenewalActivation =
      status.value === 'ACTIVE' && contract.status.value !== 'ACTIVE' && Boolean(contract.previous_contract_id)

    if (
      isRenewalActivation &&
      (!contract.previous_contract ||
        !['ACTIVE', 'EXPIRED'].includes(contract.previous_contract.status.value) ||
        contract.previous_contract.end_date >= toUtcDateOnly(new Date()) ||
        contract.start_date > toUtcDateOnly(new Date()))
    ) {
      return {
        success: false,
        code: 'RENEWAL_NOT_READY',
        error: context.translations.validation.renewalNotStarted
      }
    }

    const isTermination = contract.status.value !== 'TERMINATED' && status.value === 'TERMINATED'
    const terminationReason = typeof payload.reason === 'string' ? payload.reason.trim() : ''
    const terminationEffectiveDate = isTermination ? toUtcDateOnly(payload.effective_date) : null

    if (isTermination && !terminationReason) {
      return {
        success: false,
        code: 'TERMINATION_REASON_REQUIRED',
        error: context.translations.validation.terminationReasonRequired
      }
    }

    if (
      isTermination &&
      (!terminationEffectiveDate ||
        terminationEffectiveDate < contract.start_date ||
        terminationEffectiveDate > toUtcDateOnly(new Date()))
    ) {
      return {
        success: false,
        code: 'TERMINATION_EFFECTIVE_DATE_INVALID',
        error: context.translations.validation.terminationEffectiveDateInvalid
      }
    }

    if (isTermination && activeLinkedProjects.length > 0 && !cancelledProjectStatus) {
      return {
        success: false,
        code: 'PROJECT_CANCELLATION_STATUS_UNAVAILABLE',
        error: context.translations.validation.projectCancellationStatusUnavailable
      }
    }

    const isActivation = contract.status.value !== 'ACTIVE' && status.value === 'ACTIVE'
    let terminatedProjectCount = 0
    let expiredPredecessor = false

    await prisma.$transaction(async transaction => {
      if (isRenewalActivation && contract.previous_contract?.status.value === 'ACTIVE') {
        const expiredStatus = await transaction.option.findFirst({
          where: { category: 'CONTRACT_STATUS', value: 'EXPIRED', is_active: true },
          select: { id: true }
        })

        if (!expiredStatus)
          throw renewalError('INVALID_RENEWAL_SOURCE', context.translations.validation.renewalSourceInvalid)

        const result = await transaction.contract.updateMany({
          where: {
            id: contract.previous_contract.id,
            status: { is: { value: 'ACTIVE' } },
            end_date: { lt: toUtcDateOnly(new Date()) }
          },
          data: { status_id: expiredStatus.id, renewal_status: 'EXPIRED' }
        })

        expiredPredecessor = result.count > 0
      }

      if (isTermination && activeLinkedProjects.length > 0) {
        const result = await transaction.project.updateMany({
          where: {
            id: { in: activeLinkedProjects.map(project => project.id) },
            status: { is: { value: { in: ACTIVE_PROJECT_STATUS_VALUES } } }
          },
          data: { status_id: cancelledProjectStatus.id }
        })

        terminatedProjectCount = result.count

        if (terminatedProjectCount > 0) {
          await transaction.auditlog.create({
            data: {
              user_id: context.session.user.id,
              action: 'CONTRACT_TERMINATION_PROJECTS_CANCELLED',
              module: 'CONTRACTS',
              details: {
                contractId,
                contractNumber: contract.contract_number,
                projectIds: activeLinkedProjects.map(project => project.id),
                projectCodes: activeLinkedProjects.map(project => project.project_code),
                reason: terminationReason,
                effectiveDate: terminationEffectiveDate.toISOString()
              }
            }
          })
        }
      }

      await transaction.contract.update({
        where: { id: contractId },
        data: {
          status_id: status.id,
          renewal_status:
            status.value === 'EXPIRED'
              ? 'EXPIRED'
              : status.value === 'TERMINATED'
                ? 'TERMINATED'
                : status.value === 'ACTIVE'
                  ? 'ACTIVE'
                  : 'NOT_APPLICABLE'
        }
      })

      if (expiredPredecessor) {
        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'CONTRACT_EXPIRED_FOR_RENEWAL',
            module: 'CONTRACTS',
            details: {
              contractId: contract.previous_contract.id,
              renewedContractId: contract.id,
              source: 'RENEWAL_ACTIVATION'
            }
          }
        })
      }

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: isTermination ? 'CONTRACT_TERMINATED' : 'CONTRACT_STATUS_UPDATED',
          module: 'CONTRACTS',
          details: {
            contractId,
            contractNumber: contract.contract_number,
            fromStatus: contract.status.value,
            toStatus: status.value,
            ...(isTermination
              ? {
                  reason: terminationReason,
                  effectiveDate: terminationEffectiveDate.toISOString(),
                  billingFrozen: true,
                  futureInvoiceGenerationLocked: true,
                  terminatedProjectCount,
                  terminatedAt: new Date().toISOString()
                }
              : {}),
            ...(isActivation ? { countdownStartedAt: new Date().toISOString() } : {})
          }
        }
      })
    })

    revalidateContracts()

    return {
      success: true,
      data: { terminatedProjectCount },
      message: context.translations.messages.statusUpdated
    }
  } catch (error) {
    if (error?.code === 'INVALID_RENEWAL_SOURCE') {
      return { success: false, code: error.code, error: error.message }
    }

    return { success: false, code: 'STATUS_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteContract = async (id, payload = {}) => {
  const contractContext = normalizeContractContext(payload.scope) || 'CUSTOMER'
  const context = await getContext(payload, [getContractPermission(contractContext, 'delete')])

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const contractId = normalizeId(id)

  if (!contractId) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

  try {
    const contract = await prisma.contract.findFirst({
      where: { AND: [{ id: contractId }, getContractScopeWhere(contractContext)] },
      select: {
        id: true,
        contract_number: true,
        signed_date: true,
        document_url: true,
        status: { select: { value: true } },
        _count: { select: { projects: true, invoices: true, incomes: true, notifications: true } }
      }
    })

    if (!contract) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    if (!canHardDeleteContract(contract)) {
      return { success: false, code: 'DELETE_NOT_ALLOWED', error: context.translations.messages.deleteNotAllowed }
    }

    await prisma.$transaction(async transaction => {
      await transaction.contract.delete({ where: { id: contractId } })
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'CONTRACT_DELETED',
          module: 'CONTRACTS',
          details: { contractId, contractNumber: contract.contract_number }
        }
      })
    })

    revalidateContracts()

    return { success: true, message: context.translations.messages.deleted }
  } catch (error) {
    if (error?.code === 'P2003') return { success: false, code: 'IN_USE', error: context.translations.messages.inUse }

    return { success: false, code: 'DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const runContractExpirationAudit = async (payload = {}) => {
  const context = await getContext(payload, ['contracts:audit'])

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const data = await runContractExpirationAuditCore({ locale: context.locale, initiatedBy: context.session.user.id })

    revalidateContracts()

    return { success: true, data, message: context.translations.messages.auditComplete }
  } catch {
    return { success: false, code: 'AUDIT_FAILED', error: context.translations.messages.auditFailed }
  }
}
