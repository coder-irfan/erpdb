import 'server-only'

import en from '@/data/dictionaries/en.json'
import fa from '@/data/dictionaries/fa.json'
import ps from '@/data/dictionaries/ps.json'
import { prisma } from '@/libs/prisma'
import { isAfghanistanWorkingDay } from '@/utils/payrollCalendar'
import { getDateKeyInTimeZone, toUtcDateOnly } from '@/utils/utcDate'

const DAY = 24 * 60 * 60 * 1000
const CLOSED_CONTRACTS = ['EXPIRED', 'TERMINATED', 'CANCELLED', 'COMPLETED']
const CLOSED_WORK = ['COMPLETED', 'DONE', 'CANCELLED']
const CONTRACT_REMINDER_STAGES = [1, 7, 15, 30]
const LIABILITY_PAYMENT_REMINDER_DAYS = [7, 3, 0]

const SYSTEM_FAILURE_ALERT_KEYS = {
  USER_INVITATION_EMAIL_FAILED: 'invitationEmailFailed',
  SUPPORT_TICKET_EMAIL_FAILED: 'supportEmailFailed'
}

const expiry = (days = 45) => new Date(Date.now() + days * DAY)
const dayStamp = value => new Date(value).toISOString().slice(0, 10)

const eventStamp = value =>
  new Date(value)
    .toISOString()
    .replace(/[-:.TZ]/g, '')
    .slice(0, 14)

const fullName = staff => [staff?.first_name, staff?.last_name].filter(Boolean).join(' ')

const ROLE_GROUPS = {
  admins: ['system_owner', 'super_admin', 'admin'],
  contracts: ['system_owner', 'super_admin', 'admin', 'hr_manager', 'legal_manager', 'contracts_manager'],
  crm: ['system_owner', 'super_admin', 'admin', 'sales_manager'],
  finance: ['system_owner', 'super_admin', 'admin', 'finance_manager', 'accountant'],
  financeApprovers: ['system_owner', 'super_admin', 'admin', 'finance_manager'],
  hrm: ['system_owner', 'super_admin', 'admin', 'hr_manager'],
  inventory: ['system_owner', 'super_admin', 'admin', 'operations_manager', 'inventory_manager'],
  projects: ['system_owner', 'super_admin', 'admin', 'project_manager'],
  support: ['system_owner', 'super_admin', 'admin', 'support_manager', 'support_agent']
}

const SYNC_PREFIXES = [
  'contract-expiry:',
  'staff-contract-expiry:',
  'task-due:',
  'task-overdue:',
  'project-due:',
  'project-overdue:',
  'invoice-due:',
  'invoice-overdue:',
  'salary-pending:',
  'income-reminder:',
  'expense-pending:',
  'inventory-stock:',
  'asset-handover-pending:',
  'crm-follow-up:',
  'crm-activity-overdue:',
  'leave-pending:',
  'loan-installment-overdue:',
  'liability-payment-upcoming:',
  'liability-payment-due:',
  'liability-payment-overdue:',
  'user-activation-pending:'
]

const roleIdsFor = (roleMap, names) => names.map(name => roleMap.get(name)).filter(Boolean)

const ALERT_DICTIONARIES = {
  en: en.notifications.alerts,
  fa: fa.notifications.alerts,
  ps: ps.notifications.alerts
}

const interpolate = (template, values) =>
  Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, value), template)

const translated = (key, values = {}) =>
  Object.fromEntries(
    Object.entries(ALERT_DICTIONARIES).map(([locale, dictionary]) => {
      const template = key.split('.').reduce((value, segment) => value[segment], dictionary)

      return [locale, interpolate(template, values)]
    })
  )

const makeNotification = ({
  key,
  category,
  priority,
  title,
  description,
  actionUrl,
  entityType,
  entityId,
  roles = [],
  userId = null,
  expiresAt = expiry()
}) => ({
  key,
  category,
  priority,
  title,
  description,
  actionUrl,
  entityType,
  entityId,
  roles,
  userId,
  expiresAt
})

export const createActionableNotification = async (input, client = prisma) => {
  if (!input?.key || (!input.userId && !(input.roles || []).length)) return null

  const notification = await client.notification.upsert({
    where: { dedupe_key: input.key },
    create: {
      dedupe_key: input.key,
      category: input.category,
      priority: input.priority || 'INFO',
      title_en: input.title.en,
      title_fa: input.title.fa,
      title_ps: input.title.ps,
      description_en: input.description.en,
      description_fa: input.description.fa,
      description_ps: input.description.ps,
      action_url: input.actionUrl || null,
      entity_type: input.entityType || null,
      entity_id: input.entityId || null,
      target_user_id: input.userId || null,
      expires_at: input.expiresAt || null
    },
    update: {
      priority: input.priority || 'INFO',
      title_en: input.title.en,
      title_fa: input.title.fa,
      title_ps: input.title.ps,
      description_en: input.description.en,
      description_fa: input.description.fa,
      description_ps: input.description.ps,
      action_url: input.actionUrl || null,
      expires_at: input.expiresAt || null
    },
    select: { id: true }
  })

  if (input.roles?.length) {
    await client.notificationrole.createMany({
      data: input.roles.map(roleId => ({ notification_id: notification.id, role_id: roleId })),
      skipDuplicates: true
    })
  }

  return notification
}

export const recordScheduledJobFailure = async ({ source, error }) => {
  const normalizedSource = String(source || 'UNKNOWN')
    .replaceAll(/[^A-Z0-9_]/gi, '_')
    .toUpperCase()

  const message =
    error instanceof Error ? error.message.slice(0, 1000) : String(error || 'Unknown error').slice(0, 1000)

  try {
    const [audit, superAdminRoles] = await prisma.$transaction(async transaction => {
      const createdAudit = await transaction.auditlog.create({
        data: {
          action: `${normalizedSource}_CRON_FAILED`,
          module: 'SYSTEM',
          details: { source: normalizedSource, message }
        },
        select: { id: true }
      })

      const roles = await transaction.role.findMany({
        where: { name: { in: ['system_owner', 'super_admin'] }, is_active: true },
        select: { id: true }
      })

      return [createdAudit, roles]
    })

    if (superAdminRoles.length === 0) return null

    return createActionableNotification({
      key: `scheduled-job-failure:${normalizedSource}:${audit.id}`,
      category: 'SYSTEM',
      priority: 'CRITICAL',
      title: translated('scheduledJobFailed.title'),
      description: translated('scheduledJobFailed.description', { source: normalizedSource }),
      actionUrl: '/setup/audit-logs',
      entityType: 'AUDIT_LOG',
      entityId: audit.id,
      roles: superAdminRoles.map(role => role.id),
      expiresAt: expiry(30)
    })
  } catch {
    return null
  }
}

const contractPriority = days => (days <= 7 ? 'CRITICAL' : days <= 15 ? 'URGENT' : 'WARNING')
const contractStage = days => CONTRACT_REMINDER_STAGES.find(stage => days <= stage) || 30
const safeDetails = value => (value && typeof value === 'object' && !Array.isArray(value) ? value : {})
const unique = values => [...new Set(values.filter(Boolean))]

export const syncActionableNotifications = async () => {
  const now = new Date()
  const today = toUtcDateOnly(getDateKeyInTimeZone('Asia/Kabul'))
  const endOfToday = new Date(today.getTime() + DAY - 1)
  const inThreeDays = new Date(today.getTime() + 3 * DAY)
  const inSevenDays = new Date(today.getTime() + 7 * DAY)
  const inThirtyDays = new Date(today.getTime() + 30 * DAY)
  const inThirtyOneDays = new Date(today.getTime() + 31 * DAY)
  const recent = new Date(now.getTime() - 30 * DAY)
  const yesterday = new Date(today.getTime() - DAY)

  const [
    roles,
    contracts,
    staffContracts,
    tasks,
    projects,
    invoices,
    salaries,
    incomes,
    expenses,
    inventory,
    leads,
    crmActivities,
    pendingLeaves,
    liabilityPaymentSchedules,
    overdueStaffLoanInstallments,
    pendingUsers,
    pendingHandovers
  ] = await Promise.all([
    prisma.role.findMany({ where: { is_active: true }, select: { id: true, name: true } }),
    prisma.contract.findMany({
      where: {
        end_date: { gt: today, lte: inThirtyOneDays },
        status: { is: { value: { notIn: CLOSED_CONTRACTS } } }
      },
      take: 200,
      select: { id: true, contract_number: true, title: true, end_date: true }
    }),
    prisma.hrmstaffcontract.findMany({
      where: {
        end_date: { gte: today, lte: inThirtyDays },
        status: { is: { value: { notIn: CLOSED_CONTRACTS } } }
      },
      take: 200,
      select: {
        id: true,
        contract_number: true,
        end_date: true,
        staff: { select: { first_name: true, last_name: true, user_id: true } }
      }
    }),
    prisma.task.findMany({
      where: {
        OR: [
          { due_date: { lt: today }, status: { is: { value: { notIn: CLOSED_WORK } } } },
          { due_date: { gte: today, lte: inThreeDays }, status: { is: { value: { notIn: CLOSED_WORK } } } },
          { updated_at: { gte: recent }, status: { is: { value: { in: ['COMPLETED', 'DONE', 'BLOCKED'] } } } }
        ]
      },
      take: 300,
      select: {
        id: true,
        title: true,
        due_date: true,
        updated_at: true,
        status: { select: { value: true } },
        assignees: { select: { staff: { select: { user_id: true } } } },
        project: { select: { project_code: true, project_manager: { select: { user_id: true } } } }
      }
    }),
    prisma.project.findMany({
      where: {
        OR: [
          { end_date: { lt: today }, status: { is: { value: { notIn: CLOSED_WORK } } } },
          { end_date: { gte: today, lte: inSevenDays }, status: { is: { value: { notIn: CLOSED_WORK } } } },
          { updated_at: { gte: recent }, status: { is: { value: { in: ['COMPLETED', 'DONE', 'BLOCKED'] } } } }
        ]
      },
      take: 200,
      select: {
        id: true,
        project_code: true,
        title: true,
        end_date: true,
        updated_at: true,
        status: { select: { value: true } },
        project_manager: { select: { user_id: true } },
        members: { select: { staff: { select: { user_id: true } } } }
      }
    }),
    prisma.contractinvoice.findMany({
      where: {
        due_date: { lte: inSevenDays },
        remaining_balance: { gt: 0 },
        status: { is: { value: { notIn: ['PAID', 'CANCELLED', 'VOID'] } } }
      },
      take: 200,
      select: { id: true, invoice_number: true, due_date: true }
    }),
    prisma.financesalary.findMany({
      where: { status: 'DRAFT' },
      distinct: ['timesheet_month'],
      take: 36,
      select: { id: true, timesheet_month: true }
    }),
    prisma.financeincome.findMany({
      where: { remind_date: { lte: today }, remind_amount: { gt: 0 }, status: { not: 'PAID' } },
      take: 200,
      select: { id: true, name: true, remind_date: true }
    }),
    prisma.financeexpense.findMany({
      where: { approval_status: 'PENDING_APPROVAL' },
      take: 200,
      select: { id: true, voucher_number: true, vendor_payee: true, updated_at: true }
    }),
    prisma.inventory.findMany({
      orderBy: [{ quantity_in_stock: 'asc' }, { updated_at: 'desc' }],
      take: 500,
      select: { id: true, name: true, sku_code: true, quantity_in_stock: true, reorder_level: true }
    }),
    prisma.crmlead.findMany({
      where: {
        next_follow_up_date: { lte: endOfToday },
        status: { is: { value: { notIn: ['WON', 'LOST', 'CONVERTED'] } } }
      },
      take: 200,
      select: {
        id: true,
        title: true,
        company_name: true,
        next_follow_up_date: true,
        assigned_to: { select: { user_id: true } }
      }
    }),
    prisma.crmactivity.findMany({
      where: { due_date: { lt: today }, is_completed: false },
      take: 200,
      select: {
        id: true,
        title: true,
        due_date: true,
        staff: { select: { user_id: true } },
        lead: { select: { id: true, title: true } },
        client: { select: { id: true, company_name: true } }
      }
    }),
    prisma.hrmstaffleave.findMany({
      where: { status: { is: { value: 'PENDING', category: 'LEAVE_STATUS' } } },
      take: 200,
      select: {
        id: true,
        start_date: true,
        end_date: true,
        created_at: true,
        staff: { select: { first_name: true, last_name: true, user_id: true } }
      }
    }),
    prisma.loanrepaymentschedule.findMany({
      where: {
        due_date: { lte: inSevenDays },
        status: { notIn: ['PAID', 'WAIVED', 'CANCELLED'] },
        loan: { is: { loan_type: 'CORPORATE', status: { is: { value: 'ACTIVE' } } } }
      },
      take: 200,
      select: {
        id: true,
        installment_number: true,
        due_date: true,
        payment_amount: true,
        loan: {
          select: { id: true, loan_number: true, currency: true }
        }
      }
    }),
    prisma.loanrepaymentschedule.findMany({
      where: {
        due_date: { lt: today },
        status: { notIn: ['PAID', 'WAIVED', 'CANCELLED'] },
        loan: { is: { loan_type: 'STAFF' } }
      },
      take: 200,
      select: {
        id: true,
        installment_number: true,
        due_date: true,
        payment_amount: true,
        loan: {
          select: { id: true, loan_number: true, staff: { select: { user_id: true } } }
        }
      }
    }),
    prisma.user.findMany({
      where: { account_status: 'PENDING_ACTIVATION' },
      take: 200,
      select: { id: true, name: true, email: true, created_at: true }
    }),
    prisma.assethandover.findMany({
      where: { status: 'PENDING' },
      take: 200,
      select: {
        id: true,
        handover_number: true,
        staff: { select: { first_name: true, last_name: true, user_id: true } }
      }
    })
  ])

  const [
    recentLeaves,
    recentStaffContracts,
    recentSalaries,
    recentExpenses,
    recentTaskAssignments,
    recentTaskComments,
    recentUsers,
    recentAuditEvents,
    attendanceCandidates,
    yesterdayAttendance,
    yesterdayLeaves,
    yesterdayHoliday,
    companySetup,
    failedContractEmails,
    recentLeads,
    recentCorrectedTimeLogs,
    recentHandovers
  ] = await Promise.all([
    prisma.hrmstaffleave.findMany({
      where: { updated_at: { gte: recent } },
      take: 500,
      select: {
        id: true,
        start_date: true,
        updated_at: true,
        status: { select: { value: true } },
        leave_type: { select: { label: true } },
        staff: { select: { first_name: true, last_name: true, user_id: true } }
      }
    }),
    prisma.hrmstaffcontract.findMany({
      where: { updated_at: { gte: recent } },
      take: 500,
      select: {
        id: true,
        contract_number: true,
        end_date: true,
        previous_contract_id: true,
        created_at: true,
        updated_at: true,
        status: { select: { value: true } },
        staff: { select: { first_name: true, last_name: true, user_id: true } }
      }
    }),
    prisma.financesalary.findMany({
      where: { updated_at: { gte: recent } },
      take: 500,
      select: {
        id: true,
        timesheet_month: true,
        status: true,
        created_at: true,
        updated_at: true,
        staff: { select: { user_id: true } }
      }
    }),
    prisma.financeexpense.findMany({
      where: { updated_at: { gte: recent }, payroll_salary_id: null },
      take: 500,
      select: {
        id: true,
        voucher_number: true,
        vendor_payee: true,
        approval_status: true,
        created_at: true,
        updated_at: true,
        spent_by: { select: { user_id: true } }
      }
    }),
    prisma.taskassignee.findMany({
      where: { assigned_at: { gte: recent } },
      take: 500,
      select: {
        id: true,
        assigned_at: true,
        staff: { select: { user_id: true } },
        task: {
          select: {
            id: true,
            title: true,
            created_by: { select: { user_id: true } },
            project: { select: { project_manager: { select: { user_id: true } } } }
          }
        }
      }
    }),
    prisma.taskcomment.findMany({
      where: { created_at: { gte: recent } },
      take: 500,
      select: {
        id: true,
        created_at: true,
        author: { select: { first_name: true, last_name: true, user_id: true } },
        task: {
          select: {
            id: true,
            title: true,
            created_by: { select: { user_id: true } },
            assignees: { select: { staff: { select: { user_id: true } } } },
            project: { select: { project_manager: { select: { user_id: true } } } }
          }
        }
      }
    }),
    prisma.user.findMany({
      where: { updated_at: { gte: recent } },
      take: 500,
      select: {
        id: true,
        name: true,
        email: true,
        account_status: true,
        updated_at: true,
        roles: { select: { display_name: true } }
      }
    }),
    prisma.auditlog.findMany({
      where: { created_at: { gte: recent } },
      orderBy: { created_at: 'desc' },
      take: 1000,
      select: { id: true, user_id: true, action: true, module: true, details: true, created_at: true }
    }),
    prisma.hrmstaff.findMany({
      where: {
        status: 'ACTIVE',
        user_id: { not: null },
        join_date: { lte: yesterday },
        OR: [{ termination_date: null }, { termination_date: { gte: yesterday } }],
        contracts: {
          some: {
            start_date: { lte: yesterday },
            OR: [{ end_date: null }, { end_date: { gte: yesterday } }],
            status: { is: { value: 'ACTIVE' } }
          }
        }
      },
      take: 500,
      select: { id: true, first_name: true, last_name: true, user_id: true }
    }),
    prisma.hrmstafftimesheet.findMany({
      where: { date: yesterday },
      take: 500,
      select: {
        id: true,
        staff_id: true,
        status: true,
        check_in_time: true,
        leave_id: true,
        staff: { select: { first_name: true, last_name: true, user_id: true } }
      }
    }),
    prisma.hrmstaffleave.findMany({
      where: {
        start_date: { lte: yesterday },
        end_date: { gte: yesterday },
        status: { is: { value: 'APPROVED' } }
      },
      take: 500,
      select: { staff_id: true }
    }),
    prisma.companyholiday.findFirst({
      where: { is_active: true, date: { lte: yesterday }, end_date: { gte: yesterday } },
      select: { date: true }
    }),
    prisma.setup.findUnique({ where: { scope: 'GLOBAL' }, select: { default_work_start: true } }),
    prisma.contractnotification.findMany({
      where: { status: 'FAILED', sent_at: { gte: recent } },
      take: 200,
      select: {
        id: true,
        recipient_email: true,
        reminder_type: true,
        sent_at: true,
        contract: { select: { id: true, contract_number: true } }
      }
    }),
    prisma.crmlead.findMany({
      where: { updated_at: { gte: recent }, assigned_to_id: { not: null } },
      take: 500,
      select: {
        id: true,
        title: true,
        company_name: true,
        assigned_to_id: true,
        assigned_to: { select: { user_id: true } }
      }
    }),
    prisma.tasktimesheet.findMany({
      where: { updated_at: { gte: recent }, correction_reason: { not: null } },
      take: 500,
      select: {
        id: true,
        is_reversed: true,
        staff: { select: { user_id: true } },
        task: { select: { id: true, title: true } }
      }
    }),
    prisma.assethandover.findMany({
      where: { updated_at: { gte: recent }, status: { in: ['APPROVED', 'PARTIALLY_REVERSED', 'REVERSED'] } },
      take: 500,
      select: {
        id: true,
        handover_number: true,
        status: true,
        staff: { select: { first_name: true, last_name: true, user_id: true } }
      }
    })
  ])

  const roleMap = new Map(roles.map(role => [role.name, role.id]))
  const records = []
  const activeByPrefix = new Map(SYNC_PREFIXES.map(prefix => [prefix, []]))

  const track = (prefix, record) => {
    records.push(record)
    if (!activeByPrefix.has(prefix)) activeByPrefix.set(prefix, [])
    activeByPrefix.get(prefix).push(record.key)
  }

  contracts.forEach(contract => {
    const days = Math.max(0, Math.ceil((contract.end_date - today) / DAY))

    track(
      'contract-expiry:',
      makeNotification({
        key: `contract-expiry:${contract.id}:${dayStamp(today)}`,
        category: 'CONTRACT',
        priority: contractPriority(days),
        title: translated('contractExpiring.title'),
        description: translated('contractExpiring.description', {
          number: contract.contract_number,
          title: contract.title,
          days
        }),
        actionUrl: `/contracts?contract=${contract.id}`,
        entityType: 'CONTRACT',
        entityId: contract.id,
        roles: roleIdsFor(roleMap, ROLE_GROUPS.contracts),
        expiresAt: new Date(contract.end_date.getTime() + DAY)
      })
    )
  })

  staffContracts.forEach(contract => {
    const days = Math.max(0, Math.ceil((contract.end_date - today) / DAY))
    const stage = contractStage(days)
    const employee = fullName(contract.staff)

    const baseRecord = {
      category: 'HRM',
      priority: contractPriority(days),
      title: translated('staffContractExpiring.title'),
      description: translated('staffContractExpiring.description', {
        number: contract.contract_number,
        employee,
        days
      }),
      actionUrl: `/hrm/contracts?contract=${contract.id}`,
      entityType: 'HRM_CONTRACT',
      entityId: contract.id,
      expiresAt: new Date(contract.end_date.getTime() + DAY)
    }

    track(
      'staff-contract-expiry:',
      makeNotification({
        ...baseRecord,
        key: `staff-contract-expiry:${contract.id}:${stage}:hr`,
        roles: roleIdsFor(roleMap, ROLE_GROUPS.hrm)
      })
    )

    if (contract.staff.user_id) {
      track(
        'staff-contract-expiry:',
        makeNotification({
          ...baseRecord,
          key: `staff-contract-expiry:${contract.id}:${stage}:staff`,
          userId: contract.staff.user_id
        })
      )
    }
  })

  const addUserWorkNotification = (record, userIds, activePrefix = null) => {
    ;[...new Set(userIds.filter(Boolean))].forEach(userId => {
      const targeted = { ...record, key: `${record.key}:${userId}`, userId, roles: [] }

      if (activePrefix) track(activePrefix, targeted)
      else records.push(targeted)
    })
  }

  tasks.forEach(task => {
    const isOpen = !CLOSED_WORK.includes(task.status.value)

    const status =
      task.status.value === 'BLOCKED'
        ? 'BLOCKED'
        : task.due_date && task.due_date < today && isOpen
          ? 'OVERDUE'
          : task.due_date && task.due_date <= inThreeDays && isOpen
            ? 'DUE_SOON'
            : task.status.value

    const users = [task.project?.project_manager?.user_id, ...task.assignees.map(item => item.staff.user_id)]
    const persistent = status === 'OVERDUE' || status === 'DUE_SOON'
    const activePrefix = status === 'OVERDUE' ? 'task-overdue:' : status === 'DUE_SOON' ? 'task-due:' : null

    const key = persistent
      ? `${activePrefix}${task.id}`
      : `task-status:${task.id}:${status}:${eventStamp(task.updated_at)}`

    const priority =
      status === 'BLOCKED' || status === 'OVERDUE' ? 'URGENT' : status === 'DUE_SOON' ? 'WARNING' : 'INFO'

    const taskTitleKeys = {
      OVERDUE: 'taskOverdue',
      DUE_SOON: 'taskDueSoon',
      BLOCKED: 'taskBlocked'
    }

    const title = translated(taskTitleKeys[status] || 'taskCompleted')

    addUserWorkNotification(
      makeNotification({
        key,
        category: 'TASK',
        priority,
        title,
        description: translated('taskDescription', { title: task.title, project: task.project?.project_code || '' }),
        actionUrl: `/tasks?task=${task.id}`,
        entityType: 'TASK',
        entityId: task.id,
        expiresAt: persistent ? expiry(7) : expiry(30)
      }),
      users,
      activePrefix
    )

    if (status === 'OVERDUE' || status === 'BLOCKED') {
      const adminRecord = makeNotification({
        key: `${key}:admins`,
        category: 'TASK',
        priority: 'URGENT',
        title,
        description: translated('taskDescription', { title: task.title, project: task.project?.project_code || '' }),
        actionUrl: `/tasks?task=${task.id}`,
        entityType: 'TASK',
        entityId: task.id,
        roles: roleIdsFor(roleMap, ROLE_GROUPS.admins),
        expiresAt: persistent ? expiry(7) : expiry(30)
      })

      if (activePrefix) track(activePrefix, adminRecord)
      else records.push(adminRecord)
    }
  })

  projects.forEach(project => {
    const isOpen = !CLOSED_WORK.includes(project.status.value)

    const status =
      project.status.value === 'BLOCKED'
        ? 'BLOCKED'
        : project.end_date < today && isOpen
          ? 'OVERDUE'
          : project.end_date <= inSevenDays && isOpen
            ? 'DUE_SOON'
            : project.status.value

    const users = [project.project_manager?.user_id, ...project.members.map(item => item.staff.user_id)]
    const persistent = status === 'OVERDUE' || status === 'DUE_SOON'
    const activePrefix = status === 'OVERDUE' ? 'project-overdue:' : status === 'DUE_SOON' ? 'project-due:' : null

    const key = persistent
      ? `${activePrefix}${project.id}`
      : `project-status:${project.id}:${status}:${eventStamp(project.updated_at)}`

    const projectTitleKeys = {
      OVERDUE: 'projectOverdue',
      DUE_SOON: 'projectDueSoon',
      BLOCKED: 'projectBlocked'
    }

    const title = translated(projectTitleKeys[status] || 'projectCompleted')

    addUserWorkNotification(
      makeNotification({
        key,
        category: 'PROJECT',
        priority: status === 'COMPLETED' || status === 'DONE' ? 'INFO' : status === 'DUE_SOON' ? 'WARNING' : 'URGENT',
        title,
        description: translated('projectDescription', { code: project.project_code, title: project.title }),
        actionUrl: `/projects?project=${project.id}`,
        entityType: 'PROJECT',
        entityId: project.id,
        expiresAt: persistent ? expiry(7) : expiry(30)
      }),
      users,
      activePrefix
    )

    if (status === 'OVERDUE' || status === 'BLOCKED') {
      const adminRecord = makeNotification({
        key: `${key}:admins`,
        category: 'PROJECT',
        priority: 'URGENT',
        title,
        description: translated('projectDescription', { code: project.project_code, title: project.title }),
        actionUrl: `/projects?project=${project.id}`,
        entityType: 'PROJECT',
        entityId: project.id,
        roles: roleIdsFor(roleMap, ROLE_GROUPS.admins),
        expiresAt: persistent ? expiry(7) : expiry(30)
      })

      if (activePrefix) track(activePrefix, adminRecord)
      else records.push(adminRecord)
    }
  })

  const financeRoles = roleIdsFor(roleMap, ROLE_GROUPS.finance)
  const financeApproverRoles = roleIdsFor(roleMap, ROLE_GROUPS.financeApprovers)

  invoices.forEach(invoice => {
    const overdue = invoice.due_date < today
    const prefix = overdue ? 'invoice-overdue:' : 'invoice-due:'

    const invoiceKey = overdue ? 'invoiceOverdue' : 'invoiceDueSoon'
    const title = translated(`${invoiceKey}.title`)
    const description = translated(`${invoiceKey}.description`, { number: invoice.invoice_number })

    track(
      prefix,
      makeNotification({
        key: `${prefix}${invoice.id}`,
        category: 'FINANCE',
        priority: overdue ? 'URGENT' : 'WARNING',
        title,
        description,
        actionUrl: `/contracts/invoices?invoice=${invoice.id}`,
        entityType: 'INVOICE',
        entityId: invoice.id,
        roles: financeRoles,
        expiresAt: expiry(14)
      })
    )
  })

  salaries.forEach(salary =>
    track(
      'salary-pending:',
      makeNotification({
        key: `salary-pending:${salary.timesheet_month}`,
        category: 'PAYROLL',
        priority: 'WARNING',
        title: translated('salaryPending.title'),
        description: translated('salaryPending.description', { month: salary.timesheet_month }),
        actionUrl: '/finance/salary',
        entityType: 'SALARY_BATCH',
        entityId: salary.timesheet_month,
        roles: financeRoles,
        expiresAt: expiry(14)
      })
    )
  )

  incomes.forEach(income =>
    track(
      'income-reminder:',
      makeNotification({
        key: `income-reminder:${income.id}:${dayStamp(income.remind_date)}`,
        category: 'FINANCE',
        priority: 'WARNING',
        title: translated('incomeReminder'),
        description: translated('value', { value: income.name }),
        actionUrl: `/finance/income?income=${income.id}`,
        entityType: 'INCOME',
        entityId: income.id,
        roles: financeRoles,
        expiresAt: expiry(14)
      })
    )
  )

  expenses.forEach(expense =>
    track(
      'expense-pending:',
      makeNotification({
        key: `expense-pending:${expense.id}`,
        category: 'FINANCE',
        priority: 'WARNING',
        title: translated('expensePending'),
        description: translated('value', { value: expense.voucher_number || expense.vendor_payee }),
        actionUrl: `/finance/expenses?expense=${expense.id}`,
        entityType: 'EXPENSE',
        entityId: expense.id,
        roles: financeApproverRoles,
        expiresAt: expiry(14)
      })
    )
  )

  const inventoryRoles = roleIdsFor(roleMap, ROLE_GROUPS.inventory)

  inventory
    .filter(item => item.quantity_in_stock <= item.reorder_level)
    .forEach(item => {
      const out = item.quantity_in_stock === 0

      track(
        'inventory-stock:',
        makeNotification({
          key: `inventory-stock:${item.id}:${out ? 'out' : 'low'}`,
          category: 'INVENTORY',
          priority: out ? 'URGENT' : 'WARNING',
          title: translated(out ? 'inventoryOut' : 'inventoryLow'),
          description: translated('inventoryDescription', {
            code: item.sku_code,
            name: item.name,
            quantity: item.quantity_in_stock,
            level: item.reorder_level
          }),
          actionUrl: `/finance/inventory?item=${item.id}`,
          entityType: 'INVENTORY',
          entityId: item.id,
          roles: inventoryRoles,
          expiresAt: expiry(7)
        })
      )
    })

  pendingHandovers.forEach(handover => {
    track(
      'asset-handover-pending:',
      makeNotification({
        key: `asset-handover-pending:${handover.id}`,
        category: 'INVENTORY',
        priority: 'WARNING',
        title: translated('assetHandoverPending.title'),
        description: translated('assetHandover.description', {
          number: handover.handover_number,
          employee: fullName(handover.staff)
        }),
        actionUrl: `/finance?tab=inventory&handover=${handover.id}`,
        entityType: 'ASSET_HANDOVER',
        entityId: handover.id,
        roles: inventoryRoles,
        expiresAt: expiry(14)
      })
    )
  })

  const crmRoles = roleIdsFor(roleMap, ROLE_GROUPS.crm)

  leads.forEach(lead => {
    const label = lead.company_name || lead.title

    const record = makeNotification({
      key: `crm-follow-up:${lead.id}:roles`,
      category: 'CRM',
      priority: lead.next_follow_up_date < today ? 'URGENT' : 'WARNING',
      title: translated('leadFollowUp'),
      description: translated('value', { value: label }),
      actionUrl: `/crm/leads?lead=${lead.id}`,
      entityType: 'CRM_LEAD',
      entityId: lead.id,
      roles: crmRoles,
      expiresAt: expiry(14)
    })

    track('crm-follow-up:', record)
    addUserWorkNotification(
      { ...record, key: `crm-follow-up:${lead.id}` },
      [lead.assigned_to?.user_id],
      'crm-follow-up:'
    )
  })

  crmActivities.forEach(activity => {
    const relatedName = activity.lead?.title || activity.client?.company_name || activity.title

    const actionUrl = activity.lead?.id
      ? `/crm/leads?lead=${activity.lead.id}`
      : activity.client?.id
        ? `/crm/clients?client=${activity.client.id}`
        : '/crm/leads'

    const record = makeNotification({
      key: `crm-activity-overdue:${activity.id}:roles`,
      category: 'CRM',
      priority: 'URGENT',
      title: translated('crmActivityOverdue'),
      description: translated('crmActivityDescription', { title: activity.title, related: relatedName }),
      actionUrl,
      entityType: 'CRM_ACTIVITY',
      entityId: activity.id,
      roles: crmRoles,
      expiresAt: expiry(14)
    })

    track('crm-activity-overdue:', record)
    addUserWorkNotification(
      { ...record, key: `crm-activity-overdue:${activity.id}` },
      [activity.staff.user_id],
      'crm-activity-overdue:'
    )
  })

  const hrRoles = roleIdsFor(roleMap, ROLE_GROUPS.hrm)

  pendingLeaves.forEach(leave => {
    const employee = fullName(leave.staff)
    const imminent = leave.start_date <= inThreeDays

    track(
      'leave-pending:',
      makeNotification({
        key: `leave-pending:${leave.id}`,
        category: 'HRM',
        priority: imminent ? 'URGENT' : 'WARNING',
        title: translated('leavePending.title'),
        description: translated('leavePending.description', { employee, date: dayStamp(leave.start_date) }),
        actionUrl: `/hrm/leaves?leave=${leave.id}`,
        entityType: 'HRM_LEAVE',
        entityId: leave.id,
        roles: hrRoles,
        expiresAt: expiry(14)
      })
    )
  })

  liabilityPaymentSchedules.forEach(installment => {
    const daysUntilDue = Math.round((installment.due_date.getTime() - today.getTime()) / DAY)
    const isOverdue = daysUntilDue < 0

    if (!isOverdue && !LIABILITY_PAYMENT_REMINDER_DAYS.includes(daysUntilDue)) return

    const amount = `${installment.payment_amount.toString()} ${installment.loan.currency}`
    const date = dayStamp(installment.due_date)

    const reminder = isOverdue
      ? {
          prefix: 'liability-payment-overdue:',
          key: 'liabilityPaymentOverdue',
          priority: 'URGENT',
          expiresAt: expiry(30)
        }
      : daysUntilDue === 0
        ? {
            prefix: 'liability-payment-due:',
            key: 'liabilityPaymentDueToday',
            priority: 'URGENT',
            expiresAt: expiry(14)
          }
        : {
            prefix: 'liability-payment-upcoming:',
            key: 'liabilityPaymentDueSoon',
            priority: 'WARNING',
            expiresAt: new Date(installment.due_date.getTime() + DAY)
          }

    track(
      reminder.prefix,
      makeNotification({
        key: `${reminder.prefix}${installment.id}:${daysUntilDue < 0 ? 'overdue' : daysUntilDue}`,
        category: 'FINANCE',
        priority: reminder.priority,
        title: translated(`${reminder.key}.title`),
        description: translated(`${reminder.key}.description`, {
          number: installment.loan.loan_number,
          installment: installment.installment_number,
          amount,
          date
        }),
        actionUrl: `/finance/loans?loan=${installment.loan.id}`,
        entityType: 'LOAN_INSTALLMENT',
        entityId: installment.id,
        roles: financeRoles,
        expiresAt: reminder.expiresAt
      })
    )
  })

  overdueStaffLoanInstallments.forEach(installment => {
    const amount = installment.payment_amount.toString()

    const record = makeNotification({
      key: `loan-installment-overdue:${installment.id}`,
      category: 'FINANCE',
      priority: 'URGENT',
      title: translated('loanInstallmentOverdue.title'),
      description: translated('loanInstallmentOverdue.description', {
        number: installment.loan.loan_number,
        installment: installment.installment_number,
        amount
      }),
      actionUrl: `/finance/loans?loan=${installment.loan.id}`,
      entityType: 'LOAN_INSTALLMENT',
      entityId: installment.id,
      roles: financeRoles,
      expiresAt: expiry(30)
    })

    track('loan-installment-overdue:', record)
    addUserWorkNotification(record, [installment.loan.staff?.user_id], 'loan-installment-overdue:')
  })

  const adminRoles = roleIdsFor(roleMap, ROLE_GROUPS.admins)

  pendingUsers.forEach(user =>
    track(
      'user-activation-pending:',
      makeNotification({
        key: `user-activation-pending:${user.id}`,
        category: 'SYSTEM',
        priority: now.getTime() - user.created_at.getTime() >= 2 * DAY ? 'URGENT' : 'WARNING',
        title: translated('userActivationPending'),
        description: translated('value', { value: user.name || user.email || user.id }),
        actionUrl: '/options/roles-permissions',
        entityType: 'USER',
        entityId: user.id,
        roles: adminRoles,
        expiresAt: expiry(30)
      })
    )
  )

  const pushUserEvent = (key, userId, values) => {
    if (!userId) return
    records.push(makeNotification({ key: `${key}:user:${userId}`, userId, expiresAt: expiry(30), ...values }))
  }

  const pushRoleEvent = (key, roleNames, values) => {
    const targetRoles = roleIdsFor(roleMap, roleNames)

    if (targetRoles.length === 0) return
    records.push(makeNotification({ key: `${key}:roles`, roles: targetRoles, expiresAt: expiry(30), ...values }))
  }

  recentHandovers.forEach(handover => {
    if (!handover.staff.user_id) return

    const returned = ['PARTIALLY_REVERSED', 'REVERSED'].includes(handover.status)

    pushUserEvent(`asset-handover-event:${handover.id}:${handover.status}`, handover.staff.user_id, {
      category: 'INVENTORY',
      priority: 'INFO',
      title: translated(returned ? 'assetHandoverReturned.title' : 'assetHandoverApproved.title'),
      description: translated('assetHandover.description', {
        number: handover.handover_number,
        employee: fullName(handover.staff)
      }),
      actionUrl: `/finance?tab=inventory&handover=${handover.id}`,
      entityType: 'ASSET_HANDOVER',
      entityId: handover.id
    })
  })

  const latestAuditBy = (actions, detailKey) => {
    const result = new Map()

    recentAuditEvents.forEach(event => {
      if (!actions.includes(event.action)) return
      const entityId = safeDetails(event.details)[detailKey]

      if (entityId && !result.has(entityId)) result.set(entityId, event)
    })

    return result
  }

  const leadAssignmentAudits = latestAuditBy(['CRM_LEAD_CREATED', 'CRM_LEAD_UPDATED'], 'leadId')
  const timeLogAudits = latestAuditBy(['TASK_TIME_LOG_CORRECTED', 'TASK_TIME_LOG_REVERSED'], 'timeLogId')

  recentCorrectedTimeLogs.forEach(log => {
    const event = timeLogAudits.get(log.id)

    if (!event || !log.staff.user_id) return

    const eventKey = event.action === 'TASK_TIME_LOG_REVERSED' ? 'timeLogReversed' : 'timeLogCorrected'

    pushUserEvent(`time-log-event:${event.id}`, log.staff.user_id, {
      category: 'TASK',
      priority: 'INFO',
      title: translated(`${eventKey}.title`),
      description: translated('timeLogEvent.description', { task: log.task.title }),
      actionUrl: `/tasks?task=${log.task.id}`,
      entityType: 'TASK_TIME_LOG',
      entityId: log.id
    })
  })

  recentLeads.forEach(lead => {
    const event = leadAssignmentAudits.get(lead.id)
    const details = safeDetails(event?.details)
    const previousAssignee = safeDetails(details.previousValues).assigned_to_id || null
    const nextAssignee = safeDetails(details.newValues).assigned_to_id || lead.assigned_to_id
    const assignmentChanged = event?.action === 'CRM_LEAD_CREATED' || previousAssignee !== nextAssignee

    if (!event || !assignmentChanged || nextAssignee !== lead.assigned_to_id || !lead.assigned_to?.user_id) return

    pushUserEvent(`lead-assigned:${event.id}`, lead.assigned_to.user_id, {
      category: 'CRM',
      priority: 'INFO',
      title: translated('leadAssigned.title'),
      description: translated('leadAssigned.description', { lead: lead.company_name || lead.title }),
      actionUrl: `/crm?tab=leads&lead=${lead.id}`,
      entityType: 'CRM_LEAD',
      entityId: lead.id
    })
  })

  const leaveActionKeys = {
    LEAVE_APPROVED: 'leaveApproved',
    LEAVE_REJECTED: 'leaveRejected',
    LEAVE_APPROVED_CANCELLED: 'leaveCancelled',
    LEAVE_PENDING_CANCELLED: 'leaveCancelled',
    LEAVE_EXPIRED: 'leaveExpired',
    LEAVE_CORRECTED: 'leaveCorrected',
    LEAVE_RETROACTIVE_CORRECTION: 'leaveApproved'
  }

  const leaveAudits = latestAuditBy(Object.keys(leaveActionKeys), 'leaveId')

  recentLeaves.forEach(leave => {
    const event = leaveAudits.get(leave.id)
    const titleKey = event && leaveActionKeys[event.action]

    if (!titleKey || !leave.staff.user_id) return

    pushUserEvent(`leave-event:${event.id}`, leave.staff.user_id, {
      category: 'HRM',
      priority: ['leaveRejected', 'leaveExpired'].includes(titleKey) ? 'WARNING' : 'INFO',
      title: translated(`${titleKey}.title`),
      description: translated('leaveStatus.description', {
        type: leave.leave_type.label,
        date: dayStamp(leave.start_date)
      }),
      actionUrl: `/hrm/leaves?leave=${leave.id}`,
      entityType: 'HRM_LEAVE',
      entityId: leave.id
    })
  })

  const contractActions = ['HRM_CONTRACT_CREATED', 'CONTRACT_RENEWED', 'HRM_CONTRACT_STATUS_UPDATED']
  const contractAudits = latestAuditBy(contractActions, 'contractId')

  const contractEventKey = (contract, event) => {
    if (event?.action === 'CONTRACT_RENEWED') return 'staffContractRenewed'
    if (event?.action === 'HRM_CONTRACT_CREATED') return 'staffContractCreated'
    if (contract.status.value === 'TERMINATED') return 'staffContractTerminated'
    if (contract.status.value === 'EXPIRED') return 'staffContractExpired'
    if (event && contract.status.value === 'ACTIVE') return 'staffContractActivated'

    return null
  }

  recentStaffContracts.forEach(contract => {
    const event = contractAudits.get(contract.id)

    if (!event && contract.status.value !== 'EXPIRED') return

    const eventKey = contractEventKey(contract, event)

    if (!eventKey) return

    const key = `staff-contract-event:${event?.id || `${contract.id}:${contract.status.value}`}`

    const values = {
      category: 'HRM',
      priority: ['staffContractTerminated', 'staffContractExpired'].includes(eventKey) ? 'URGENT' : 'INFO',
      title: translated(`${eventKey}.title`),
      description: translated('staffContractEvent.description', {
        number: contract.contract_number,
        employee: fullName(contract.staff)
      }),
      actionUrl: `/hrm/contracts?contract=${contract.id}`,
      entityType: 'HRM_CONTRACT',
      entityId: contract.id
    }

    pushUserEvent(key, contract.staff.user_id, values)
    pushRoleEvent(key, ROLE_GROUPS.hrm, values)
  })

  const isWorkingYesterday = isAfghanistanWorkingDay(yesterday, yesterdayHoliday ? [yesterdayHoliday.date] : [])

  if (isWorkingYesterday) {
    const recordedStaffIds = new Set(yesterdayAttendance.map(item => item.staff_id))
    const approvedLeaveStaffIds = new Set(yesterdayLeaves.map(item => item.staff_id))

    attendanceCandidates
      .filter(staff => !recordedStaffIds.has(staff.id) && !approvedLeaveStaffIds.has(staff.id))
      .forEach(staff => {
        const key = `attendance-missing:${staff.id}:${dayStamp(yesterday)}`

        const values = {
          category: 'HRM',
          priority: 'WARNING',
          title: translated('attendanceMissing.title'),
          description: translated('attendanceMissing.description', {
            employee: fullName(staff),
            date: dayStamp(yesterday)
          }),
          actionUrl: `/hrm/timesheets?date=${dayStamp(yesterday)}`,
          entityType: 'ATTENDANCE',
          entityId: staff.id,
          expiresAt: expiry(7)
        }

        pushUserEvent(key, staff.user_id, values)
        pushRoleEvent(key, ROLE_GROUPS.hrm, values)
      })

    const scheduledStart = companySetup?.default_work_start || '08:30'

    yesterdayAttendance
      .filter(
        record =>
          record.check_in_time && !record.leave_id && record.check_in_time.toISOString().slice(11, 16) > scheduledStart
      )
      .forEach(record => {
        const key = `attendance-late:${record.id}`

        const values = {
          category: 'HRM',
          priority: 'INFO',
          title: translated('attendanceLate.title'),
          description: translated('attendanceLate.description', {
            employee: fullName(record.staff),
            time: record.check_in_time.toISOString().slice(11, 16)
          }),
          actionUrl: `/hrm/timesheets?date=${dayStamp(yesterday)}`,
          entityType: 'ATTENDANCE',
          entityId: record.id,
          expiresAt: expiry(7)
        }

        pushUserEvent(key, record.staff.user_id, values)
        pushRoleEvent(key, ROLE_GROUPS.hrm, values)
      })
  }

  const salaryTitleKey = {
    DRAFT: 'payslipGenerated',
    FINALIZED: 'payrollFinalized',
    PAID: 'payrollPaid'
  }

  recentSalaries.forEach(salary => {
    const titleKey = salaryTitleKey[salary.status]

    if (!titleKey) return

    const key = `payroll-event:${salary.id}:${salary.status}`

    const values = {
      category: 'PAYROLL',
      priority: salary.status === 'PAID' ? 'INFO' : 'WARNING',
      title: translated(`${titleKey}.title`),
      description: translated('payrollEvent.description', { month: salary.timesheet_month }),
      actionUrl: `/finance/salary?salary=${salary.id}`,
      entityType: 'SALARY',
      entityId: salary.id
    }

    pushUserEvent(key, salary.staff.user_id, values)
    pushRoleEvent(key, ROLE_GROUPS.finance, values)
  })

  const expenseTitleKey = {
    PENDING_APPROVAL: 'expenseSubmitted',
    APPROVED: 'expenseApproved',
    REJECTED: 'expenseRejected',
    PAID: 'expensePaid'
  }

  recentExpenses.forEach(expense => {
    const titleKey = expenseTitleKey[expense.approval_status]

    if (!titleKey) return

    const key = `expense-event:${expense.id}:${expense.approval_status}`

    const values = {
      category: 'FINANCE',
      priority: expense.approval_status === 'REJECTED' ? 'WARNING' : 'INFO',
      title: translated(`${titleKey}.title`),
      description: translated('expenseEvent.description', {
        reference: expense.voucher_number || expense.vendor_payee
      }),
      actionUrl: `/finance/expenses?expense=${expense.id}`,
      entityType: 'EXPENSE',
      entityId: expense.id
    }

    pushUserEvent(key, expense.spent_by?.user_id, values)
    pushRoleEvent(key, ROLE_GROUPS.finance, values)
  })

  recentTaskAssignments.forEach(assignment => {
    const values = {
      category: 'TASK',
      priority: 'INFO',
      title: translated('taskAssigned.title'),
      description: translated('taskAssigned.description', { title: assignment.task.title }),
      actionUrl: `/tasks?task=${assignment.task.id}`,
      entityType: 'TASK',
      entityId: assignment.task.id
    }

    pushUserEvent(`task-assigned:${assignment.id}`, assignment.staff.user_id, values)
    unique([assignment.task.created_by?.user_id, assignment.task.project?.project_manager?.user_id]).forEach(userId =>
      pushUserEvent(`task-assigned-manager:${assignment.id}`, userId, values)
    )
  })

  recentTaskComments.forEach(comment => {
    const author = fullName(comment.author)

    const recipients = unique([
      comment.task.created_by?.user_id,
      comment.task.project?.project_manager?.user_id,
      ...comment.task.assignees.map(item => item.staff.user_id)
    ]).filter(userId => userId !== comment.author.user_id)

    const values = {
      category: 'TASK',
      priority: 'INFO',
      title: translated('taskComment.title'),
      description: translated('taskComment.description', { author, title: comment.task.title }),
      actionUrl: `/tasks?task=${comment.task.id}`,
      entityType: 'TASK_COMMENT',
      entityId: comment.id
    }

    recipients.forEach(userId => pushUserEvent(`task-comment:${comment.id}`, userId, values))
  })

  const userById = new Map(recentUsers.map(user => [user.id, user]))
  const userEventActions = ['USER_INVITED', 'USER_STATUS_UPDATED', 'USER_ROLE_ASSIGNED']

  recentAuditEvents
    .filter(event => userEventActions.includes(event.action))
    .forEach(event => {
      const details = safeDetails(event.details)
      const userId = details.invitedUserId || details.targetUserId
      const user = userById.get(userId)

      if (!user) return

      const titleKey =
        event.action === 'USER_INVITED'
          ? 'userInvited'
          : event.action === 'USER_ROLE_ASSIGNED'
            ? 'userRoleChanged'
            : details.accountStatus === 'ACTIVE'
              ? 'userActivated'
              : 'userDeactivated'

      const values = {
        category: 'SYSTEM',
        priority: titleKey === 'userDeactivated' ? 'WARNING' : 'INFO',
        title: translated(`${titleKey}.title`),
        description: translated('userEvent.description', { user: user.name || user.email || user.id }),
        actionUrl: '/options/roles-permissions',
        entityType: 'USER',
        entityId: user.id
      }

      pushUserEvent(`user-event:${event.id}`, user.id, values)
      pushRoleEvent(`user-event:${event.id}`, ROLE_GROUPS.admins, values)
    })

  recentAuditEvents
    .filter(event => event.action === 'SUPPORT_TICKET_SUBMITTED')
    .forEach(event => {
      const details = safeDetails(event.details)

      const values = {
        category: 'SYSTEM',
        priority: details.urgency === 'CRITICAL' ? 'URGENT' : 'INFO',
        title: translated('supportTicketSubmitted.title'),
        description: translated('supportTicketSubmitted.description', { reference: details.referenceId || '' }),
        actionUrl: '/setup/support',
        entityType: 'SUPPORT_TICKET',
        entityId: details.referenceId || event.id
      }

      pushUserEvent(`support-event:${event.id}`, event.user_id, values)
      pushRoleEvent(`support-event:${event.id}`, ROLE_GROUPS.support, values)
    })

  const superAdminRoles = ['system_owner', 'super_admin']

  recentAuditEvents
    .filter(event => event.action.endsWith('_EMAIL_FAILED') || event.action.endsWith('_CRON_FAILED'))
    .forEach(event => {
      const failureDetails = safeDetails(event.details)

      const alertKey = event.action.endsWith('_CRON_FAILED')
        ? 'scheduledJobFailed'
        : SYSTEM_FAILURE_ALERT_KEYS[event.action] || 'systemDeliveryFailed'

      pushRoleEvent(`system-failure:${event.id}`, superAdminRoles, {
        category: 'SYSTEM',
        priority: 'CRITICAL',
        title: translated(`${alertKey}.title`),
        description:
          alertKey === 'scheduledJobFailed'
            ? translated('scheduledJobFailed.description', { source: failureDetails.source || event.action })
            : translated(`${alertKey}.description`),
        actionUrl: '/setup/audit-logs',
        entityType: 'AUDIT_LOG',
        entityId: event.id
      })
    })

  failedContractEmails.forEach(failure => {
    pushRoleEvent(`contract-email-failure:${failure.id}`, superAdminRoles, {
      category: 'SYSTEM',
      priority: 'CRITICAL',
      title: translated('systemDeliveryFailed.title'),
      description: translated('contractEmailFailed.description', {
        number: failure.contract.contract_number,
        recipient: failure.recipient_email
      }),
      actionUrl: `/contracts?contract=${failure.contract.id}`,
      entityType: 'CONTRACT_NOTIFICATION',
      entityId: failure.id
    })
  })

  for (const record of records) await createActionableNotification(record)

  for (const [prefix, keys] of activeByPrefix) {
    await prisma.notification.deleteMany({ where: { dedupe_key: { startsWith: prefix, notIn: keys } } })
  }

  return records.length
}
