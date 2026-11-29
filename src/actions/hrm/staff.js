'use server'

import { revalidatePath } from 'next/cache'

import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { STATUS_GROUPS } from '@/data/systemStatuses'
import { authorizeAction } from '@/libs/actionAuthorization'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { prisma } from '@/libs/prisma'
import { authorizeStatusChange } from '@/libs/statusChangeAuthorization'
import { createStaffSchema, STAFF_STATUSES } from '@/schemas/hrm/staff'
import { SYSTEM_BASE_CURRENCY, convertToBaseCurrency } from '@/utils/formatCurrency'
import { getDictionary } from '@/utils/getDictionary'
import { hasPermission } from '@/utils/rbac'
import { toUtcDateOnly } from '@/utils/utcDate'

const STAFF_READ_PERMISSIONS = ['hrm_staff:read']
const STAFF_CREATE_PERMISSIONS = ['hrm_staff:create']

const STAFF_UPDATE_PERMISSIONS = [
  'hrm_staff:update',
  'hrm_staff_personal:update',
  'hrm_staff_employment:update',
  'hrm_staff_private_identity:update'
]

const STAFF_STATUS_PERMISSIONS = ['hrm_staff:change_status']
const STAFF_DELETE_PERMISSIONS = ['hrm_staff:delete']
const STAFF_DOCUMENT_MANAGE_PERMISSIONS = ['hrm_staff_documents:manage']
const DEFAULT_PAGE_SIZE = 10
const MAX_PAGE_SIZE = 100

// A staff profile may only be removed before it is referenced by any operational record.
// Keep this in sync with the server-side delete guard below so unavailable actions never
// appear in the staff list or detail dialog.
const staffDependencyCountSelect = {
  managed_contracts: true,
  crm_activities: true,
  managed_clients: true,
  assigned_leads: true,
  hosted_visitors: true,
  spent_expenses: true,
  approved_expenses: true,
  processed_expenses: true,
  received_incomes: true,
  approved_loans: true,
  loans: true,
  inventory_assignments: true,
  processed_salaries: true,
  salaries: true,
  contracts: true,
  approved_leaves: true,
  leaves: true,
  timesheets: true,
  leave_attendance_backups: true,
  managed_projects: true,
  project_members: true,
  project_commissions: true,
  created_tasks: true,
  task_assignees: true,
  task_timesheets: true,
  task_comments: true,
  created_subtasks: true
}

const canDeleteStaff = staff => Object.values(staff._count || {}).every(count => Number(count) === 0)

const getCurrentCompensation = staff => {
  const today = toUtcDateOnly(new Date())

  return (
    staff.contracts?.find(
      contract =>
        contract.status?.value === 'ACTIVE' &&
        contract.start_date <= today &&
        (!contract.end_date || contract.end_date >= today)
    ) || null
  )
}

const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)
const nullableText = value => value || null
const normalizeId = value => (typeof value === 'string' ? value.trim() : '')

const isProfileImageUpload = value =>
  !value || /^\/(?:api\/)?uploads\/profiles\/[a-zA-Z0-9_-]+\.(?:avif|bmp|gif|jpe?g|png|svg|webp)$/.test(value)

const getPaidLeaveDaysUsed = (leaves = [], contract) => {
  if (!contract) return 0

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

const normalizeStaff = staff => {
  const currentCompensation = getCurrentCompensation(staff)

  return {
    id: staff.id,
    first_name: staff.first_name,
    last_name: staff.last_name,
    full_name: `${staff.first_name} ${staff.last_name}`.trim(),
    father_name: staff.father_name,
    phone: staff.phone,
    email: staff.email,
    profile_image: staff.profile_image,
    address: staff.address,
    educations: staff.educations,
    tazkira_no: staff.tazkira_no,
    position: staff.position,
    salary: (currentCompensation?.base_salary ?? staff.salary)?.toFixed(2) ?? '0.00',
    salary_currency: currentCompensation?.salary_currency ?? staff.salary_currency,
    salary_exchange_rate: (currentCompensation?.salary_exchange_rate ?? staff.salary_exchange_rate).toFixed(4),
    amount_base: currentCompensation
      ? convertToBaseCurrency(
          Number(currentCompensation.base_salary),
          currentCompensation.salary_currency,
          Number(currentCompensation.salary_exchange_rate),
          SYSTEM_BASE_CURRENCY
        ).toFixed(2)
      : staff.amount_base.toFixed(2),
    compensation_type: currentCompensation?.compensation_type ?? null,
    project_pay_type: currentCompensation?.project_pay_type ?? 'NONE',
    project_pay_value: currentCompensation?.project_pay_value?.toFixed(2) ?? '0.00',
    project_pay_trigger: currentCompensation?.project_pay_trigger ?? null,
    guarantor_name: staff.guarantor_name,
    guarantor_phone: staff.guarantor_phone,
    guarantor_license: staff.guarantor_license,
    join_date: staff.join_date.toISOString(),
    termination_date: staff.termination_date?.toISOString() ?? null,
    user_id: staff.user_id,
    status: staff.status,
    created_at: staff.created_at.toISOString(),
    updated_at: staff.updated_at.toISOString(),
    can_delete: canDeleteStaff(staff),
    user: staff.user
      ? {
          id: staff.user.id,
          name: staff.user.name,
          email: staff.user.email,
          image: staff.user.image,
          account_status: staff.user.account_status
        }
      : null,
    contracts:
      staff.contracts?.map(contract => ({
        id: contract.id,
        contract_number: contract.contract_number,
        position: staff.position,
        salary: contract.base_salary.toFixed(2),
        salary_currency: contract.salary_currency,
        salary_exchange_rate: contract.salary_exchange_rate.toFixed(4),
        amount_base: convertToBaseCurrency(
          Number(contract.base_salary),
          contract.salary_currency,
          Number(contract.salary_exchange_rate),
          SYSTEM_BASE_CURRENCY
        ).toFixed(2),
        start_date: contract.start_date.toISOString(),
        end_date: contract.end_date?.toISOString() ?? null,
        annual_leave_days: contract.annual_leave_days,
        paid_leave_days_used: getPaidLeaveDaysUsed(staff.leaves, contract),
        document_url: contract.document_url,
        content_html: contract.content_html,
        contract_type: contract.contract_type
          ? { id: contract.contract_type.id, label: contract.contract_type.label, value: contract.contract_type.value }
          : null,
        status: contract.status
          ? { id: contract.status.id, label: contract.status.label, value: contract.status.value }
          : null
      })) ?? [],
    documents:
      staff.documents?.map(document => ({
        id: document.id,
        name: document.name,
        original_name: document.original_name,
        url: document.url,
        mime_type: document.mime_type,
        file_size: document.file_size,
        created_at: document.created_at.toISOString(),
        updated_at: document.updated_at.toISOString()
      })) ?? []
  }
}

const redactStaffForViewer = (staff, session) => {
  const normalized = { ...staff }
  const canViewPrivateIdentity = hasPermission(session, 'hrm_staff_private_identity:read')
  const canViewSalary = hasPermission(session, 'hrm_staff_salary:read')
  const canViewCompensation = hasPermission(session, 'hrm_staff_compensation:read')
  const canViewEmploymentTerms = hasPermission(session, 'hrm_staff_employment_terms:read')
  const canViewContractCompensation = hasPermission(session, 'hrm_contract_compensation:read')
  const canViewContractDocument = hasPermission(session, 'hrm_contract_document:read')

  if (!canViewPrivateIdentity) {
    normalized.father_name = null
    normalized.address = null
    normalized.educations = null
    normalized.tazkira_no = null
    normalized.guarantor_name = null
    normalized.guarantor_phone = null
    normalized.guarantor_license = null
  }

  if (!canViewSalary) {
    normalized.salary = null
    normalized.salary_currency = null
    normalized.salary_exchange_rate = null
    normalized.amount_base = null
  }

  if (!canViewCompensation) {
    normalized.compensation_type = null
    normalized.project_pay_type = null
    normalized.project_pay_value = null
    normalized.project_pay_trigger = null
  }

  normalized.contracts = (normalized.contracts || []).map(contract => {
    const visibleContract = { ...contract }

    if (!canViewEmploymentTerms) {
      visibleContract.annual_leave_days = null
      visibleContract.content_html = null
    }

    if (!canViewContractCompensation) {
      visibleContract.salary = null
      visibleContract.salary_currency = null
      visibleContract.salary_exchange_rate = null
      visibleContract.amount_base = null
    }

    if (!canViewContractDocument) visibleContract.document_url = null

    return visibleContract
  })

  return normalized
}

const staffListSelect = {
  id: true,
  first_name: true,
  last_name: true,
  father_name: true,
  phone: true,
  email: true,
  profile_image: true,
  address: true,
  educations: true,
  tazkira_no: true,
  position: true,
  salary: true,
  salary_currency: true,
  salary_exchange_rate: true,
  amount_base: true,
  guarantor_name: true,
  guarantor_phone: true,
  guarantor_license: true,
  join_date: true,
  termination_date: true,
  user_id: true,
  status: true,
  created_at: true,
  updated_at: true,
  user: {
    select: { id: true, name: true, email: true, image: true, account_status: true }
  },
  contracts: {
    where: {
      status: { is: { value: 'ACTIVE' } },
      start_date: { lte: toUtcDateOnly(new Date()) },
      OR: [{ end_date: null }, { end_date: { gte: toUtcDateOnly(new Date()) } }]
    },
    select: {
      id: true,
      contract_number: true,
      start_date: true,
      end_date: true,
      annual_leave_days: true,
      base_salary: true,
      salary_currency: true,
      salary_exchange_rate: true,
      compensation_type: true,
      project_pay_type: true,
      project_pay_value: true,
      project_pay_trigger: true,
      document_url: true,
      content_html: true,
      contract_type: { select: { id: true, label: true, value: true } },
      status: { select: { id: true, label: true, value: true } }
    },
    orderBy: { start_date: 'desc' },
    take: 1
  },
  _count: { select: staffDependencyCountSelect }
}

const getActionContext = async (payload, permissions) => {
  const locale = normalizeLocale(payload?.locale)
  const dictionary = await getDictionary(locale)
  const authorization = await authorizeAction(permissions)
  const translations = dictionary.hrmStaff

  if (!authorization.authorized) {
    const error =
      authorization.code === 'UNAUTHENTICATED' ? translations.messages.unauthenticated : translations.messages.forbidden

    return { authorized: false, code: authorization.code, error, translations }
  }

  return { authorized: true, session: authorization.session, translations }
}

const validateStaff = (payload, translations) =>
  safeParse(createStaffSchema(translations.validation), {
    first_name: payload?.first_name,
    last_name: payload?.last_name,
    father_name: payload?.father_name ?? '',
    phone: payload?.phone,
    email: payload?.email,
    profile_image: payload?.profile_image ?? '',
    address: payload?.address ?? '',
    educations: payload?.educations ?? '',
    tazkira_no: payload?.tazkira_no ?? '',
    position: payload?.position,
    guarantor_name: payload?.guarantor_name ?? '',
    guarantor_phone: payload?.guarantor_phone ?? '',
    guarantor_license: payload?.guarantor_license ?? '',
    join_date: payload?.join_date
  })

const toStaffData = values => ({
  first_name: values.first_name,
  last_name: values.last_name,
  father_name: nullableText(values.father_name),
  phone: values.phone,
  email: nullableText(values.email),
  profile_image: isProfileImageUpload(values.profile_image) ? nullableText(values.profile_image) : null,
  address: nullableText(values.address),
  educations: nullableText(values.educations),
  tazkira_no: nullableText(values.tazkira_no),
  position: values.position,
  guarantor_name: nullableText(values.guarantor_name),
  guarantor_phone: nullableText(values.guarantor_phone),
  guarantor_license: nullableText(values.guarantor_license),
  join_date: toUtcDateOnly(values.join_date)
})

const staffUpdateDataForViewer = (session, values) => {
  const next = toStaffData(values)

  if (hasPermission(session, 'hrm_staff:update')) return next

  const allowed = {}

  if (hasPermission(session, 'hrm_staff_personal:update')) {
    ;['first_name', 'last_name', 'phone', 'email', 'profile_image'].forEach(key => (allowed[key] = next[key]))
  }

  if (hasPermission(session, 'hrm_staff_employment:update')) {
    ;['position', 'join_date'].forEach(key => (allowed[key] = next[key]))
  }

  if (hasPermission(session, 'hrm_staff_private_identity:update')) {
    ;[
      'father_name',
      'address',
      'educations',
      'tazkira_no',
      'guarantor_name',
      'guarantor_phone',
      'guarantor_license'
    ].forEach(key => (allowed[key] = next[key]))
  }

  return Object.keys(allowed).length > 0 ? allowed : null
}

const revalidateStaffPage = () => revalidatePath('/[lang]/hrm/staff', 'page')

const OFFBOARDING_STATUSES = new Set(STATUS_GROUPS.OFFBOARDING_STAFF)
const CLOSED_PROJECT_STATUSES = STATUS_GROUPS.CLOSED_ASSIGNMENT
const CLOSED_TASK_STATUSES = STATUS_GROUPS.CLOSED_ASSIGNMENT

const restoreStaffAccess = async (transaction, { staffId, userId }) => {
  const today = toUtcDateOnly(new Date())

  const [activeContractCount, staff] = await Promise.all([
    transaction.hrmstaffcontract.count({
      where: {
        staff_id: staffId,
        status: { is: { value: 'ACTIVE' } },
        start_date: { lte: today },
        OR: [{ end_date: null }, { end_date: { gte: today } }]
      }
    }),
    transaction.hrmstaff.findUnique({
      where: { id: staffId },
      select: { status: true, join_date: true, termination_date: true }
    })
  ])

  const assignmentEligible = Boolean(
    staff &&
      staff.status === 'ACTIVE' &&
      staff.join_date <= today &&
      (!staff.termination_date || staff.termination_date >= today)
  )

  if (!userId) return { activeContractCount, accountActivated: false, assignmentEligible }

  await transaction.user.update({
    where: { id: userId },
    data: { account_status: assignmentEligible ? 'ACTIVE' : 'INACTIVE' }
  })

  const sessions = assignmentEligible ? { count: 0 } : await transaction.session.deleteMany({ where: { userId } })

  return {
    activeContractCount,
    accountActivated: assignmentEligible,
    assignmentEligible,
    sessionsRevoked: sessions.count
  }
}

const applyStaffOffboarding = async (transaction, { staffId, userIds, effectiveDate, terminationReason }) => {
  const linkedUserIds = [...new Set(userIds.filter(Boolean))]

  const [expiredContractStatus, rejectedLeaveStatus, activeProjects, activeTasks] = await Promise.all([
    transaction.option.findUnique({
      where: { category_value: { category: 'CONTRACT_STATUS', value: 'TERMINATED' } },
      select: { id: true }
    }),
    transaction.option.findUnique({
      where: { category_value: { category: 'LEAVE_STATUS', value: 'REJECTED' } },
      select: { id: true }
    }),
    transaction.project.findMany({
      where: {
        OR: [{ project_manager_id: staffId }, { members: { some: { staff_id: staffId } } }],
        status: { is: { value: { notIn: CLOSED_PROJECT_STATUSES } } }
      },
      select: { id: true }
    }),
    transaction.task.findMany({
      where: {
        assignees: { some: { staff_id: staffId } },
        status: { is: { value: { notIn: CLOSED_TASK_STATUSES } } }
      },
      select: { id: true }
    })
  ])

  if (!expiredContractStatus || !rejectedLeaveStatus) {
    throw new Error('Offboarding statuses are not configured. Run the database seed.')
  }

  const projectIds = activeProjects.map(project => project.id)
  const taskIds = activeTasks.map(task => task.id)

  const [
    users,
    sessions,
    contracts,
    leaves,
    projectMemberships,
    taskAssignments,
    managedProjects,
    teamMemberships,
    teamLeaderships
  ] = await Promise.all([
    linkedUserIds.length
      ? transaction.user.updateMany({
          where: { id: { in: linkedUserIds } },
          data: { account_status: 'INACTIVE' }
        })
      : { count: 0 },
    linkedUserIds.length ? transaction.session.deleteMany({ where: { userId: { in: linkedUserIds } } }) : { count: 0 },
    transaction.hrmstaffcontract.updateMany({
      where: { staff_id: staffId, status: { is: { value: 'ACTIVE' } } },
      data: {
        status_id: expiredContractStatus.id,
        end_date: effectiveDate,
        termination_date: effectiveDate,
        termination_reason: terminationReason || 'Staff member was offboarded from the HRM staff record.',
        payroll_frozen: true,
        renewal_review_required: false,
        final_settlement_required: true
      }
    }),
    transaction.hrmstaffleave.updateMany({
      where: { staff_id: staffId, status: { is: { value: 'PENDING' } } },
      data: { status_id: rejectedLeaveStatus.id }
    }),
    projectIds.length
      ? transaction.projectmember.deleteMany({ where: { staff_id: staffId, project_id: { in: projectIds } } })
      : { count: 0 },
    taskIds.length
      ? transaction.taskassignee.deleteMany({ where: { staff_id: staffId, task_id: { in: taskIds } } })
      : { count: 0 },
    projectIds.length
      ? transaction.project.updateMany({
          where: { id: { in: projectIds }, project_manager_id: staffId },
          data: { project_manager_id: null }
        })
      : { count: 0 },
    transaction.hrmteammember.deleteMany({ where: { staff_id: staffId } }),
    transaction.hrmteam.updateMany({ where: { leader_staff_id: staffId }, data: { leader_staff_id: null } })
  ])

  return {
    usersDisabled: users.count,
    sessionsRevoked: sessions.count,
    contractsClosed: contracts.count,
    pendingLeavesRejected: leaves.count,
    projectMembershipsRemoved: projectMemberships.count,
    taskAssignmentsRemoved: taskAssignments.count,
    projectManagerRolesCleared: managedProjects.count,
    teamMembershipsRemoved: teamMemberships.count,
    teamLeadershipsCleared: teamLeaderships.count
  }
}

export const getStaffList = async (payload = {}) => {
  const context = await getActionContext(payload, STAFF_READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const requestedPage = Number.parseInt(payload.page, 10)
  const requestedLimit = Number.parseInt(payload.limit, 10)
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1

  const limit =
    Number.isFinite(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE

  const search = typeof payload.search === 'string' ? payload.search.trim() : ''
  const status = typeof payload.status === 'string' && STAFF_STATUSES.includes(payload.status) ? payload.status : ''
  const position = typeof payload.position === 'string' ? payload.position.trim() : ''

  const where = {
    ...(search && {
      OR: [
        { first_name: { contains: search } },
        { last_name: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } }
      ]
    }),
    ...(status && { status }),
    ...(position && { position })
  }

  try {
    const [totalCount, staff, positionRows] = await prisma.$transaction([
      prisma.hrmstaff.count({ where }),
      prisma.hrmstaff.findMany({
        where,
        select: staffListSelect,
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.hrmstaff.findMany({ select: { position: true }, distinct: ['position'], orderBy: { position: 'asc' } })
    ])

    const totalPages = Math.max(1, Math.ceil(totalCount / limit))

    return {
      success: true,
      data: {
        staff: staff.map(item => redactStaffForViewer(normalizeStaff(item), context.session)),
        totalCount,
        page,
        totalPages,
        positions: positionRows.map(item => item.position)
      }
    }
  } catch {
    return { success: false, code: 'STAFF_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getStaffStats = async (payload = {}) => {
  const context = await getActionContext(payload, STAFF_READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const [total, active, terminated] = await prisma.$transaction([
      prisma.hrmstaff.count(),
      prisma.hrmstaff.count({ where: { status: 'ACTIVE' } }),
      prisma.hrmstaff.count({ where: { status: 'TERMINATED' } })
    ])

    return { success: true, data: { total, active, inactive: Math.max(0, total - active - terminated), terminated } }
  } catch {
    return { success: false, code: 'STAFF_STATS_FAILED', error: context.translations.messages.statsFailed }
  }
}

export const createStaff = async payload => {
  const context = await getActionContext(payload, STAFF_CREATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = validateStaff(payload, context.translations)

  if (!validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues[0]?.message || context.translations.validation.invalidSubmission
    }
  }

  try {
    const [existingStaff, setup] = await Promise.all([
      validation.output.email
        ? prisma.hrmstaff.findUnique({ where: { email: validation.output.email }, select: { id: true } })
        : Promise.resolve(null),
      getCompanySetupRecord()
    ])

    if (existingStaff) {
      return { success: false, code: 'EMAIL_EXISTS', error: context.translations.messages.emailExists }
    }

    const createdStaff = await prisma.$transaction(async transaction => {
      const staff = await transaction.hrmstaff.create({
        data: {
          ...toStaffData(validation.output),
          salary: new Prisma.Decimal(0),
          salary_currency: SYSTEM_BASE_CURRENCY,
          salary_exchange_rate: new Prisma.Decimal(setup.usd_afn_exchange_rate || 65),
          amount_base: new Prisma.Decimal(0),
          status: 'ACTIVE',
          termination_date: null
        },
        select: staffListSelect
      })

      const reactivation = await restoreStaffAccess(transaction, { staffId: staff.id, userId: staff.user_id })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'HRM_STAFF_CREATED',
          module: 'HRM',
          details: {
            staffId: staff.id,
            staffName: `${staff.first_name} ${staff.last_name}`.trim(),
            email: staff.email,
            status: staff.status,
            reactivation
          }
        }
      })

      return staff
    })

    revalidateStaffPage()

    return { success: true, data: normalizeStaff(createdStaff), message: context.translations.messages.created }
  } catch (error) {
    if (error?.code === 'P2002') {
      return { success: false, code: 'EMAIL_EXISTS', error: context.translations.messages.emailExists }
    }

    return { success: false, code: 'STAFF_CREATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateStaff = async (id, payload = {}) => {
  const context = await getActionContext(payload, STAFF_UPDATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const staffId = normalizeId(id)

  if (!staffId) return { success: false, code: 'INVALID_STAFF', error: context.translations.messages.notFound }

  const validation = validateStaff(payload, context.translations)

  if (!validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues[0]?.message || context.translations.validation.invalidSubmission
    }
  }

  try {
    const [currentStaff, duplicateEmail] = await Promise.all([
      prisma.hrmstaff.findUnique({
        where: { id: staffId },
        select: { id: true, status: true }
      }),
      validation.output.email
        ? prisma.hrmstaff.findFirst({
            where: { email: validation.output.email, NOT: { id: staffId } },
            select: { id: true }
          })
        : Promise.resolve(null)
    ])

    if (!currentStaff) {
      return { success: false, code: 'STAFF_NOT_FOUND', error: context.translations.messages.notFound }
    }

    if (duplicateEmail) {
      return { success: false, code: 'EMAIL_EXISTS', error: context.translations.messages.emailExists }
    }

    const staffData = staffUpdateDataForViewer(context.session, validation.output)

    if (!staffData) return { success: false, code: 'FORBIDDEN', error: context.translations.messages.forbidden }

    const updatedStaff = await prisma.$transaction(
      async transaction => {
        const staff = await transaction.hrmstaff.update({
          where: { id: staffId },
          data: staffData,
          select: staffListSelect
        })

        const reactivation = await restoreStaffAccess(transaction, { staffId: staff.id, userId: staff.user_id })

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'HRM_STAFF_UPDATED',
            module: 'HRM',
            details: {
              staffId: staff.id,
              staffName: `${staff.first_name} ${staff.last_name}`.trim(),
              previousStatus: currentStaff.status,
              status: staff.status,
              reactivation
            }
          }
        })

        return staff
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    revalidateStaffPage()

    return { success: true, data: normalizeStaff(updatedStaff), message: context.translations.messages.updated }
  } catch (error) {
    if (error?.code === 'P2002') {
      return { success: false, code: 'EMAIL_EXISTS', error: context.translations.messages.emailExists }
    }

    return { success: false, code: 'STAFF_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateStaffStatus = async (id, newStatus, payload = {}) => {
  const context = await getActionContext(payload, STAFF_STATUS_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const staffId = normalizeId(id)

  if (!staffId || !STAFF_STATUSES.includes(newStatus)) {
    return { success: false, code: 'INVALID_STATUS', error: context.translations.validation.statusInvalid }
  }

  try {
    const currentStaff = await prisma.hrmstaff.findUnique({
      where: { id: staffId },
      select: { id: true, user_id: true, status: true, join_date: true, termination_date: true }
    })

    if (!currentStaff) {
      return { success: false, code: 'STAFF_NOT_FOUND', error: context.translations.messages.notFound }
    }

    const suppliedEffectiveDate = payload?.termination_date ? toUtcDateOnly(payload.termination_date) : null
    const suppliedReason = typeof payload?.termination_reason === 'string' ? payload.termination_reason.trim() : ''
    const isRequestedOffboarding = OFFBOARDING_STATUSES.has(newStatus)

    if (isRequestedOffboarding && (!suppliedEffectiveDate || !suppliedReason || suppliedReason.length > 2000)) {
      return {
        success: false,
        code: 'TERMINATION_DETAILS_REQUIRED',
        error: context.translations.messages.terminationDetailsRequired
      }
    }

    if (isRequestedOffboarding && suppliedEffectiveDate > toUtcDateOnly(new Date())) {
      return {
        success: false,
        code: 'INVALID_TERMINATION_DATE',
        error: context.translations.messages.terminationDateFuture
      }
    }

    if (isRequestedOffboarding && suppliedEffectiveDate < currentStaff.join_date) {
      return {
        success: false,
        code: 'INVALID_TERMINATION_DATE',
        error: context.translations.messages.terminationDateBeforeEmployment
      }
    }

    if (isRequestedOffboarding) {
      const laterActiveContract = await prisma.hrmstaffcontract.findFirst({
        where: {
          staff_id: staffId,
          status: { is: { value: 'ACTIVE' } },
          start_date: { gt: suppliedEffectiveDate }
        },
        select: { id: true }
      })

      if (laterActiveContract) {
        return {
          success: false,
          code: 'INVALID_TERMINATION_DATE',
          error: context.translations.messages.terminationDateBeforeContract
        }
      }
    }

    const effectiveDate =
      OFFBOARDING_STATUSES.has(currentStaff.status) && currentStaff.termination_date
        ? currentStaff.termination_date
        : suppliedEffectiveDate || toUtcDateOnly(new Date())

    const updatedStaff = await prisma.$transaction(
      async transaction => {
        const isOffboarding = OFFBOARDING_STATUSES.has(newStatus)

        const staff = await transaction.hrmstaff.update({
          where: { id: staffId },
          data: { status: newStatus, termination_date: isOffboarding ? effectiveDate : null },
          select: staffListSelect
        })

        const offboarding = isOffboarding
          ? await applyStaffOffboarding(transaction, {
              staffId,
              userIds: [currentStaff.user_id],
              effectiveDate,
              terminationReason: suppliedReason
            })
          : null

        const reactivation = isOffboarding
          ? null
          : await restoreStaffAccess(transaction, { staffId, userId: staff.user_id })

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'HRM_STAFF_STATUS_UPDATED',
            module: 'HRM',
            details: {
              staffId,
              staffName: `${staff.first_name} ${staff.last_name}`.trim(),
              previousStatus: currentStaff.status,
              status: newStatus,
              ...(isOffboarding && { effectiveDate: effectiveDate.toISOString(), terminationReason: suppliedReason }),
              offboarding,
              reactivation
            }
          }
        })

        return staff
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    revalidateStaffPage()

    return { success: true, data: normalizeStaff(updatedStaff), message: context.translations.messages.statusUpdated }
  } catch (error) {
    if (['TERMINATION_DETAILS_REQUIRED', 'INVALID_TERMINATION_DATE'].includes(error?.code)) {
      return { success: false, code: error.code, error: error.message }
    }

    return { success: false, code: 'STATUS_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteStaffAction = async (id, payload = {}) => {
  const context = await getActionContext(payload, STAFF_DELETE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const staffId = normalizeId(id)

  if (!staffId) return { success: false, code: 'INVALID_STAFF', error: context.translations.messages.notFound }

  try {
    const deleted = await prisma.$transaction(
      async transaction => {
        const staff = await transaction.hrmstaff.findUnique({
          where: { id: staffId },
          select: { id: true, first_name: true, last_name: true, user_id: true }
        })

        if (!staff) return { notFound: true }

        // A staff profile is only disposable before it has taken part in any operational workflow.
        // Keep these records intact so financial, contractual, and audit history remains traceable.
        const dependencyCounts = await Promise.all([
          transaction.hrmstaffcontract.count({ where: { staff_id: staffId } }),
          transaction.contract.count({ where: { account_manager_id: staffId } }),
          transaction.financesalary.count({ where: { OR: [{ staff_id: staffId }, { processed_by_id: staffId }] } }),
          transaction.hrmstafftimesheet.count({ where: { staff_id: staffId } }),
          transaction.hrmstaffleave.count({ where: { OR: [{ staff_id: staffId }, { approved_by_id: staffId }] } }),
          transaction.hrmleaveattendancebackup.count({ where: { staff_id: staffId } }),
          transaction.taskassignee.count({ where: { staff_id: staffId } }),
          transaction.task.count({ where: { created_by_id: staffId } }),
          transaction.tasktimesheet.count({ where: { staff_id: staffId } }),
          transaction.taskcomment.count({ where: { author_id: staffId } }),
          transaction.tasksubtask.count({ where: { created_by_id: staffId } }),
          transaction.project.count({ where: { project_manager_id: staffId } }),
          transaction.projectmember.count({ where: { staff_id: staffId } }),
          transaction.hrmteammember.count({ where: { staff_id: staffId } }),
          transaction.hrmteam.count({ where: { leader_staff_id: staffId } }),
          transaction.crmactivity.count({ where: { staff_id: staffId } }),
          transaction.crmclient.count({ where: { account_manager_id: staffId } }),
          transaction.crmlead.count({ where: { assigned_to_id: staffId } }),
          transaction.crmvisitor.count({ where: { host_staff_id: staffId } }),
          transaction.financeloan.count({ where: { OR: [{ staff_id: staffId }, { approved_by_id: staffId }] } }),
          transaction.financeexpense.count({
            where: { OR: [{ spent_by_id: staffId }, { approved_by_id: staffId }, { processed_by_id: staffId }] }
          }),
          transaction.financeincome.count({ where: { received_by_id: staffId } }),
          transaction.inventorymovement.count({ where: { assigned_staff_id: staffId } })
        ])

        if (dependencyCounts.some(count => count > 0)) return { blocked: true }

        await transaction.hrmstaff.delete({ where: { id: staffId } })

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'HRM_STAFF_DELETED',
            module: 'HRM',
            details: {
              staffId,
              staffName: `${staff.first_name} ${staff.last_name}`.trim(),
              linkedUserDeleted: Boolean(staff.user_id)
            }
          }
        })

        if (staff.user_id) await transaction.user.delete({ where: { id: staff.user_id } })

        return { staff }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    if (deleted.notFound)
      return { success: false, code: 'STAFF_NOT_FOUND', error: context.translations.messages.notFound }

    if (deleted.blocked) {
      return {
        success: false,
        code: 'STAFF_DELETE_BLOCKED',
        error:
          context.translations.messages.deleteBlocked ||
          'Cannot delete staff member with existing financial or contract history. Please terminate their account instead.'
      }
    }

    revalidateStaffPage()

    return { success: true, message: context.translations.messages.deleted || 'Staff member deleted successfully.' }
  } catch (error) {
    if (error?.code === 'P2025') {
      return { success: false, code: 'STAFF_NOT_FOUND', error: context.translations.messages.notFound }
    }

    return { success: false, code: 'STAFF_DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const getStaffById = async (id, payload = {}) => {
  const context = await getActionContext(payload, STAFF_READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const staffId = normalizeId(id)

  if (!staffId) return { success: false, code: 'INVALID_STAFF', error: context.translations.messages.notFound }

  try {
    const staff = await prisma.hrmstaff.findUnique({
      where: { id: staffId },
      select: {
        ...staffListSelect,
        contracts: {
          select: {
            id: true,
            contract_number: true,
            start_date: true,
            end_date: true,
            annual_leave_days: true,
            base_salary: true,
            salary_currency: true,
            salary_exchange_rate: true,
            compensation_type: true,
            project_pay_type: true,
            project_pay_value: true,
            project_pay_trigger: true,
            document_url: true,
            content_html: true,
            contract_type: { select: { id: true, label: true, value: true } },
            status: { select: { id: true, label: true, value: true } }
          },
          orderBy: { start_date: 'desc' }
        },
        leaves: {
          where: {
            status: { is: { value: 'APPROVED' } },
            leave_type: { is: { leave_behavior: 'PAID_BALANCE' } }
          },
          select: { start_date: true, end_date: true, total_days: true }
        },
        documents: {
          select: {
            id: true,
            name: true,
            original_name: true,
            url: true,
            mime_type: true,
            file_size: true,
            created_at: true,
            updated_at: true
          },
          orderBy: { created_at: 'desc' }
        }
      }
    })

    if (!staff) return { success: false, code: 'STAFF_NOT_FOUND', error: context.translations.messages.notFound }

    const normalizedStaff = redactStaffForViewer(normalizeStaff(staff), context.session)

    if (!hasPermission(context.session, 'hrm_staff_contracts:read')) normalizedStaff.contracts = []
    if (!hasPermission(context.session, 'hrm_staff_documents:read')) normalizedStaff.documents = []

    return { success: true, data: normalizedStaff }
  } catch {
    return { success: false, code: 'STAFF_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

const STAFF_DOCUMENT_URL =
  /^\/api\/uploads\/staff-documents\/[a-zA-Z0-9_-]+\.(?:avif|bmp|gif|jpe?g|pdf|png|txt|webp|docx)$/

const STAFF_DOCUMENT_MIME_TYPES = new Set([
  'image/avif',
  'image/bmp',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain'
])

export const getStaffDocuments = async (staffIdValue, payload = {}) => {
  const context = await getActionContext(payload, ['hrm_staff_documents:read'])

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const staffId = normalizeId(staffIdValue)

  if (!staffId) return { success: false, code: 'INVALID_STAFF', error: context.translations.messages.notFound }

  try {
    const staff = await prisma.hrmstaff.findUnique({
      where: { id: staffId },
      select: {
        documents: {
          select: {
            id: true,
            name: true,
            original_name: true,
            url: true,
            mime_type: true,
            file_size: true,
            created_at: true,
            updated_at: true
          },
          orderBy: { created_at: 'desc' }
        }
      }
    })

    if (!staff) return { success: false, code: 'STAFF_NOT_FOUND', error: context.translations.messages.notFound }

    return {
      success: true,
      data: staff.documents.map(document => ({
        ...document,
        created_at: document.created_at.toISOString(),
        updated_at: document.updated_at.toISOString()
      }))
    }
  } catch {
    return { success: false, code: 'DOCUMENT_LOAD_FAILED', error: context.translations.documents.operationFailed }
  }
}

const normalizeDocumentInput = payload => {
  const name = typeof payload?.name === 'string' ? payload.name.trim() : ''
  const originalName = typeof payload?.original_name === 'string' ? payload.original_name.trim() : ''
  const url = typeof payload?.url === 'string' ? payload.url.trim() : ''
  const mimeType = typeof payload?.mime_type === 'string' ? payload.mime_type.trim() : ''
  const fileSize = Number(payload?.file_size)

  if (
    !name ||
    !originalName ||
    name.length > 191 ||
    originalName.length > 191 ||
    !STAFF_DOCUMENT_URL.test(url) ||
    !STAFF_DOCUMENT_MIME_TYPES.has(mimeType) ||
    !Number.isInteger(fileSize) ||
    fileSize < 1 ||
    fileSize > 8 * 1024 * 1024
  ) {
    return null
  }

  return { name, original_name: originalName, url, mime_type: mimeType, file_size: fileSize }
}

export const addStaffDocument = async (staffIdValue, payload = {}) => {
  const context = await getActionContext(payload, STAFF_DOCUMENT_MANAGE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const staffId = normalizeId(staffIdValue)
  const document = normalizeDocumentInput(payload)

  if (!staffId || !document)
    return { success: false, code: 'INVALID_DOCUMENT', error: context.translations.documents.invalidDocument }

  try {
    const created = await prisma.$transaction(async transaction => {
      const staff = await transaction.hrmstaff.findUnique({
        where: { id: staffId },
        select: { id: true, first_name: true, last_name: true }
      })

      if (!staff) return null

      const staffDocument = await transaction.hrmstaffdocument.create({ data: { ...document, staff_id: staffId } })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'HRM_STAFF_DOCUMENT_ADDED',
          module: 'HRM',
          details: {
            staffId,
            staffName: `${staff.first_name} ${staff.last_name}`.trim(),
            documentId: staffDocument.id,
            name: document.name
          }
        }
      })

      return staffDocument
    })

    if (!created) return { success: false, code: 'STAFF_NOT_FOUND', error: context.translations.messages.notFound }

    revalidateStaffPage()

    return {
      success: true,
      data: { ...created, created_at: created.created_at.toISOString(), updated_at: created.updated_at.toISOString() },
      message: context.translations.documents.uploaded
    }
  } catch (error) {
    if (error?.code === 'P2002')
      return { success: false, code: 'DOCUMENT_EXISTS', error: context.translations.documents.documentExists }

    return { success: false, code: 'DOCUMENT_CREATE_FAILED', error: context.translations.documents.operationFailed }
  }
}

export const deleteStaffDocument = async (staffIdValue, documentIdValue, payload = {}) => {
  const context = await getActionContext(payload, STAFF_DOCUMENT_MANAGE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const staffId = normalizeId(staffIdValue)
  const documentId = normalizeId(documentIdValue)

  if (!staffId || !documentId)
    return { success: false, code: 'INVALID_DOCUMENT', error: context.translations.documents.invalidDocument }

  try {
    const deleted = await prisma.$transaction(async transaction => {
      const document = await transaction.hrmstaffdocument.findFirst({
        where: { id: documentId, staff_id: staffId },
        select: { id: true, name: true, staff: { select: { first_name: true, last_name: true } } }
      })

      if (!document) return null

      await transaction.hrmstaffdocument.delete({ where: { id: documentId } })
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'HRM_STAFF_DOCUMENT_DELETED',
          module: 'HRM',
          details: {
            staffId,
            staffName: `${document.staff.first_name} ${document.staff.last_name}`.trim(),
            documentId,
            name: document.name
          }
        }
      })

      return document
    })

    if (!deleted) return { success: false, code: 'DOCUMENT_NOT_FOUND', error: context.translations.documents.notFound }

    revalidateStaffPage()

    return { success: true, message: context.translations.documents.deleted }
  } catch {
    return { success: false, code: 'DOCUMENT_DELETE_FAILED', error: context.translations.documents.operationFailed }
  }
}
