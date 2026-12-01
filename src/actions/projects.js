'use server'

import { revalidatePath } from 'next/cache'

import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { getProjectsDictionary } from '@/data/dictionaries/projects'
import { STATUS_GROUPS, SYSTEM_STATUS_VALUES } from '@/data/systemStatuses'
import { authorizeAction } from '@/libs/actionAuthorization'
import { hasAgencyServices } from '@/libs/appMode'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { isOverdue } from '@/libs/financialStatuses'
import { activeStaffWorkWhere } from '@/libs/hrmWorkEligibility'
import { WORK_ATTENDANCE_STATUSES } from '@/libs/hrmTimesheets'
import { canReopenProject, canTransitionProjectStatus, PROJECT_TERMINAL_STATUSES } from '@/libs/projectLifecycle'
import {
  COMMISSION_TRIGGERS,
  cancelUnpaidProjectCommissions,
  createEligibleCommissionDrafts
} from '@/libs/projectCommissions'
import { prisma } from '@/libs/prisma'
import { nextSequentialNumber, withSequentialNumberRetry } from '@/libs/sequentialNumbers'
import { createProjectSchema } from '@/schemas/projects'
import { toUtcDateOnly } from '@/utils/contractDuration'
import {
  SYSTEM_BASE_CURRENCY,
  convertToBaseCurrency,
  normalizeToAfn,
  roundMoney,
  sumBaseAtLockedRatesToUsd,
  toFiniteNumber
} from '@/utils/formatCurrency'
import { sanitizeRichText } from '@/utils/richText'
import { hasPermission } from '@/utils/rbac'

const READ_PERMISSIONS = ['projects:read', 'projects:read_assigned', 'projects:read_managed']
const FORM_PERMISSIONS = ['projects:read', 'projects:create', 'projects:update']
const CREATE_PERMISSIONS = ['projects:create']
const UPDATE_PERMISSIONS = ['projects:update']
const STATUS_PERMISSIONS = ['projects:change_status']
const MEMBER_PERMISSIONS = ['projects_members:manage']
const CONTRACT_PERMISSIONS = ['projects_contracts:manage']
const DELETE_PERMISSIONS = ['projects:delete']
const PROJECT_STATUS_VALUES = SYSTEM_STATUS_VALUES.PROJECT_STATUS
const ACTIVE_VALUES = STATUS_GROUPS.ACTIVE_PROJECT
const CLOSED_VALUES = STATUS_GROUPS.CLOSED_PROJECT
const DEFAULT_PAGE_SIZE = 10
const MAX_PAGE_SIZE = 100
const MAX_STATUS_REASON_LENGTH = 1000

const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)
const normalizeId = value => (typeof value === 'string' ? value.trim() : '')
const uniqueIds = values => [...new Set((Array.isArray(values) ? values : []).map(normalizeId).filter(Boolean))]
const iso = value => value?.toISOString() ?? null
const numberString = (value, precision = 2) => (value == null ? null : value.toFixed(precision))
const equalDecimals = (left, right) => (left == null || right == null ? left === right : left.equals(right))

const getProjectReadScope = session => {
  if (hasPermission(session, 'projects:read')) return null

  const userId = session?.user?.id
  const scopes = []

  if (userId && hasPermission(session, 'projects:read_managed')) {
    scopes.push({ project_manager: { is: { user_id: userId } } })
  }

  if (userId && hasPermission(session, 'projects:read_assigned')) {
    scopes.push({
      OR: [
        { members: { some: { staff: { is: { user_id: userId } } } } },
        { teams: { some: { team: { is: { leader: { is: { user_id: userId } } } } } } }
      ]
    })
  }

  return scopes.length > 0 ? { OR: scopes } : { id: '__forbidden__' }
}

const statusReason = value => (typeof value === 'string' ? value.replace(/<[^>]*>/g, '').trim() : '')

const validateProjectContract = ({ contract, clientId, startDate, endDate, translations }) => {
  if (!contract || contract.client_id !== clientId) return translations.validation.invalidRelation
  if (contract.status?.value !== 'ACTIVE') return translations.validation.activeContractRequired

  if (startDate < contract.start_date || endDate > contract.end_date) {
    return translations.validation.contractDateRange
  }

  return null
}

const calculateProjectFinanceSummary = (incomes, expenses) => {
  const cashReceived = roundMoney(
    incomes.reduce((sum, income) => sum + normalizeToAfn(income.paid_amount, income.currency, income.exchange_rate), 0)
  )

  const pendingCollection = roundMoney(
    incomes.reduce(
      (sum, income) =>
        sum +
        normalizeToAfn(
          Math.max(0, toFiniteNumber(income.total_amount) - toFiniteNumber(income.paid_amount)),
          income.currency,
          income.exchange_rate
        ),
      0
    )
  )

  const cashExpenses = roundMoney(
    expenses
      .filter(expense => !expense.is_inventory_allocation)
      .reduce((sum, expense) => sum + toFiniteNumber(expense.amount_base), 0)
  )

  const cashReceivedUsd = roundMoney(
    incomes.reduce(
      (sum, income) => sum + convertToBaseCurrency(income.paid_amount, income.currency, income.exchange_rate, 'USD'),
      0
    )
  )

  const pendingCollectionUsd = roundMoney(
    incomes.reduce(
      (sum, income) =>
        sum +
        convertToBaseCurrency(
          Math.max(0, toFiniteNumber(income.total_amount) - toFiniteNumber(income.paid_amount)),
          income.currency,
          income.exchange_rate,
          'USD'
        ),
      0
    )
  )

  const cashExpensesUsd = sumBaseAtLockedRatesToUsd(
    expenses.filter(expense => !expense.is_inventory_allocation)
  )

  return {
    cashReceived,
    pendingCollection,
    cashExpenses,
    netCashProfit: roundMoney(cashReceived - cashExpenses),
    cashReceivedUsd,
    pendingCollectionUsd,
    cashExpensesUsd,
    netCashProfitUsd: roundMoney(cashReceivedUsd - cashExpensesUsd)
  }
}

const getContext = async (payload, permissions) => {
  const locale = normalizeLocale(payload?.locale)
  const authorization = await authorizeAction(permissions)
  const translations = getProjectsDictionary(locale)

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

const optionSelect = { id: true, label: true, value: true, color_code: true, is_default: true, is_active: true }

const staffSelect = {
  id: true,
  first_name: true,
  last_name: true,
  profile_image: true,
  email: true,
  phone: true,
  position: true,
  user: { select: { image: true } }
}

const projectSelect = {
  id: true,
  contract_id: true,
  client_id: true,
  project_code: true,
  title: true,
  description: true,
  status_id: true,
  priority_id: true,
  project_area: true,
  project_sponsor: true,
  project_manager_id: true,
  country_id: true,
  estimated_hours: true,
  actual_hours: true,
  budget: true,
  currency: true,
  exchange_rate: true,
  amount_base: true,
  start_date: true,
  end_date: true,
  actual_end_date: true,
  created_at: true,
  updated_at: true,
  client: {
    select: { id: true, company_name: true, primary_contact_name: true, email: true, phone: true, address: true }
  },
  contract: {
    select: {
      id: true,
      contract_number: true,
      title: true,
      total_amount: true,
      currency: true,
      amount_base: true,
      start_date: true,
      end_date: true,
      status: { select: optionSelect },
      contract_type: { select: optionSelect }
    }
  },
  project_manager: { select: staffSelect },
  country: { select: optionSelect },
  status: { select: optionSelect },
  priority: { select: optionSelect },
  members: {
    select: { id: true, role: true, assigned_at: true, staff: { select: staffSelect } },
    orderBy: { assigned_at: 'asc' }
  },
  teams: {
    select: {
      id: true,
      team_id: true,
      assigned_at: true,
      team: { select: { id: true, name: true, leader_staff_id: true, leader: { select: staffSelect } } }
    },
    orderBy: { assigned_at: 'asc' }
  },
  _count: {
    select: {
      members: true,
      timesheets: true,
      task_timesheets: true,
      expenses: true,
      incomes: true,
      tasks: true,
      inventory_movements: true,
      commissions: true
    }
  }
}

const withFullName = staff => (staff ? { ...staff, full_name: `${staff.first_name} ${staff.last_name}`.trim() } : null)

const localizeOption = (option, labels) =>
  option ? { ...option, label: labels?.[option.value] || option.label } : option

const canHardDeleteProject = project =>
  project.status?.value === 'PLANNING' &&
  !project.contract_id &&
  toFiniteNumber(project.actual_hours) === 0 &&
  !Object.values(project._count || {}).some(Boolean)

const projectDeletionGuardSelect = {
  id: true,
  project_code: true,
  contract_id: true,
  actual_hours: true,
  status: { select: { value: true } },
  _count: {
    select: {
      members: true,
      timesheets: true,
      task_timesheets: true,
      expenses: true,
      incomes: true,
      tasks: true,
      inventory_movements: true
    }
  }
}

const normalizeProject = (project, approvedHours = project.actual_hours, optionLabels = {}) => {
  // Detail queries use task timesheets only to calculate logged hours. Do not
  // return their Prisma Decimal values to the client component.
  const { task_timesheets: _taskTimesheets, ...projectData } = project
  const estimatedHours = toFiniteNumber(project.estimated_hours)

  const consumedPercent = estimatedHours > 0 ? Math.round((toFiniteNumber(approvedHours) / estimatedHours) * 100) : null

  return {
    ...projectData,
    estimated_hours: numberString(project.estimated_hours),
    actual_hours: numberString(approvedHours),
    logged_hours: numberString(approvedHours),
    budget: numberString(project.budget),
    exchange_rate: numberString(project.exchange_rate, 4),
    amount_base: numberString(project.amount_base),
    start_date: iso(project.start_date),
    end_date: iso(project.end_date),
    actual_end_date: iso(project.actual_end_date),
    created_at: iso(project.created_at),
    updated_at: iso(project.updated_at),
    project_manager: withFullName(project.project_manager),
    status: localizeOption(project.status, optionLabels.status),
    priority: localizeOption(project.priority, optionLabels.priority),
    members:
      project.members?.map(member => ({
        ...member,
        assigned_at: iso(member.assigned_at),
        staff: withFullName(member.staff)
      })) || [],
    teams:
      project.teams?.map(item => ({
        ...item,
        assigned_at: iso(item.assigned_at),
        team: { ...item.team, leader: withFullName(item.team.leader) }
      })) || [],
    contract: project.contract
      ? {
          ...project.contract,
          total_amount: numberString(project.contract.total_amount),
          amount_base: numberString(project.contract.amount_base),
          start_date: iso(project.contract.start_date),
          end_date: iso(project.contract.end_date)
        }
      : null,
    is_overdue:
      !PROJECT_TERMINAL_STATUSES.includes(project.status?.value) &&
      isOverdue({ dueDate: project.end_date, completed: false, today: toUtcDateOnly(new Date()) }),
    has_estimate: estimatedHours > 0,
    progress: consumedPercent,
    can_delete: canHardDeleteProject(project)
  }
}

const redactProjectForViewer = (project, session) => {
  const normalized = { ...project }
  const canViewBudget = hasPermission(session, 'projects_budget:read')
  const canViewClientContact = hasPermission(session, 'projects_client_contact:read')
  const canViewMembers = hasPermission(session, 'projects_members:read') || hasPermission(session, 'projects_team:read')
  const canViewContractTerms = hasPermission(session, 'projects_contract_terms:read')
  const canViewContractValue = hasPermission(session, 'projects_contract_value:read')

  if (!canViewBudget) {
    normalized.budget = null
    normalized.amount_base = null
    normalized.currency = null
    normalized.exchange_rate = null
    normalized.project_sponsor = null
  }

  if (!canViewClientContact && normalized.client) {
    normalized.client = { id: normalized.client.id, company_name: normalized.client.company_name }
  }

  if (!canViewMembers) {
    normalized.members = []
    normalized.teams = []
  }

  if (!canViewContractTerms) {
    normalized.contract = null
    normalized.contract_id = null
  } else if (normalized.contract && !canViewContractValue) {
    normalized.contract = { ...normalized.contract, total_amount: null, amount_base: null, currency: null }
  }

  return normalized
}

const revalidateProjects = () => {
  revalidatePath('/[lang]/projects', 'page')
  revalidatePath('/[lang]/crm/clients', 'page')
}

const validationPayload = payload => ({
  title: payload?.title,
  description: payload?.description || '',
  client_id: payload?.client_id || undefined,
  contract_id: payload?.contract_id || '',
  project_manager_id: payload?.project_manager_id || '',
  team_ids: uniqueIds(payload?.team_ids),
  country_id: payload?.country_id || '',
  status_id: payload?.status_id,
  priority_id: payload?.priority_id,
  project_area: payload?.project_area || '',
  project_sponsor: payload?.project_sponsor || '',
  estimated_hours: String(payload?.estimated_hours ?? '0'),
  actual_hours: String(payload?.actual_hours ?? '0'),
  budget: payload?.budget === '' || payload?.budget == null ? undefined : String(payload.budget),
  currency: payload?.currency || undefined,
  exchange_rate: payload?.exchange_rate === '' || payload?.exchange_rate == null ? '65' : String(payload.exchange_rate),
  start_date: payload?.start_date,
  end_date: payload?.end_date,
  actual_end_date: payload?.actual_end_date || ''
})

const prepareProjectData = async (values, translations, current = null) => {
  const teamIds = uniqueIds(values.team_ids)
  const currentTeamIds = current?.teams?.map(team => team.team_id) || []

  const [client, contract, manager, country, status, priority, setup, teams] = await Promise.all([
    values.client_id
      ? prisma.crmclient.findUnique({ where: { id: values.client_id }, select: { id: true, status: true } })
      : Promise.resolve(null),
    values.contract_id
      ? prisma.contract.findUnique({
          where: { id: values.contract_id },
          select: {
            id: true,
            client_id: true,
            service_type_id: true,
            start_date: true,
            end_date: true,
            status: { select: { value: true } }
          }
        })
      : null,
    values.project_manager_id
      ? prisma.hrmstaff.findFirst({
          where: {
            id: values.project_manager_id,
            ...activeStaffWorkWhere({ startDate: new Date() })
          },
          select: { id: true }
        })
      : null,
    values.country_id
      ? prisma.option.findFirst({
          where: {
            id: values.country_id,
            category: 'COUNTRY',
            ...(current?.country_id === values.country_id ? {} : { is_active: true })
          },
          select: { id: true }
        })
      : null,
    prisma.option.findFirst({
      where: {
        id: values.status_id,
        category: 'PROJECT_STATUS',
        value: { in: PROJECT_STATUS_VALUES },
        ...(current?.status_id === values.status_id ? {} : { is_active: true })
      },
      select: { id: true, value: true }
    }),
    prisma.option.findFirst({
      where: {
        id: values.priority_id,
        category: 'PROJECT_PRIORITY',
        ...(current?.priority_id === values.priority_id ? {} : { is_active: true })
      },
      select: { id: true }
    }),
    getCompanySetupRecord(),
    teamIds.length
      ? prisma.hrmteam.findMany({
          where: { id: { in: teamIds }, OR: [{ is_active: true }, { id: { in: currentTeamIds } }] },
          select: { id: true, leader_staff_id: true, members: { select: { staff_id: true } } }
        })
      : Promise.resolve([])
  ])

  if (
    (values.client_id && !client) ||
    !status ||
    !priority ||
    teams.length !== teamIds.length ||
    (values.project_manager_id && !manager) ||
    (values.country_id && !country)
  ) {
    return { success: false, error: translations.validation.invalidRelation }
  }

  if (client && client.status !== 'ACTIVE' && (!current || current.client_id !== values.client_id)) {
    return { success: false, error: translations.validation.activeClientRequired }
  }

  const startDate = toUtcDateOnly(values.start_date)
  const endDate = toUtcDateOnly(values.end_date)
  const budget = values.budget === '' ? null : toFiniteNumber(values.budget)
  const rate = values.exchange_rate === '' ? 65 : toFiniteNumber(values.exchange_rate)

  if (!startDate || !endDate || endDate < startDate)
    return { success: false, error: translations.validation.dateRangeInvalid }

  if (values.contract_id) {
    if (!hasAgencyServices() && contract?.service_type_id) {
      return { success: false, error: translations.validation.invalidContract }
    }

    const contractError = validateProjectContract({
      contract,
      clientId: values.client_id,
      startDate,
      endDate,
      translations
    })

    if (contractError) return { success: false, error: contractError }
  }

  if (rate <= 0) return { success: false, error: translations.validation.positiveInvalid }

  return {
    success: true,
    teamIds,
    teams,
    data: {
      title: values.title,
      description: sanitizeRichText(values.description) || null,
      client_id: values.client_id || null,
      contract_id: values.contract_id || null,
      project_manager_id: values.project_manager_id || null,
      country_id: values.country_id || null,
      status_id: values.status_id,
      priority_id: values.priority_id,
      project_area: values.project_area || null,
      project_sponsor: values.project_sponsor || null,
      estimated_hours: new Prisma.Decimal(toFiniteNumber(values.estimated_hours)),
      actual_hours: new Prisma.Decimal(current ? toFiniteNumber(values.actual_hours ?? current.actual_hours) : 0),
      budget: budget == null ? null : new Prisma.Decimal(budget),
      currency: values.currency,
      exchange_rate: new Prisma.Decimal(rate),
      amount_base: new Prisma.Decimal(convertToBaseCurrency(budget ?? 0, values.currency, rate, SYSTEM_BASE_CURRENCY)),
      start_date: startDate,
      end_date: endDate,
      actual_end_date: current?.actual_end_date || null
    }
  }
}

const syncProjectTeams = async (transaction, projectId, prepared) => {
  const teamIds = prepared.teamIds || []

  await transaction.projectteam.deleteMany({
    where: { project_id: projectId, ...(teamIds.length ? { team_id: { notIn: teamIds } } : {}) }
  })
  if (teamIds.length)
    await transaction.projectteam.createMany({
      data: teamIds.map(team_id => ({ project_id: projectId, team_id })),
      skipDuplicates: true
    })

  const memberIds = uniqueIds(
    prepared.teams.flatMap(team => [team.leader_staff_id, ...team.members.map(member => member.staff_id)])
  )

  if (memberIds.length)
    await transaction.projectmember.createMany({
      data: memberIds.map(staff_id => ({ project_id: projectId, staff_id })),
      skipDuplicates: true
    })
}

export const getProjects = async (payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const page = Math.max(1, Number.parseInt(payload.page, 10) || 1)
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(payload.limit, 10) || DEFAULT_PAGE_SIZE))
  const isKanban = payload.view === 'KANBAN'
  const search = typeof payload.search === 'string' ? payload.search.trim() : ''
  const clientId = normalizeId(payload.clientId)
  const managerId = normalizeId(payload.managerId)
  const statusId = normalizeId(payload.statusId)
  const priorityId = normalizeId(payload.priorityId)
  const readScope = getProjectReadScope(context.session)

  const where = {
    AND: [
      readScope,
      !hasAgencyServices() && {
        OR: [{ contract_id: null }, { contract: { is: { service_type_id: null } } }]
      },
      clientId && { client_id: clientId },
      managerId && { project_manager_id: managerId },
      statusId && { status_id: statusId },
      priorityId && { priority_id: priorityId },
      search && {
        OR: [
          { project_code: { contains: search } },
          { title: { contains: search } },
          { project_sponsor: { contains: search } }
        ]
      }
    ].filter(Boolean)
  }

  const scopedActiveWhere = {
    AND: [...where.AND, { status: { is: { value: { in: ACTIVE_VALUES } } } }]
  }

  const today = toUtcDateOnly(new Date())

  const scopedOverdueWhere = {
    AND: [...where.AND, { end_date: { lt: today } }, { status: { is: { value: { in: ACTIVE_VALUES } } } }]
  }

  try {
    const [
      totalCount,
      projects,
      active,
      totals,
      activeProjectMoney,
      approvedHours,
      directTaskHours,
      activeApprovedHours,
      activeDirectTaskHours,
      estimatedHours,
      overdueCount,
      setup,
      statuses,
      priorities
    ] = await prisma.$transaction([
      prisma.project.count({ where }),
      prisma.project.findMany({
        where,
        select: projectSelect,
        orderBy: { created_at: 'desc' },
        ...(isKanban ? { take: 500 } : { skip: (page - 1) * limit, take: limit })
      }),
      prisma.project.count({ where: scopedActiveWhere }),
      prisma.project.aggregate({ where: scopedActiveWhere, _sum: { budget: true, amount_base: true } }),
      prisma.project.findMany({ where: scopedActiveWhere, select: { amount_base: true, exchange_rate: true } }),
      prisma.hrmstafftimesheet.groupBy({
        by: ['project_id'],
        where: { project_id: { not: null }, status: { in: WORK_ATTENDANCE_STATUSES }, hours_worked: { not: null } },
        _sum: { hours_worked: true }
      }),
      prisma.tasktimesheet.groupBy({ by: ['project_id'], where: { is_reversed: false }, _sum: { worked_hours: true } }),
      prisma.hrmstafftimesheet.aggregate({
        where: {
          status: { in: WORK_ATTENDANCE_STATUSES },
          hours_worked: { not: null },
          project: { is: scopedActiveWhere }
        },
        _sum: { hours_worked: true }
      }),
      prisma.tasktimesheet.aggregate({
        where: { is_reversed: false, project: { is: scopedActiveWhere } },
        _sum: { worked_hours: true }
      }),
      prisma.project.aggregate({ where: scopedActiveWhere, _sum: { estimated_hours: true } }),
      prisma.project.count({ where: scopedOverdueWhere }),
      prisma.setup.findUnique({ where: { scope: 'GLOBAL' }, select: { currency_code: true } }),
      prisma.option.findMany({
        where: { category: 'PROJECT_STATUS', value: { in: PROJECT_STATUS_VALUES }, is_active: true },
        select: optionSelect,
        orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
      }),
      prisma.option.findMany({
        where: { category: 'PROJECT_PRIORITY', is_active: true },
        select: optionSelect,
        orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
      })
    ])

    const hoursByProject = new Map(approvedHours.map(row => [row.project_id, toFiniteNumber(row._sum.hours_worked)]))

    for (const row of directTaskHours) {
      hoursByProject.set(
        row.project_id,
        (hoursByProject.get(row.project_id) || 0) + toFiniteNumber(row._sum.worked_hours)
      )
    }

    const optionLabels = context.translations.optionLabels

    return {
      success: true,
      data: {
        projects: projects.map(project =>
          redactProjectForViewer(
            normalizeProject(project, hoursByProject.get(project.id) || 0, optionLabels),
            context.session
          )
        ),
        totalCount,
        page,
        baseCurrency: SYSTEM_BASE_CURRENCY,
        statuses: statuses.map(option => localizeOption(option, optionLabels.status)),
        priorities: priorities.map(option => localizeOption(option, optionLabels.priority)),
        summary: {
          activeCount: active,
          budget: hasPermission(context.session, 'projects_budget:read') ? toFiniteNumber(totals._sum.budget) : null,
          amountBase: hasPermission(context.session, 'projects_budget:read')
            ? toFiniteNumber(totals._sum.amount_base)
            : null,
          amountBaseUsd: hasPermission(context.session, 'projects_budget:read')
            ? sumBaseAtLockedRatesToUsd(activeProjectMoney)
            : null,
          actualHours:
            toFiniteNumber(activeApprovedHours._sum.hours_worked) +
            toFiniteNumber(activeDirectTaskHours._sum.worked_hours),
          estimatedHours: toFiniteNumber(estimatedHours._sum.estimated_hours),
          overdueCount
        }
      }
    }
  } catch {
    return { success: false, code: 'PROJECTS_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getProjectFormOptions = async (payload = {}) => {
  const context = await getContext(payload, FORM_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const [clients, staff, contracts, options, setup, teams] = await Promise.all([
      prisma.crmclient.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true, company_name: true, primary_contact_name: true },
        orderBy: { company_name: 'asc' },
        take: 500
      }),
      prisma.hrmstaff.findMany({
        where: activeStaffWorkWhere({ startDate: new Date() }),
        select: staffSelect,
        orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }],
        take: 500
      }),
      prisma.contract.findMany({
        where: {
          client_id: { not: null },
          status: { is: { value: 'ACTIVE' } },
          ...(!hasAgencyServices() && { service_type_id: null })
        },
        select: {
          id: true,
          client_id: true,
          contract_number: true,
          title: true,
          total_amount: true,
          currency: true,
          exchange_rate: true,
          amount_base: true
        },
        orderBy: { created_at: 'desc' },
        take: 500
      }),
      prisma.option.findMany({
        where: {
          category: { in: ['PROJECT_STATUS', 'PROJECT_PRIORITY', 'COUNTRY'] },
          is_active: true,
          OR: [{ category: { in: ['PROJECT_PRIORITY', 'COUNTRY'] } }, { value: { in: PROJECT_STATUS_VALUES } }]
        },
        select: { ...optionSelect, category: true },
        orderBy: [{ category: 'asc' }, { sort_order: 'asc' }, { label: 'asc' }]
      }),
      getCompanySetupRecord(),
      prisma.hrmteam.findMany({
        where: { is_active: true },
        select: { id: true, name: true, leader: { select: staffSelect }, _count: { select: { members: true } } },
        orderBy: { name: 'asc' }
      })
    ])

    const optionLabels = context.translations.optionLabels

    return {
      success: true,
      data: {
        clients,
        staff: staff.map(withFullName),
        contracts: contracts.map(contract => ({
          ...contract,
          total_amount: numberString(contract.total_amount),
          exchange_rate: numberString(contract.exchange_rate, 4),
          amount_base: numberString(contract.amount_base)
        })),
        statuses: options
          .filter(option => option.category === 'PROJECT_STATUS')
          .map(option => localizeOption(option, optionLabels.status)),
        priorities: options
          .filter(option => option.category === 'PROJECT_PRIORITY')
          .map(option => localizeOption(option, optionLabels.priority)),
        countries: options.filter(option => option.category === 'COUNTRY'),
        teams: teams.map(team => ({ ...team, leader: withFullName(team.leader) })),
        baseCurrency: SYSTEM_BASE_CURRENCY,
        exchangeRate: setup.usd_afn_exchange_rate || '65.0000'
      }
    }
  } catch {
    return { success: false, code: 'OPTIONS_LOAD_FAILED', error: context.translations.messages.optionsLoadFailed }
  }
}

export const getProjectDetail = async (id, payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const projectId = normalizeId(id)
  const readScope = getProjectReadScope(context.session)

  try {
    const project = await prisma.project.findFirst({
      where: { AND: [{ id: projectId }, ...(readScope ? [readScope] : [])] },
      select: {
        ...projectSelect,
        timesheets: {
          where: { status: { in: WORK_ATTENDANCE_STATUSES }, hours_worked: { not: null } },
          select: {
            id: true,
            task_id: true,
            date: true,
            status: true,
            hours_worked: true,
            notes: true,
            check_in_time: true,
            check_out_time: true,
            staff: { select: staffSelect },
            task: { select: { id: true, title: true } }
          },
          orderBy: { date: 'desc' }
        },
        task_timesheets: { where: { is_reversed: false }, select: { worked_hours: true } },
        tasks: { select: { id: true, title: true }, orderBy: { created_at: 'desc' } },
        expenses: {
          where: { approval_status: 'PAID' },
          select: {
            id: true,
            vendor_payee: true,
            approval_status: true,
            expense_date: true,
            details: true,
            sub_total: true,
            currency: true,
            exchange_rate: true,
            amount_base: true,
            is_inventory_allocation: true,
            expense_type: { select: optionSelect },
            spent_by: { select: staffSelect }
          },
          orderBy: { created_at: 'desc' }
        },
        incomes: {
          select: {
            id: true,
            name: true,
            status: true,
            total_amount: true,
            paid_amount: true,
            currency: true,
            exchange_rate: true,
            amount_base: true,
            created_at: true,
            income_type: { select: optionSelect },
            received_by: { select: staffSelect }
          },
          orderBy: { created_at: 'desc' }
        }
      }
    })

    if (!project) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    const loggedHours =
      project.timesheets.reduce((sum, row) => sum + toFiniteNumber(row.hours_worked), 0) +
      project.task_timesheets.reduce((sum, row) => sum + toFiniteNumber(row.worked_hours), 0)

    const normalized = redactProjectForViewer(
      normalizeProject(project, loggedHours, context.translations.optionLabels),
      context.session
    )

    const canViewMembers = hasPermission(context.session, 'projects_members:read')
    const canViewTasks = hasPermission(context.session, 'projects_tasks:read')
    const canViewContract = hasPermission(context.session, 'projects_contracts:read')
    const canViewTimesheets = hasPermission(context.session, 'projects_timesheets:read')

    const canViewFinances =
      hasPermission(context.session, 'projects_finance:read') ||
      hasPermission(context.session, 'projects_financials:read')

    const canViewIncome = canViewFinances || hasPermission(context.session, 'projects_income:read')
    const canViewExpenses = canViewFinances || hasPermission(context.session, 'projects_expenses:read')
    const canViewReceivables = canViewFinances || hasPermission(context.session, 'projects_receivables:read')
    const canViewProfitability = canViewFinances || hasPermission(context.session, 'projects_profitability:read')

    const completeFinanceSummary = calculateProjectFinanceSummary(project.incomes, project.expenses)

    const financeSummary = {
      cashReceived: canViewIncome ? completeFinanceSummary.cashReceived : null,
      cashReceivedUsd: canViewIncome ? completeFinanceSummary.cashReceivedUsd : null,
      pendingCollection: canViewReceivables ? completeFinanceSummary.pendingCollection : null,
      pendingCollectionUsd: canViewReceivables ? completeFinanceSummary.pendingCollectionUsd : null,
      cashExpenses: canViewExpenses ? completeFinanceSummary.cashExpenses : null,
      cashExpensesUsd: canViewExpenses ? completeFinanceSummary.cashExpensesUsd : null,
      netCashProfit: canViewProfitability ? completeFinanceSummary.netCashProfit : null,
      netCashProfitUsd: canViewProfitability ? completeFinanceSummary.netCashProfitUsd : null
    }

    return {
      success: true,
      data: {
        ...normalized,
        members: canViewMembers ? normalized.members : [],
        tasks: canViewTasks ? normalized.tasks : [],
        contract: canViewContract ? normalized.contract : null,
        contract_id: canViewContract ? normalized.contract_id : null,
        timesheets: canViewTimesheets
          ? project.timesheets.map(row => ({
              ...row,
              date: iso(row.date),
              check_in_time: iso(row.check_in_time),
              check_out_time: iso(row.check_out_time),
              hours_worked: numberString(row.hours_worked),
              staff: withFullName(row.staff)
            }))
          : [],
        expenses: canViewExpenses
          ? project.expenses.map(row => ({
              ...row,
              expense_date: iso(row.expense_date),
              sub_total: numberString(row.sub_total),
              exchange_rate: numberString(row.exchange_rate, 4),
              amount_base: numberString(row.amount_base),
              spent_by: withFullName(row.spent_by)
            }))
          : [],
        incomes: canViewIncome
          ? project.incomes.map(row => ({
              ...row,
              total_amount: numberString(row.total_amount),
              paid_amount: numberString(row.paid_amount),
              exchange_rate: numberString(row.exchange_rate, 4),
              amount_base: numberString(row.amount_base),
              created_at: iso(row.created_at),
              received_by: withFullName(row.received_by)
            }))
          : [],
        financeSummary
      }
    }
  } catch {
    return { success: false, code: 'DETAIL_LOAD_FAILED', error: context.translations.messages.detailLoadFailed }
  }
}

export const createProject = async (payload = {}) => {
  const context = await getContext(payload, CREATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const planningStatus = await prisma.option.findFirst({
    where: { category: 'PROJECT_STATUS', value: 'PLANNING', is_active: true },
    select: { id: true }
  })

  if (!planningStatus) {
    return {
      success: false,
      code: 'PLANNING_STATUS_UNAVAILABLE',
      error: context.translations.validation.planningStatusUnavailable
    }
  }

  const validation = safeParse(createProjectSchema(context.translations.validation), {
    ...validationPayload(payload),
    status_id: planningStatus.id
  })

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message }
  const prepared = await prepareProjectData(validation.output, context.translations)

  if (!prepared.success) return { success: false, code: 'VALIDATION_ERROR', error: prepared.error }

  try {
    const created = await withSequentialNumberRetry(() =>
      prisma.$transaction(
        async transaction => {
          const projectCode = await nextSequentialNumber(transaction, 'project', {
            prefix: `PRJ-${String(new Date().getUTCFullYear()).slice(-2)}-`,
            digits: 3
          })

          const project = await transaction.project.create({ data: { ...prepared.data, project_code: projectCode } })

          await syncProjectTeams(transaction, project.id, prepared)

          await transaction.auditlog.create({
            data: {
              user_id: context.session.user.id,
              action: 'PROJECT_CREATED',
              module: 'PROJECTS',
              details: {
                projectId: project.id,
                projectCode,
                contractId: project.contract_id,
                teamIds: prepared.teamIds
              }
            }
          })

          return project
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      )
    )

    revalidateProjects()

    return { success: true, data: { id: created.id }, message: context.translations.messages.created }
  } catch (error) {
    return {
      success: false,
      code: error?.code === 'P2002' ? 'DUPLICATE' : 'CREATE_FAILED',
      error:
        error?.code === 'P2002'
          ? context.translations.messages.duplicate
          : context.translations.messages.operationFailed
    }
  }
}

export const updateProject = async (id, payload = {}) => {
  const context = await getContext(payload, UPDATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const projectId = normalizeId(id)

  if (!projectId) return { success: false, code: 'VALIDATION_ERROR', error: context.translations.messages.notFound }

  try {
    const current = await prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        client_id: true,
        project_code: true,
        title: true,
        description: true,
        contract_id: true,
        project_manager_id: true,
        country_id: true,
        status_id: true,
        priority_id: true,
        project_area: true,
        project_sponsor: true,
        estimated_hours: true,
        actual_hours: true,
        actual_end_date: true,
        budget: true,
        currency: true,
        exchange_rate: true,
        amount_base: true,
        start_date: true,
        end_date: true,
        teams: { select: { team_id: true } }
      }
    })

    if (!current) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    const validation = safeParse(createProjectSchema(context.translations.validation), {
      ...validationPayload(payload),
      status_id: current.status_id
    })

    if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues?.[0]?.message }

    const prepared = await prepareProjectData(validation.output, context.translations, current)

    if (!prepared.success) return { success: false, code: 'VALIDATION_ERROR', error: prepared.error }
    if (
      !equalDecimals(prepared.data.budget, current.budget) ||
      prepared.data.currency !== current.currency ||
      !prepared.data.exchange_rate.equals(current.exchange_rate) ||
      !prepared.data.amount_base.equals(current.amount_base)
    )
      return { success: false, code: 'PROJECT_FINANCIALS_LOCKED', error: context.translations.messages.locked }
    await prisma.$transaction(async transaction => {
      await transaction.project.update({ where: { id: projectId }, data: prepared.data })
      await syncProjectTeams(transaction, projectId, prepared)
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'PROJECT_UPDATED',
          module: 'PROJECTS',
          details: {
            projectId,
            projectCode: current.project_code,
            contractId: prepared.data.contract_id,
            previousValues: {
              title: current.title,
              description: current.description,
              client_id: current.client_id,
              contract_id: current.contract_id,
              project_manager_id: current.project_manager_id,
              country_id: current.country_id,
              priority_id: current.priority_id,
              project_area: current.project_area,
              project_sponsor: current.project_sponsor,
              estimated_hours: current.estimated_hours?.toString() || null,
              start_date: current.start_date.toISOString(),
              end_date: current.end_date.toISOString()
            },
            newValues: {
              title: prepared.data.title,
              description: prepared.data.description,
              client_id: prepared.data.client_id,
              contract_id: prepared.data.contract_id,
              project_manager_id: prepared.data.project_manager_id,
              country_id: prepared.data.country_id,
              priority_id: prepared.data.priority_id,
              project_area: prepared.data.project_area,
              project_sponsor: prepared.data.project_sponsor,
              estimated_hours: prepared.data.estimated_hours?.toString() || null,
              start_date: prepared.data.start_date.toISOString(),
              end_date: prepared.data.end_date.toISOString()
            },
            teamIds: prepared.teamIds
          }
        }
      })
    })
    revalidateProjects()

    return { success: true, message: context.translations.messages.updated }
  } catch {
    return { success: false, code: 'UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateProjectStatus = async (id, statusId, payload = {}) => {
  const context = await getContext(payload, STATUS_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const projectId = normalizeId(id)
  const normalizedStatusId = normalizeId(statusId)
  const reason = statusReason(payload.reason)

  if (!projectId || !normalizedStatusId) {
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.invalidRelation }
  }

  if (reason.length > MAX_STATUS_REASON_LENGTH) {
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.reasonTooLong }
  }

  try {
    const status = await prisma.option.findFirst({
      where: {
        id: normalizedStatusId,
        category: 'PROJECT_STATUS',
        value: { in: PROJECT_STATUS_VALUES },
        is_active: true
      },
      select: { id: true, value: true }
    })

    if (!status) {
      return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.invalidRelation }
    }

    if (status.value === 'CANCELLED' && !reason) {
      return {
        success: false,
        code: 'CANCELLATION_REASON_REQUIRED',
        error: context.translations.validation.cancellationReasonRequired
      }
    }

    const updated = await prisma.$transaction(async transaction => {
      const project = await transaction.project.findUnique({
        where: { id: projectId },
        select: {
          id: true,
          project_code: true,
          status_id: true,
          actual_end_date: true,
          end_date: true,
          estimated_hours: true,
          actual_hours: true,
          project_manager_id: true,
          status: { select: { value: true } }
        }
      })

      if (!project) {
        const error = new Error('PROJECT_NOT_FOUND')

        error.code = 'PROJECT_NOT_FOUND'
        throw error
      }

      if (!canTransitionProjectStatus(project.status?.value, status.value)) {
        const error = new Error('INVALID_PROJECT_STATUS_TRANSITION')

        error.code = 'INVALID_PROJECT_STATUS_TRANSITION'
        throw error
      }

      if (status.value === 'COMPLETED') {
        const openTaskCount = await transaction.task.count({
          where: {
            project_id: projectId,
            status: { is: { value: { notIn: ['COMPLETED', 'CANCELLED', 'ARCHIVED'] } } }
          }
        })

        if (openTaskCount > 0) {
          const error = new Error('OPEN_PROJECT_TASKS')

          error.code = 'OPEN_PROJECT_TASKS'
          throw error
        }
      }

      const loggedHours = toFiniteNumber(project.actual_hours)

      const reviewReason =
        status.value !== 'COMPLETED' &&
        (loggedHours >= toFiniteNumber(project.estimated_hours) || toUtcDateOnly(new Date()) > project.end_date)
          ? loggedHours >= toFiniteNumber(project.estimated_hours)
            ? 'ESTIMATED_HOURS_REACHED'
            : 'TARGET_DEADLINE_REACHED'
          : null

      const result = await transaction.project.update({
        where: { id: projectId },
        data: {
          status_id: status.id,
          ...(status.value === 'COMPLETED' && { actual_end_date: project.actual_end_date || toUtcDateOnly(new Date()) })
        },
        select: projectSelect
      })

      const commissionEffect =
        status.value === 'COMPLETED'
          ? await createEligibleCommissionDrafts(transaction, {
              projectId,
              triggerType: COMMISSION_TRIGGERS.PROJECT_APPROVED,
              eventDate: result.actual_end_date || new Date(),
              actorUserId: context.session.user.id
            })
          : status.value === 'CANCELLED'
            ? await cancelUnpaidProjectCommissions(transaction, {
                projectId,
                reason: `Project cancelled: ${reason}`
              })
            : null

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'PROJECT_STATUS_UPDATED',
          module: 'PROJECTS',
          details: {
            projectId,
            projectCode: project.project_code,
            previousStatus: project.status?.value,
            nextStatus: status.value,
            reason: status.value === 'CANCELLED' ? reason : null,
            commissionEffect
          }
        }
      })

      if (reviewReason) {
        await transaction.auditlog.create({
          data: {
            action: 'PROJECT_REVIEW_REQUIRED',
            module: 'PROJECTS',
            details: {
              projectId,
              projectCode: project.project_code,
              projectManagerId: project.project_manager_id,
              reason: reviewReason,
              loggedHours,
              estimatedHours: toFiniteNumber(project.estimated_hours)
            }
          }
        })
      }

      return { result, loggedHours }
    })

    revalidateProjects()

    return {
      success: true,
      data: normalizeProject(updated.result, updated.loggedHours, context.translations.optionLabels),
      message: context.translations.messages.statusUpdated
    }
  } catch (error) {
    if (error?.code === 'PROJECT_NOT_FOUND') {
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    }

    if (error?.code === 'INVALID_PROJECT_STATUS_TRANSITION') {
      return { success: false, code: error.code, error: context.translations.validation.invalidStatusTransition }
    }

    if (error?.code === 'OPEN_PROJECT_TASKS') {
      return { success: false, code: error.code, error: context.translations.validation.openTasksMustBeClosed }
    }

    return { success: false, code: 'STATUS_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const reopenProject = async (id, payload = {}) => {
  const context = await getContext(payload, STATUS_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const projectId = normalizeId(id)
  const reason = statusReason(payload.reason)

  if (!projectId || !reason) {
    return {
      success: false,
      code: 'REOPEN_REASON_REQUIRED',
      error: context.translations.validation.reopenReasonRequired
    }
  }

  if (reason.length > MAX_STATUS_REASON_LENGTH) {
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.reasonTooLong }
  }

  try {
    const reopened = await prisma.$transaction(async transaction => {
      const [project, inProgressStatus] = await Promise.all([
        transaction.project.findUnique({
          where: { id: projectId },
          select: { id: true, project_code: true, status: { select: { value: true } }, actual_hours: true }
        }),
        transaction.option.findFirst({
          where: { category: 'PROJECT_STATUS', value: 'IN_PROGRESS', is_active: true },
          select: { id: true }
        })
      ])

      if (!project) {
        const error = new Error('PROJECT_NOT_FOUND')

        error.code = 'PROJECT_NOT_FOUND'
        throw error
      }

      if (!inProgressStatus) {
        const error = new Error('IN_PROGRESS_STATUS_UNAVAILABLE')

        error.code = 'IN_PROGRESS_STATUS_UNAVAILABLE'
        throw error
      }

      if (!canReopenProject(project.status?.value)) {
        const error = new Error('PROJECT_REOPEN_NOT_ALLOWED')

        error.code = 'PROJECT_REOPEN_NOT_ALLOWED'
        throw error
      }

      const result = await transaction.project.update({
        where: { id: projectId },
        data: { status_id: inProgressStatus.id, actual_end_date: null },
        select: projectSelect
      })

      const cancelledCommissions = await cancelUnpaidProjectCommissions(transaction, {
        projectId,
        reason: `Project reopened: ${reason}`
      })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'PROJECT_REOPENED',
          module: 'PROJECTS',
          details: {
            projectId,
            projectCode: project.project_code,
            previousStatus: project.status?.value,
            nextStatus: 'IN_PROGRESS',
            reason,
            commissionsCancelled: cancelledCommissions.count
          }
        }
      })

      return { result, loggedHours: toFiniteNumber(project.actual_hours) }
    })

    revalidateProjects()

    return {
      success: true,
      data: normalizeProject(reopened.result, reopened.loggedHours, context.translations.optionLabels),
      message: context.translations.messages.reopened
    }
  } catch (error) {
    if (error?.code === 'PROJECT_NOT_FOUND') {
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    }

    if (error?.code === 'IN_PROGRESS_STATUS_UNAVAILABLE') {
      return { success: false, code: error.code, error: context.translations.validation.inProgressStatusUnavailable }
    }

    if (error?.code === 'PROJECT_REOPEN_NOT_ALLOWED') {
      return { success: false, code: error.code, error: context.translations.validation.invalidStatusTransition }
    }

    return { success: false, code: 'PROJECT_REOPEN_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteProject = async (id, payload = {}) => {
  const context = await getContext(payload, DELETE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const projectId = normalizeId(id)

  try {
    const project = await prisma.project.findUnique({ where: { id: projectId }, select: projectDeletionGuardSelect })

    if (!project) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    if (!canHardDeleteProject(project))
      return { success: false, code: 'IN_USE', error: context.translations.messages.inUse }
    await prisma.$transaction(async transaction => {
      const current = await transaction.project.findUnique({
        where: { id: projectId },
        select: projectDeletionGuardSelect
      })

      if (!current) {
        const error = new Error('PROJECT_NOT_FOUND')

        error.code = 'PROJECT_NOT_FOUND'
        throw error
      }

      if (!canHardDeleteProject(current)) {
        const error = new Error('PROJECT_IN_USE')

        error.code = 'PROJECT_IN_USE'
        throw error
      }

      await transaction.projectmember.deleteMany({ where: { project_id: projectId } })
      await transaction.project.delete({ where: { id: projectId } })
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'PROJECT_DELETED',
          module: 'PROJECTS',
          details: { projectId, projectCode: current.project_code }
        }
      })
    })
    revalidateProjects()

    return { success: true, message: context.translations.messages.deleted }
  } catch (error) {
    if (error?.code === 'PROJECT_NOT_FOUND')
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    if (error?.code === 'PROJECT_IN_USE')
      return { success: false, code: 'IN_USE', error: context.translations.messages.inUse }

    return { success: false, code: 'DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const assignProjectMember = async (projectId, payload = {}) => {
  const context = await getContext(payload, MEMBER_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const id = normalizeId(projectId)
  const staffId = normalizeId(payload.staff_id)
  const role = typeof payload.role === 'string' ? payload.role.trim().slice(0, 191) : ''

  try {
    const [project, staff] = await Promise.all([
      prisma.project.findUnique({ where: { id }, select: { id: true } }),
      prisma.hrmstaff.findFirst({
        where: { id: staffId, ...activeStaffWorkWhere({ startDate: new Date() }) },
        select: { id: true }
      })
    ])

    if (!project || !staff)
      return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.invalidRelation }
    await prisma.$transaction([
      prisma.projectmember.upsert({
        where: { project_id_staff_id: { project_id: id, staff_id: staffId } },
        update: { role: role || null },
        create: { project_id: id, staff_id: staffId, role: role || null }
      }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'PROJECT_MEMBER_ASSIGNED',
          module: 'PROJECTS',
          details: { projectId: id, staffId, role: role || null }
        }
      })
    ])
    revalidateProjects()

    return { success: true, message: context.translations.messages.memberAssigned }
  } catch {
    return { success: false, code: 'MEMBER_ASSIGN_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const removeProjectMember = async (projectId, memberId, payload = {}) => {
  const context = await getContext(payload, MEMBER_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const id = normalizeId(projectId)
    const normalizedMemberId = normalizeId(memberId)

    const member = await prisma.projectmember.findFirst({
      where: { id: normalizedMemberId, project_id: id },
      select: { id: true, staff_id: true }
    })

    if (!member) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    await prisma.$transaction([
      prisma.projectmember.delete({ where: { id: member.id } }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'PROJECT_MEMBER_REMOVED',
          module: 'PROJECTS',
          details: { projectId: id, staffId: member.staff_id }
        }
      })
    ])
    revalidateProjects()

    return { success: true, message: context.translations.messages.memberRemoved }
  } catch {
    return { success: false, code: 'MEMBER_REMOVE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateProjectContract = async (projectId, contractId, payload = {}) => {
  const context = await getContext(payload, CONTRACT_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const id = normalizeId(projectId)
  const normalizedContractId = normalizeId(contractId)

  try {
    const project = await prisma.project.findUnique({
      where: { id },
      select: { id: true, client_id: true, start_date: true, end_date: true }
    })

    const contract = normalizedContractId
      ? await prisma.contract.findUnique({
          where: { id: normalizedContractId },
          select: {
            id: true,
            client_id: true,
            service_type_id: true,
            start_date: true,
            end_date: true,
            status: { select: { value: true } }
          }
        })
      : null

    if (!project) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    if (normalizedContractId) {
      if (!hasAgencyServices() && contract?.service_type_id) {
        return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.invalidContract }
      }

      const contractError = validateProjectContract({
        contract,
        clientId: project.client_id,
        startDate: project.start_date,
        endDate: project.end_date,
        translations: context.translations
      })

      if (contractError) return { success: false, code: 'VALIDATION_ERROR', error: contractError }
    }

    await prisma.$transaction([
      prisma.project.update({ where: { id }, data: { contract_id: normalizedContractId || null } }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'PROJECT_CONTRACT_UPDATED',
          module: 'PROJECTS',
          details: { projectId: id, contractId: normalizedContractId || null }
        }
      })
    ])
    revalidateProjects()

    return { success: true, message: context.translations.messages.contractUpdated }
  } catch {
    return { success: false, code: 'CONTRACT_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}
