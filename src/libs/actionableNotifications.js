import 'server-only'

import en from '@/data/dictionaries/en.json'
import fa from '@/data/dictionaries/fa.json'
import ps from '@/data/dictionaries/ps.json'
import { prisma } from '@/libs/prisma'

const DAY = 24 * 60 * 60 * 1000
const SYNC_COOLDOWN = 15 * 1000
const CLOSED_CONTRACTS = ['EXPIRED', 'TERMINATED', 'CANCELLED', 'COMPLETED']
const CLOSED_WORK = ['COMPLETED', 'DONE', 'CANCELLED']

const expiry = (days = 45) => new Date(Date.now() + days * DAY)
const dayStamp = value => new Date(value).toISOString().slice(0, 10)

const eventStamp = value =>
  new Date(value)
    .toISOString()
    .replace(/[-:.TZ]/g, '')
    .slice(0, 14)

const fullName = staff => [staff?.first_name, staff?.last_name].filter(Boolean).join(' ')

const ROLE_GROUPS = {
  admins: ['super_admin', 'admin'],
  contracts: ['super_admin', 'admin', 'hr_manager', 'legal_manager', 'contracts_manager'],
  crm: ['super_admin', 'admin', 'sales_manager'],
  finance: ['super_admin', 'admin', 'finance_manager', 'accountant'],
  hrm: ['super_admin', 'admin', 'hr_manager'],
  inventory: ['super_admin', 'admin', 'operations_manager', 'inventory_manager'],
  projects: ['super_admin', 'admin', 'project_manager']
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
  'crm-follow-up:',
  'crm-activity-overdue:',
  'leave-pending:',
  'loan-installment-overdue:',
  'user-activation-pending:'
]

let lastSyncAt = 0
let activeSync = null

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

const contractPriority = days => (days <= 3 ? 'CRITICAL' : days <= 15 ? 'URGENT' : 'WARNING')
const contractStage = days => (days <= 3 ? '3' : days <= 15 ? '15' : '30')

export const syncActionableNotifications = async () => {
  const now = new Date()
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const endOfToday = new Date(today.getTime() + DAY - 1)
  const inThreeDays = new Date(today.getTime() + 3 * DAY)
  const inSevenDays = new Date(today.getTime() + 7 * DAY)
  const inThirtyDays = new Date(today.getTime() + 30 * DAY)
  const recent = new Date(now.getTime() - 30 * DAY)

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
    overdueInstallments,
    pendingUsers
  ] = await Promise.all([
    prisma.role.findMany({ where: { is_active: true }, select: { id: true, name: true } }),
    prisma.contract.findMany({
      where: {
        end_date: { gte: today, lte: inThirtyDays },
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
      where: { due_date: { lt: today }, status: { notIn: ['PAID', 'WAIVED', 'CANCELLED'] } },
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
    const stage = contractStage(days)

    track(
      'contract-expiry:',
      makeNotification({
        key: `contract-expiry:${contract.id}:${stage}`,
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

    track(
      'staff-contract-expiry:',
      makeNotification({
        key: `staff-contract-expiry:${contract.id}:${stage}`,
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
        roles: roleIdsFor(roleMap, ROLE_GROUPS.contracts),
        expiresAt: new Date(contract.end_date.getTime() + DAY)
      })
    )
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

    const users = [task.project.project_manager?.user_id, ...task.assignees.map(item => item.staff.user_id)]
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
        description: translated('taskDescription', { title: task.title, project: task.project.project_code }),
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
        description: translated('taskDescription', { title: task.title, project: task.project.project_code }),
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
        roles: financeRoles,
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

  overdueInstallments.forEach(installment => {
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

  for (const record of records) await createActionableNotification(record)

  for (const [prefix, keys] of activeByPrefix) {
    await prisma.notification.deleteMany({ where: { dedupe_key: { startsWith: prefix, notIn: keys } } })
  }

  return records.length
}

export const ensureActionableNotificationsSynced = async () => {
  if (activeSync) return activeSync
  if (Date.now() - lastSyncAt < SYNC_COOLDOWN) return 0

  activeSync = syncActionableNotifications()
    .then(count => {
      lastSyncAt = Date.now()

      return count
    })
    .finally(() => {
      activeSync = null
    })

  return activeSync
}
