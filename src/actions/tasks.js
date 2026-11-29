'use server'

import { revalidatePath } from 'next/cache'

import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { getTasksDictionary } from '@/data/dictionaries/tasks'
import { STATUS_GROUPS, SYSTEM_STATUS_VALUES, WORK_ATTENDANCE_STATUS_VALUES } from '@/data/systemStatuses'
import { authorizeAction } from '@/libs/actionAuthorization'
import { isOverdue } from '@/libs/financialStatuses'
import { activeStaffWorkWhere } from '@/libs/hrmWorkEligibility'
import { syncProjectActualHours } from '@/libs/hrmTimesheets'
import { canReopenTask, canTransitionTaskStatus, TASK_TERMINAL_STATUSES } from '@/libs/taskLifecycle'
import { prisma } from '@/libs/prisma'
import { syncTaskActualHours } from '@/libs/taskTimeTracking'
import { correctTaskTimeLogSchema, createTaskSchema, logTaskHoursSchema } from '@/schemas/tasks'
import { toUtcDateOnly } from '@/utils/contractDuration'
import { toFiniteNumber } from '@/utils/formatCurrency'
import { hasPermission } from '@/utils/rbac'
import { sanitizeRichText } from '@/utils/richText'

const READ_PERMISSIONS = ['tasks:read', 'tasks:read_assigned', 'tasks:read_own', 'tasks:read_project']
const FORM_PERMISSIONS = ['tasks:read', 'tasks:read_assigned', 'tasks:create', 'tasks:update']
const CREATE_PERMISSIONS = ['tasks:create']
const UPDATE_PERMISSIONS = ['tasks:update']
const STATUS_PERMISSIONS = ['tasks:change_status']
const LOG_HOURS_PERMISSIONS = ['tasks:log_hours']
const ATTACH_TIMESHEET_PERMISSIONS = ['tasks_timesheets:attach', 'projects_timesheets:attach']
const SUBTASK_PERMISSIONS = ['tasks_subtasks:manage']
const ATTACHMENT_PERMISSIONS = ['tasks_attachments:manage']
const COMMENT_PERMISSIONS = ['tasks_comments:manage']
const DELETE_PERMISSIONS = ['tasks:delete']
const CORRECT_TIME_LOG_PERMISSIONS = ['tasks_time_logs:correct']
const REASSIGN_HISTORY_PERMISSIONS = ['tasks:reassign_history']
const TASK_STATUS_VALUES = SYSTEM_STATUS_VALUES.TASK_STATUS
const COMPLETED_VALUES = STATUS_GROUPS.COMPLETED_TASK_LEGACY
const ACTIVE_PROJECT_VALUES = STATUS_GROUPS.ACTIVE_PROJECT
const DEFAULT_PAGE_SIZE = 10
const MAX_PAGE_SIZE = 100
const TO_DO_VALUES = STATUS_GROUPS.TODO_TASK_LEGACY

const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)
const normalizeId = value => (typeof value === 'string' ? value.trim() : '')
const iso = value => value?.toISOString() ?? null
const decimal = value => (value == null ? null : value.toFixed(2))
const uniqueIds = values => [...new Set((Array.isArray(values) ? values : []).map(normalizeId).filter(Boolean))]

const getContext = async (payload, permissions) => {
  const locale = normalizeLocale(payload?.locale)
  const authorization = await authorizeAction(permissions)
  const translations = getTasksDictionary(locale)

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

  const session = authorization.session

  const globalRead =
    hasPermission(session, 'tasks:read') ||
    hasPermission(session, 'tasks:write') ||
    hasPermission(session, 'tasks:delete')

  const staff = await prisma.hrmstaff.findFirst({
    where: {
      OR: [{ user_id: session.user.id }, ...(session.user.email ? [{ email: session.user.email }] : [])]
    },
    select: {
      id: true,
      first_name: true,
      last_name: true,
      status: true,
      join_date: true,
      termination_date: true
    }
  })

  const today = toUtcDateOnly(new Date())

  const hasActiveStaffProfile = Boolean(
    staff &&
      staff.status === 'ACTIVE' &&
      staff.join_date <= today &&
      (!staff.termination_date || staff.termination_date >= today)
  )

  return {
    authorized: true,
    session,
    locale,
    translations,
    staffId: staff?.id || null,
    hasActiveStaffProfile,
    globalRead,
    canManage: hasPermission(session, 'tasks:write'),
    canAssignTeam: hasPermission(session, 'tasks:assign_team'),
    canDelete: hasPermission(session, 'tasks:delete')
  }
}

const visibilityWhere = context => {
  if (context.globalRead) return {}
  if (!context.staffId) return { id: '__NO_VISIBLE_TASK__' }

  const scopes = []

  if (hasPermission(context.session, 'tasks:read_own')) scopes.push({ created_by_id: context.staffId })
  if (hasPermission(context.session, 'tasks:read_assigned'))
    scopes.push({ assignees: { some: { staff_id: context.staffId } } })

  if (hasPermission(context.session, 'tasks:read_project')) {
    scopes.push({
      project: {
        is: {
          OR: [
            { members: { some: { staff_id: context.staffId } } },
            { teams: { some: { team: { is: { leader_staff_id: context.staffId } } } } }
          ]
        }
      }
    })
  }

  return scopes.length > 0 ? { OR: scopes } : { id: '__NO_VISIBLE_TASK__' }
}

const optionSelect = { id: true, label: true, value: true, color_code: true, is_default: true, is_active: true }

const staffSelect = {
  id: true,
  first_name: true,
  last_name: true,
  profile_image: true,
  email: true,
  position: true,
  user: { select: { image: true } }
}

const taskSelect = {
  id: true,
  project_id: true,
  title: true,
  description: true,
  status_id: true,
  priority_id: true,
  created_by_id: true,
  estimated_hours: true,
  actual_hours: true,
  due_date: true,
  completed_at: true,
  created_at: true,
  updated_at: true,
  project: {
    select: {
      id: true,
      project_code: true,
      title: true,
      project_manager_id: true,
      status: { select: { value: true } },
      client: { select: { id: true, company_name: true } },
      members: { select: { staff: { select: staffSelect } } }
    }
  },
  status: { select: optionSelect },
  priority: { select: optionSelect },
  created_by: { select: staffSelect },
  assignees: {
    select: { id: true, assigned_at: true, staff: { select: staffSelect } },
    orderBy: { assigned_at: 'asc' }
  },
  subtasks: {
    select: { id: true, parent_id: true, title: true, is_completed: true, sort_order: true },
    orderBy: [{ sort_order: 'asc' }, { created_at: 'asc' }]
  },
  _count: { select: { attachments: true, comments: true, time_logs: true, timesheets: true, subtasks: true } }
}

const taskDetailSelect = {
  ...taskSelect,
  time_logs: {
    select: {
      id: true,
      work_date: true,
      worked_hours: true,
      notes: true,
      is_reversed: true,
      reversed_at: true,
      correction_reason: true,
      created_at: true,
      updated_at: true,
      staff: { select: staffSelect }
    },
    orderBy: [{ work_date: 'desc' }, { created_at: 'desc' }]
  },
  attachments: {
    select: {
      id: true,
      attachment_type: true,
      name: true,
      url: true,
      mime_type: true,
      file_size: true,
      created_at: true
    },
    orderBy: { created_at: 'desc' }
  },
  comments: {
    select: { id: true, body: true, created_at: true, author: { select: staffSelect } },
    orderBy: { created_at: 'asc' }
  }
}

const withFullName = staff => (staff ? { ...staff, full_name: `${staff.first_name} ${staff.last_name}`.trim() } : null)

const localizeOption = (option, labels) =>
  option ? { ...option, label: labels?.[option.value] || option.label } : option

const normalizeTask = (task, optionLabels = {}) => {
  const normalizedAssignees = task.assignees.map(assignee => ({
    ...assignee,
    assigned_at: iso(assignee.assigned_at),
    staff: withFullName(assignee.staff)
  }))

  const subtaskTotal = task.subtasks?.length || 0
  const subtaskCompleted = task.subtasks?.filter(subtask => subtask.is_completed).length || 0

  const today = toUtcDateOnly(new Date())
  const statusValue = task.status?.value
  const estimatedHours = toFiniteNumber(task.estimated_hours)
  const actualHours = toFiniteNumber(task.actual_hours)

  return {
    ...task,
    estimated_hours: decimal(task.estimated_hours),
    actual_hours: decimal(task.actual_hours),
    due_date: iso(task.due_date),
    completed_at: iso(task.completed_at),
    created_at: iso(task.created_at),
    updated_at: iso(task.updated_at),
    created_by: withFullName(task.created_by),
    status: localizeOption(task.status, optionLabels.status),
    priority: localizeOption(task.priority, optionLabels.priority),
    project: task.project
      ? { ...task.project, members: task.project.members?.map(member => ({ staff: withFullName(member.staff) })) || [] }
      : null,
    assignees: normalizedAssignees,
    subtask_summary: {
      total: subtaskTotal,
      completed: subtaskCompleted,
      percentage: subtaskTotal ? Math.round((subtaskCompleted / subtaskTotal) * 100) : 0
    },
    time_logs:
      task.time_logs?.map(entry => ({
        ...entry,
        work_date: iso(entry.work_date),
        worked_hours: decimal(entry.worked_hours),
        reversed_at: iso(entry.reversed_at),
        created_at: iso(entry.created_at),
        updated_at: iso(entry.updated_at),
        staff: withFullName(entry.staff)
      })) || [],
    attachments: task.attachments?.map(entry => ({ ...entry, created_at: iso(entry.created_at) })) || [],
    comments:
      task.comments?.map(entry => ({
        ...entry,
        created_at: iso(entry.created_at),
        author: withFullName(entry.author)
      })) || [],
    is_overdue:
      !TASK_TERMINAL_STATUSES.includes(statusValue) && isOverdue({ dueDate: task.due_date, completed: false, today }),
    has_estimate: estimatedHours > 0,
    progress: estimatedHours > 0 ? Math.round((actualHours / estimatedHours) * 100) : null,
    scope_completed: COMPLETED_VALUES.includes(statusValue),
    has_time_history: Boolean(task._count?.time_logs || task._count?.timesheets),
    can_hard_delete:
      statusValue === 'TO_DO' &&
      !task._count?.time_logs &&
      !task._count?.timesheets &&
      !task._count?.comments &&
      !task._count?.attachments &&
      !task._count?.subtasks,
    hours_variance: decimal(
      new Prisma.Decimal(toFiniteNumber(task.estimated_hours) - toFiniteNumber(task.actual_hours))
    )
  }
}

const revalidateTasks = () => {
  revalidatePath('/[lang]/tasks', 'page')
  revalidatePath('/[lang]/projects', 'page')
}

const validationPayload = payload => ({
  title: payload?.title,
  project_id: normalizeId(payload?.project_id),
  description: payload?.description || '',
  assignee_ids: uniqueIds(payload?.assignee_ids),
  status_id: payload?.status_id,
  priority_id: payload?.priority_id,
  estimated_hours: String(payload?.estimated_hours ?? '0'),
  due_date: payload?.due_date || ''
})

const validDueDate = (dueDate, earliestDate) => {
  if (!dueDate) return true

  const due = toUtcDateOnly(dueDate)
  const earliest = toUtcDateOnly(earliestDate)

  return Boolean(due && earliest && due >= earliest)
}

const assignmentScope = (project, context, assigneeIds) => {
  if (!project || !assigneeIds.length || context?.canManage || project.project_manager_id === context?.staffId)
    return true
  if (!context?.staffId || !context.canAssignTeam) return false

  const ledTeams = project.teams?.filter(item => item.team.leader_staff_id === context.staffId) || []

  if (!ledTeams.length) return false

  const teamMemberIds = new Set(ledTeams.flatMap(item => item.team.members.map(member => member.staff_id)))

  return assigneeIds.every(id => teamMemberIds.has(id))
}

const validateTaskRelations = async (values, current = null, context = null) => {
  const projectId = normalizeId(values.project_id)
  const assigneeIds = uniqueIds(values.assignee_ids)

  const [project, status, priority, assigneeCount] = await Promise.all([
    projectId
      ? prisma.project.findUnique({
          where: { id: projectId },
          select: {
            id: true,
            project_manager_id: true,
            status: { select: { value: true } },
            members: { select: { staff_id: true } },
            teams: { select: { team: { select: { leader_staff_id: true, members: { select: { staff_id: true } } } } } }
          }
        })
      : null,
    prisma.option.findFirst({
      where: {
        id: values.status_id,
        category: 'TASK_STATUS',
        value: { in: TASK_STATUS_VALUES },
        ...(current?.status_id === values.status_id ? {} : { is_active: true })
      },
      select: { id: true, value: true }
    }),
    prisma.option.findFirst({
      where: {
        id: values.priority_id,
        category: 'TASK_PRIORITY',
        ...(current?.priority_id === values.priority_id ? {} : { is_active: true })
      },
      select: { id: true }
    }),
    assigneeIds.length
      ? projectId
        ? prisma.projectmember.count({
            where: {
              project_id: projectId,
              staff_id: { in: assigneeIds },
              staff: {
                is: {
                  status: 'ACTIVE',
                  ...activeStaffWorkWhere({ startDate: new Date() })
                }
              }
            }
          })
        : prisma.hrmstaff.count({
            where: {
              id: { in: assigneeIds },
              status: 'ACTIVE',
              ...activeStaffWorkWhere({ startDate: new Date() })
            }
          })
      : 0
  ])

  const projectIsActive = !projectId || Boolean(project && ACTIVE_PROJECT_VALUES.includes(project.status?.value))

  const projectInScope =
    !projectId ||
    Boolean(
      context?.globalRead ||
        (context?.staffId &&
          (project?.project_manager_id === context.staffId ||
            project?.members.some(member => member.staff_id === context.staffId) ||
            project?.teams.some(item => item.team.leader_staff_id === context.staffId)))
    )

  const assigneesInScope = assignmentScope(project, context, assigneeIds)

  return {
    valid: Boolean(
      projectIsActive &&
        projectInScope &&
        assigneesInScope &&
        status &&
        priority &&
        assigneeCount === assigneeIds.length
    ),
    status,
    assigneeIds,
    error: !projectIsActive
      ? 'activeProjectRequired'
      : !projectInScope
        ? 'projectScopeRequired'
        : !assigneesInScope
          ? 'teamAssignmentRequired'
          : assigneeCount !== assigneeIds.length
            ? 'activeProjectMemberRequired'
            : 'invalidRelation'
  }
}

const syncAssignees = async (transaction, taskId, staffIds) => {
  const ids = uniqueIds(staffIds)

  await transaction.taskassignee.deleteMany({
    where: { task_id: taskId, ...(ids.length ? { staff_id: { notIn: ids } } : {}) }
  })
  if (ids.length)
    await transaction.taskassignee.createMany({
      data: ids.map(staffId => ({ task_id: taskId, staff_id: staffId })),
      skipDuplicates: true
    })
}

const canRecordTaskTime = (task, staffId) =>
  Boolean(
    staffId &&
      (task.assignees?.some(assignee => assignee.staff_id === staffId) ||
        task.project?.project_manager_id === staffId ||
        task.project?.members?.some(member => member.staff_id === staffId))
  )

export const getTasks = async (payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const page = Math.max(1, Number.parseInt(payload.page, 10) || 1)
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(payload.limit, 10) || DEFAULT_PAGE_SIZE))
  const isKanban = payload.view === 'KANBAN'
  const search = typeof payload.search === 'string' ? payload.search.trim() : ''
  const projectId = normalizeId(payload.projectId)
  const priorityId = normalizeId(payload.priorityId)
  const statusId = normalizeId(payload.statusId)
  const assigneeId = normalizeId(payload.assigneeId)
  const visibility = visibilityWhere(context)

  const filters = {
    AND: [
      visibility,
      projectId && { project_id: projectId },
      priorityId && { priority_id: priorityId },
      statusId && { status_id: statusId },
      assigneeId && { assignees: { some: { staff_id: assigneeId } } },
      search
        ? {
            OR: [
              { title: { contains: search } },
              { description: { contains: search } },
              { project: { is: { title: { contains: search } } } }
            ]
          }
        : null
    ].filter(Boolean)
  }

  const today = toUtcDateOnly(new Date())

  try {
    const [totalCount, tasks, inProgress, overdue, hours, statuses, priorities] = await prisma.$transaction([
      prisma.task.count({ where: filters }),
      prisma.task.findMany({
        where: filters,
        select: taskSelect,
        orderBy: { created_at: 'desc' },
        ...(isKanban ? { take: 500 } : { skip: (page - 1) * limit, take: limit })
      }),
      prisma.task.count({ where: { AND: [filters, { status: { is: { value: 'IN_PROGRESS' } } }] } }),
      prisma.task.count({
        where: {
          AND: [
            filters,
            { due_date: { lt: today } },
            { status: { is: { value: { in: ['TO_DO', 'IN_PROGRESS', 'REVIEW'] } } } }
          ]
        }
      }),
      prisma.task.aggregate({ where: filters, _sum: { actual_hours: true, estimated_hours: true } }),
      prisma.option.findMany({
        where: { category: 'TASK_STATUS', value: { in: TASK_STATUS_VALUES }, is_active: true },
        select: optionSelect,
        orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
      }),
      prisma.option.findMany({
        where: { category: 'TASK_PRIORITY', is_active: true },
        select: optionSelect,
        orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
      })
    ])

    return {
      success: true,
      data: {
        tasks: tasks.map(task => normalizeTask(task, context.translations.optionLabels)),
        totalCount,
        statuses: statuses.map(option => localizeOption(option, context.translations.optionLabels.status)),
        priorities: priorities.map(option => localizeOption(option, context.translations.optionLabels.priority)),
        page,
        scope: context.globalRead ? 'GLOBAL' : 'ASSIGNED',
        currentStaffId: context.staffId,
        summary: {
          total: totalCount,
          inProgress,
          overdue,
          actualHours: toFiniteNumber(hours._sum.actual_hours),
          estimatedHours: toFiniteNumber(hours._sum.estimated_hours)
        }
      }
    }
  } catch {
    return { success: false, code: 'TASKS_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getTaskFormOptions = async (payload = {}) => {
  const context = await getContext(payload, FORM_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const projectWhere = context.globalRead
      ? {}
      : context.staffId
        ? {
            OR: [
              { project_manager_id: context.staffId },
              { members: { some: { staff_id: context.staffId } } },
              { teams: { some: { team: { is: { leader_staff_id: context.staffId } } } } },
              { tasks: { some: visibilityWhere(context) } }
            ]
          }
        : { id: '__NONE__' }

    const [projectsWithMembers, options, staff] = await Promise.all([
      prisma.project.findMany({
        where: { AND: [projectWhere, { status: { is: { value: { in: ACTIVE_PROJECT_VALUES } } } }] },
        select: {
          id: true,
          project_code: true,
          title: true,
          project_manager_id: true,
          status: { select: { value: true } },
          members: {
            where: {
              staff: {
                is: activeStaffWorkWhere({ startDate: new Date() })
              }
            },
            select: { staff_id: true, staff: { select: staffSelect } }
          },
          teams: { select: { team: { select: { leader_staff_id: true, members: { select: { staff_id: true } } } } } }
        },
        orderBy: { title: 'asc' },
        take: 500
      }),
      prisma.option.findMany({
        where: {
          category: { in: ['TASK_STATUS', 'TASK_PRIORITY'] },
          is_active: true,
          OR: [{ category: 'TASK_PRIORITY' }, { value: { in: TASK_STATUS_VALUES } }]
        },
        select: { ...optionSelect, category: true },
        orderBy: [{ category: 'asc' }, { sort_order: 'asc' }, { label: 'asc' }]
      }),
      prisma.hrmstaff.findMany({
        where: activeStaffWorkWhere({ startDate: new Date() }),
        select: staffSelect,
        orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }],
        take: 500
      })
    ])

    const normalizedStaff = staff.map(withFullName).sort((left, right) => left.full_name.localeCompare(right.full_name))

    const projects = projectsWithMembers.map(project => {
      const memberIds = project.members.map(member => member.staff_id)
      const ledTeams = project.teams.filter(item => item.team.leader_staff_id === context.staffId)
      const teamMemberIds = uniqueIds(ledTeams.flatMap(item => item.team.members.map(member => member.staff_id)))
      const canAssignAll = context.canManage || project.project_manager_id === context.staffId

      return {
        ...project,
        members: project.members.map(member => ({ staff_id: member.staff_id })),
        assignable_member_ids: canAssignAll ? memberIds : context.canAssignTeam ? teamMemberIds : []
      }
    })

    return {
      success: true,
      data: {
        projects,
        staff: normalizedStaff,
        statuses: options
          .filter(option => option.category === 'TASK_STATUS')
          .map(option => localizeOption(option, context.translations.optionLabels.status)),
        priorities: options
          .filter(option => option.category === 'TASK_PRIORITY')
          .map(option => localizeOption(option, context.translations.optionLabels.priority))
      }
    }
  } catch {
    return { success: false, code: 'OPTIONS_LOAD_FAILED', error: context.translations.messages.optionsLoadFailed }
  }
}

export const getTaskDetail = async (id, payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const task = await prisma.task.findFirst({
      where: { AND: [{ id: normalizeId(id) }, visibilityWhere(context)] },
      select: taskDetailSelect
    })

    if (!task) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    const normalizedTask = normalizeTask(task, context.translations.optionLabels)

    if (!hasPermission(context.session, 'tasks_subtasks:read')) normalizedTask.subtasks = []
    if (!hasPermission(context.session, 'tasks_attachments:read')) normalizedTask.attachments = []
    if (!hasPermission(context.session, 'tasks_comments:read')) normalizedTask.comments = []

    return { success: true, data: normalizedTask }
  } catch {
    return { success: false, code: 'DETAIL_LOAD_FAILED', error: context.translations.messages.detailLoadFailed }
  }
}

export const createTask = async (payload = {}) => {
  const context = await getContext(payload, CREATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const todoStatus = await prisma.option.findFirst({
    where: { category: 'TASK_STATUS', value: 'TO_DO', is_active: true },
    select: { id: true }
  })

  if (!todoStatus)
    return {
      success: false,
      code: 'STATUS_CONFIGURATION_MISSING',
      error: context.translations.validation.todoStatusUnavailable
    }

  // Tasks always begin in To Do. Status changes must go through the state-machine action.
  const validation = safeParse(
    createTaskSchema(context.translations.validation),
    validationPayload({ ...payload, status_id: todoStatus.id })
  )

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message }

  if (!validDueDate(validation.output.due_date, toUtcDateOnly(new Date()))) {
    return { success: false, code: 'INVALID_DUE_DATE', error: context.translations.validation.dueDateBeforeCreated }
  }

  const relations = await validateTaskRelations(validation.output, null, context)

  if (!relations.valid)
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: context.translations.validation[relations.error] || context.translations.validation.invalidRelation
    }

  try {
    const created = await prisma.$transaction(async transaction => {
      const task = await transaction.task.create({
        data: {
          project_id: validation.output.project_id || null,
          title: validation.output.title,
          description: sanitizeRichText(validation.output.description) || null,
          status_id: validation.output.status_id,
          priority_id: validation.output.priority_id,
          created_by_id: context.staffId,
          estimated_hours: new Prisma.Decimal(toFiniteNumber(validation.output.estimated_hours)),
          actual_hours: new Prisma.Decimal(0),
          due_date: validation.output.due_date ? toUtcDateOnly(validation.output.due_date) : null,
          completed_at: null,
          ...(relations.assigneeIds.length
            ? { assignees: { create: relations.assigneeIds.map(staffId => ({ staff_id: staffId })) } }
            : {})
        }
      })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_CREATED',
          module: 'TASKS',
          details: { taskId: task.id, projectId: task.project_id, assigneeIds: relations.assigneeIds, status: 'TO_DO' }
        }
      })

      return task
    })

    revalidateTasks()

    return { success: true, data: { id: created.id }, message: context.translations.messages.created }
  } catch {
    return { success: false, code: 'CREATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateTask = async (id, payload = {}) => {
  const context = await getContext(payload, UPDATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const taskId = normalizeId(id)

  if (!taskId)
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: context.translations.messages.notFound
    }

  try {
    const current = await prisma.task.findFirst({
      where: { AND: [{ id: taskId }, visibilityWhere(context)] },
      select: {
        id: true,
        project_id: true,
        status_id: true,
        priority_id: true,
        completed_at: true,
        created_at: true,
        _count: { select: { time_logs: true, timesheets: true } }
      }
    })

    if (!current) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    // The edit drawer cannot change status. Preserve the stored value even if a request is forged.
    const validation = safeParse(
      createTaskSchema(context.translations.validation),
      validationPayload({ ...payload, status_id: current.status_id })
    )

    if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues?.[0]?.message }

    const earliestDueDate =
      toUtcDateOnly(new Date()) > toUtcDateOnly(current.created_at)
        ? toUtcDateOnly(new Date())
        : toUtcDateOnly(current.created_at)

    if (!validDueDate(validation.output.due_date, earliestDueDate)) {
      return { success: false, code: 'INVALID_DUE_DATE', error: context.translations.validation.dueDateBeforeCreated }
    }

    const relations = await validateTaskRelations(validation.output, current, context)

    if (!relations.valid)
      return {
        success: false,
        code: 'VALIDATION_ERROR',
        error: context.translations.validation[relations.error] || context.translations.validation.invalidRelation
      }

    const nextProjectId = validation.output.project_id || null
    const projectChanged = current.project_id !== nextProjectId
    const hasTimeHistory = Boolean(current._count.time_logs || current._count.timesheets)
    const migrationConfirmed = payload?.migrate_time_records === true

    if (projectChanged && hasTimeHistory) {
      if (!nextProjectId || !hasPermission(context.session, REASSIGN_HISTORY_PERMISSIONS[0])) {
        return {
          success: false,
          code: 'HISTORY_REASSIGNMENT_FORBIDDEN',
          error: context.translations.validation.historyReassignmentForbidden
        }
      }

      if (!migrationConfirmed) {
        return {
          success: false,
          code: 'HISTORY_REASSIGNMENT_CONFIRMATION_REQUIRED',
          error: context.translations.validation.historyReassignmentConfirmation
        }
      }
    }

    await prisma.$transaction(async transaction => {
      await transaction.task.update({
        where: { id: taskId },
        data: {
          project_id: validation.output.project_id || null,
          title: validation.output.title,
          description: sanitizeRichText(validation.output.description) || null,
          priority_id: validation.output.priority_id,
          estimated_hours: new Prisma.Decimal(toFiniteNumber(validation.output.estimated_hours)),
          due_date: validation.output.due_date ? toUtcDateOnly(validation.output.due_date) : null,
          completed_at: current.completed_at
        }
      })
      await syncAssignees(transaction, taskId, relations.assigneeIds)

      if (projectChanged && hasTimeHistory) {
        await Promise.all([
          transaction.tasktimesheet.updateMany({ where: { task_id: taskId }, data: { project_id: nextProjectId } }),
          transaction.hrmstafftimesheet.updateMany({ where: { task_id: taskId }, data: { project_id: nextProjectId } })
        ])
        await Promise.all([
          syncTaskActualHours(transaction, [taskId]),
          syncProjectActualHours(transaction, [current.project_id, nextProjectId])
        ])
        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'TASK_PROJECT_REASSIGNED_WITH_HISTORY',
            module: 'TASKS',
            details: {
              taskId,
              fromProjectId: current.project_id,
              toProjectId: nextProjectId,
              directTimeLogs: current._count.time_logs,
              linkedTimesheets: current._count.timesheets
            }
          }
        })
      }

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_UPDATED',
          module: 'TASKS',
          details: { taskId, assigneeIds: relations.assigneeIds, projectChanged }
        }
      })
    })
    revalidateTasks()

    return { success: true, message: context.translations.messages.updated }
  } catch {
    return { success: false, code: 'UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const syncTaskAssignees = async (taskId, staffIds = [], payload = {}) => {
  const context = await getContext(payload, UPDATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  if (!context.staffId || !context.hasActiveStaffProfile)
    return { success: false, code: 'STAFF_PROFILE_REQUIRED', error: context.translations.messages.staffProfileRequired }
  const id = normalizeId(taskId)
  const ids = uniqueIds(staffIds)

  try {
    const task = await prisma.task.findFirst({
      where: { AND: [{ id }, visibilityWhere(context)] },
      select: {
        id: true,
        project_id: true,
        project: {
          select: {
            project_manager_id: true,
            status: { select: { value: true } },
            teams: { select: { team: { select: { leader_staff_id: true, members: { select: { staff_id: true } } } } } }
          }
        }
      }
    })

    const count =
      task && ids.length
        ? task.project_id
          ? await prisma.projectmember.count({
              where: {
                project_id: task.project_id,
                staff_id: { in: ids },
                staff: { is: activeStaffWorkWhere({ startDate: new Date() }) }
              }
            })
          : await prisma.hrmstaff.count({
              where: {
                id: { in: ids },
                status: 'ACTIVE',
                ...activeStaffWorkWhere({ startDate: new Date() })
              }
            })
        : 0

    if (!task) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    if (task.project_id && !ACTIVE_PROJECT_VALUES.includes(task.project?.status?.value)) {
      return { success: false, code: 'PROJECT_INACTIVE', error: context.translations.validation.activeProjectRequired }
    }

    if (!assignmentScope(task.project, context, ids))
      return {
        success: false,
        code: 'TEAM_SCOPE_REQUIRED',
        error: context.translations.validation.teamAssignmentRequired || context.translations.validation.invalidRelation
      }

    if (count !== ids.length)
      return {
        success: false,
        code: 'VALIDATION_ERROR',
        error: context.translations.validation.activeProjectMemberRequired
      }
    await prisma.$transaction(async transaction => {
      await syncAssignees(transaction, id, ids)
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_ASSIGNEES_SYNCED',
          module: 'TASKS',
          details: { taskId: id, assigneeIds: ids }
        }
      })
    })
    revalidateTasks()

    return { success: true, message: context.translations.messages.assigneesUpdated }
  } catch {
    return { success: false, code: 'ASSIGNEE_SYNC_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateTaskStatus = async (taskId, statusId, payload = {}) => {
  const context = await getContext(payload, STATUS_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const id = normalizeId(taskId)
  const overrideSubtasks = payload?.override_subtasks === true

  const overrideReason =
    typeof payload?.override_reason === 'string' ? payload.override_reason.trim().slice(0, 1000) : ''

  try {
    const [task, status] = await Promise.all([
      prisma.task.findFirst({
        where: { AND: [{ id }, visibilityWhere(context)] },
        select: {
          id: true,
          completed_at: true,
          status: { select: { value: true } },
          project: { select: { status: { select: { value: true } } } },
          _count: { select: { subtasks: { where: { is_completed: false } } } }
        }
      }),
      prisma.option.findFirst({
        where: {
          id: normalizeId(statusId),
          category: 'TASK_STATUS',
          value: { in: TASK_STATUS_VALUES },
          is_active: true
        },
        select: { id: true, value: true }
      })
    ])

    if (!task) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    if (!status)
      return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.invalidRelation }

    if (!canTransitionTaskStatus(task.status?.value, status.value)) {
      return {
        success: false,
        code: 'INVALID_STATUS_TRANSITION',
        error: context.translations.validation.invalidStatusTransition
      }
    }

    if (
      task.project &&
      !ACTIVE_PROJECT_VALUES.includes(task.project.status?.value) &&
      !['CANCELLED', 'ARCHIVED'].includes(status.value)
    ) {
      return { success: false, code: 'PROJECT_INACTIVE', error: context.translations.messages.projectInactive }
    }

    if (status.value === 'COMPLETED' && task._count.subtasks > 0 && (!overrideSubtasks || !overrideReason)) {
      return {
        success: false,
        code: 'UNFINISHED_SUBTASKS',
        error: context.translations.validation.unfinishedSubtasksOverrideRequired,
        data: { unfinishedSubtasks: task._count.subtasks }
      }
    }

    await prisma.$transaction([
      prisma.task.update({
        where: { id },
        data: {
          status_id: status.id,
          completed_at: COMPLETED_VALUES.includes(status.value) ? task.completed_at || new Date() : null
        }
      }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_STATUS_UPDATED',
          module: 'TASKS',
          details: {
            taskId: id,
            previousStatus: task.status?.value,
            status: status.value,
            unfinishedSubtasksOverride: status.value === 'COMPLETED' && task._count.subtasks > 0,
            overrideReason: status.value === 'COMPLETED' && task._count.subtasks > 0 ? overrideReason : null
          }
        }
      })
    ])
    revalidateTasks()

    return { success: true, message: context.translations.messages.statusUpdated }
  } catch {
    return { success: false, code: 'STATUS_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const reopenTask = async (taskId, payload = {}) => {
  const context = await getContext(payload, STATUS_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const id = normalizeId(taskId)
  const reason = typeof payload?.reason === 'string' ? payload.reason.trim().slice(0, 1000) : ''

  if (!reason)
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.reopenReasonRequired }

  try {
    const [task, todoStatus] = await Promise.all([
      prisma.task.findFirst({
        where: { AND: [{ id }, visibilityWhere(context)] },
        select: { id: true, status: { select: { value: true } } }
      }),
      prisma.option.findFirst({
        where: { category: 'TASK_STATUS', value: 'TO_DO', is_active: true },
        select: { id: true }
      })
    ])

    if (!task) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    if (!todoStatus)
      return {
        success: false,
        code: 'STATUS_CONFIGURATION_MISSING',
        error: context.translations.validation.todoStatusUnavailable
      }
    if (!canReopenTask(task.status?.value))
      return {
        success: false,
        code: 'INVALID_STATUS_TRANSITION',
        error: context.translations.validation.invalidStatusTransition
      }

    await prisma.$transaction([
      prisma.task.update({ where: { id }, data: { status_id: todoStatus.id, completed_at: null } }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_REOPENED',
          module: 'TASKS',
          details: { taskId: id, previousStatus: task.status?.value, status: 'TO_DO', reason }
        }
      })
    ])
    revalidateTasks()

    return { success: true, message: context.translations.messages.reopened }
  } catch {
    return { success: false, code: 'TASK_REOPEN_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const logTaskHours = async (taskId, payload = {}) => {
  const context = await getContext(payload, LOG_HOURS_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  if (!context.staffId || !context.hasActiveStaffProfile)
    return { success: false, code: 'STAFF_PROFILE_REQUIRED', error: context.translations.messages.staffProfileRequired }

  const validation = safeParse(logTaskHoursSchema(context.translations.validation), {
    hours: String(payload?.hours ?? ''),
    work_date: payload?.work_date,
    notes: payload?.notes || ''
  })

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message }
  const id = normalizeId(taskId)

  try {
    const task = await prisma.task.findFirst({
      where: { AND: [{ id }, visibilityWhere(context)] },
      select: {
        id: true,
        project_id: true,
        status_id: true,
        actual_hours: true,
        created_at: true,
        status: { select: { value: true } },
        assignees: { select: { staff_id: true } },
        project: {
          select: {
            status: { select: { value: true } },
            project_manager_id: true,
            members: { select: { staff_id: true } }
          }
        }
      }
    })

    if (!task) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    if (!canRecordTaskTime(task, context.staffId)) {
      return {
        success: false,
        code: 'TASK_TIME_ACCESS_DENIED',
        error: context.translations.validation.taskTimeAccessRequired
      }
    }

    if (TASK_TERMINAL_STATUSES.includes(task.status.value)) {
      return { success: false, code: 'TASK_CLOSED', error: context.translations.messages.taskClosed }
    }

    if (!task.project_id) {
      return {
        success: false,
        code: 'PROJECT_REQUIRED_FOR_HOURS',
        error: context.translations.messages.projectRequiredForHours
      }
    }

    if (!ACTIVE_PROJECT_VALUES.includes(task.project?.status.value)) {
      return { success: false, code: 'PROJECT_INACTIVE', error: context.translations.messages.projectInactive }
    }

    const workDate = toUtcDateOnly(validation.output.work_date)
    const createdDate = toUtcDateOnly(task.created_at)
    const today = toUtcDateOnly(new Date())

    if (!workDate || workDate < createdDate || workDate > today) {
      return { success: false, code: 'INVALID_WORK_DATE', error: context.translations.validation.workDateInvalid }
    }

    const hours = new Prisma.Decimal(toFiniteNumber(validation.output.hours))

    const inProgressStatus = TO_DO_VALUES.includes(task.status.value)
      ? await prisma.option.findFirst({
          where: { category: 'TASK_STATUS', value: 'IN_PROGRESS', is_active: true },
          select: { id: true }
        })
      : null

    if (TO_DO_VALUES.includes(task.status.value) && !inProgressStatus) {
      return {
        success: false,
        code: 'STATUS_CONFIGURATION_MISSING',
        error: context.translations.messages.operationFailed
      }
    }

    const result = await prisma.$transaction(async transaction => {
      const attendanceEntry = await transaction.hrmstafftimesheet.findFirst({
        where: {
          task_id: task.id,
          staff_id: context.staffId,
          date: workDate,
          status: { in: WORK_ATTENDANCE_STATUS_VALUES },
          hours_worked: { not: null }
        },
        select: { id: true }
      })

      if (attendanceEntry) {
        const error = new Error('DUPLICATE_TIME_SOURCE')

        error.code = 'DUPLICATE_TIME_SOURCE'
        throw error
      }

      const statusTransition = inProgressStatus
        ? await transaction.task.updateMany({
            where: { id, status_id: task.status_id },
            data: { status_id: inProgressStatus.id, completed_at: null }
          })
        : null

      const timeLog = await transaction.tasktimesheet.create({
        data: {
          task_id: task.id,
          project_id: task.project_id,
          staff_id: context.staffId,
          created_by_user_id: context.session.user.id,
          work_date: workDate,
          worked_hours: hours,
          notes: validation.output.notes || null
        },
        select: { id: true }
      })

      const [totals] = await Promise.all([
        syncTaskActualHours(transaction, [task.id]),
        syncProjectActualHours(transaction, [task.project_id])
      ])

      const updatedActualHours = totals.get(task.id) || new Prisma.Decimal(0)

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_HOURS_LOGGED',
          module: 'TASKS',
          details: {
            taskId: id,
            projectId: task.project_id,
            timesheetId: timeLog.id,
            workDate: validation.output.work_date,
            hours: hours.toString(),
            actualHours: updatedActualHours.toString(),
            autoTransitioned: statusTransition?.count === 1
          }
        }
      })

      return { actual_hours: updatedActualHours }
    })

    revalidateTasks()

    return {
      success: true,
      data: { actualHours: decimal(result.actual_hours) },
      message: context.translations.messages.hoursLogged
    }
  } catch (error) {
    if (error?.code === 'DUPLICATE_TIME_SOURCE') {
      return { success: false, code: error.code, error: context.translations.validation.duplicateTimeSource }
    }

    return { success: false, code: 'HOURS_LOG_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const correctTaskTimeLog = async (taskId, timeLogId, payload = {}) => {
  const context = await getContext(payload, CORRECT_TIME_LOG_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const id = normalizeId(taskId)
  const logId = normalizeId(timeLogId)

  const validation = safeParse(correctTaskTimeLogSchema(context.translations.validation), {
    action: payload?.action,
    hours: String(payload?.hours ?? ''),
    work_date: payload?.work_date || '',
    notes: payload?.notes || '',
    reason: payload?.reason || ''
  })

  if (!id || !logId || !validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues?.[0]?.message || context.translations.messages.notFound
    }
  }

  if (validation.output.action === 'CORRECT' && (!validation.output.hours || !validation.output.work_date)) {
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.timeLogCorrectionInvalid }
  }

  try {
    const task = await prisma.task.findFirst({
      where: { AND: [{ id }, visibilityWhere(context)] },
      select: { id: true, project_id: true, created_at: true }
    })

    const log = task
      ? await prisma.tasktimesheet.findFirst({
          where: { id: logId, task_id: task.id },
          select: { id: true, staff_id: true, is_reversed: true, work_date: true, worked_hours: true }
        })
      : null

    if (!task || !log) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    if (log.is_reversed)
      return { success: false, code: 'TIME_LOG_REVERSED', error: context.translations.messages.timeLogAlreadyReversed }

    const correctedDate =
      validation.output.action === 'CORRECT' ? toUtcDateOnly(validation.output.work_date) : log.work_date

    const taskCreated = toUtcDateOnly(task.created_at)
    const today = toUtcDateOnly(new Date())

    if (!correctedDate || correctedDate < taskCreated || correctedDate > today) {
      return { success: false, code: 'INVALID_WORK_DATE', error: context.translations.validation.workDateInvalid }
    }

    const correctedHours =
      validation.output.action === 'CORRECT'
        ? new Prisma.Decimal(toFiniteNumber(validation.output.hours))
        : log.worked_hours

    const result = await prisma.$transaction(async transaction => {
      if (validation.output.action === 'CORRECT') {
        const attendanceEntry = await transaction.hrmstafftimesheet.findFirst({
          where: {
            task_id: task.id,
            staff_id: log.staff_id,
            date: correctedDate,
            status: { in: WORK_ATTENDANCE_STATUS_VALUES },
            hours_worked: { not: null }
          },
          select: { id: true }
        })

        if (attendanceEntry) {
          const error = new Error('DUPLICATE_TIME_SOURCE')

          error.code = 'DUPLICATE_TIME_SOURCE'
          throw error
        }
      }

      await transaction.tasktimesheet.update({
        where: { id: log.id },
        data:
          validation.output.action === 'REVERSE'
            ? {
                is_reversed: true,
                reversed_at: new Date(),
                reversed_by_user_id: context.session.user.id,
                correction_reason: validation.output.reason
              }
            : {
                worked_hours: correctedHours,
                work_date: correctedDate,
                notes: validation.output.notes || null,
                correction_reason: validation.output.reason
              }
      })

      const [totals] = await Promise.all([
        syncTaskActualHours(transaction, [task.id]),
        syncProjectActualHours(transaction, [task.project_id])
      ])

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: validation.output.action === 'REVERSE' ? 'TASK_TIME_LOG_REVERSED' : 'TASK_TIME_LOG_CORRECTED',
          module: 'TASKS',
          details: {
            taskId: task.id,
            timeLogId: log.id,
            projectId: task.project_id,
            reason: validation.output.reason,
            previousHours: log.worked_hours.toString(),
            correctedHours: correctedHours.toString(),
            previousDate: iso(log.work_date),
            correctedDate: iso(correctedDate)
          }
        }
      })

      return totals.get(task.id) || new Prisma.Decimal(0)
    })

    revalidateTasks()

    return {
      success: true,
      data: { actualHours: decimal(result) },
      message:
        validation.output.action === 'REVERSE'
          ? context.translations.messages.timeLogReversed
          : context.translations.messages.timeLogCorrected
    }
  } catch (error) {
    if (error?.code === 'DUPLICATE_TIME_SOURCE') {
      return { success: false, code: error.code, error: context.translations.validation.duplicateTimeSource }
    }

    return { success: false, code: 'TIME_LOG_CORRECTION_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const attachTimesheetToTask = async (taskId, timesheetId, payload = {}) => {
  const context = await getContext(payload, ATTACH_TIMESHEET_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  if (!context.staffId || !context.hasActiveStaffProfile)
    return { success: false, code: 'STAFF_PROFILE_REQUIRED', error: context.translations.messages.staffProfileRequired }
  const id = normalizeId(taskId)
  const entryId = normalizeId(timesheetId)

  try {
    const [task, timesheet] = await Promise.all([
      prisma.task.findFirst({
        where: { AND: [{ id }, visibilityWhere(context)] },
        select: {
          id: true,
          project_id: true,
          status: { select: { value: true } },
          assignees: { select: { staff_id: true } },
          project: {
            select: {
              status: { select: { value: true } },
              project_manager_id: true,
              members: { select: { staff_id: true } }
            }
          }
        }
      }),
      prisma.hrmstafftimesheet.findUnique({
        where: { id: entryId },
        select: {
          id: true,
          staff_id: true,
          project_id: true,
          task_id: true,
          status: true,
          date: true,
          hours_worked: true
        }
      })
    ])

    if (!task || !task.project_id || !timesheet || timesheet.project_id !== task.project_id) {
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    }

    if (!canRecordTaskTime(task, context.staffId)) {
      return {
        success: false,
        code: 'TASK_TIME_ACCESS_DENIED',
        error: context.translations.validation.taskTimeAccessRequired
      }
    }

    if (!canRecordTaskTime(task, timesheet.staff_id)) {
      return {
        success: false,
        code: 'TASK_TIME_STAFF_NOT_ASSIGNED',
        error: context.translations.validation.taskTimeStaffNotAssigned
      }
    }

    if (timesheet.status !== 'APPROVED') {
      return {
        success: false,
        code: 'TIMESHEET_NOT_APPROVED',
        error: context.translations.messages.timesheetApprovalRequired
      }
    }

    if (TASK_TERMINAL_STATUSES.includes(task.status.value)) {
      return { success: false, code: 'TASK_CLOSED', error: context.translations.messages.taskClosed }
    }

    if (!ACTIVE_PROJECT_VALUES.includes(task.project?.status.value)) {
      return { success: false, code: 'PROJECT_INACTIVE', error: context.translations.messages.projectInactive }
    }

    await prisma.$transaction(async transaction => {
      const directEntry = await transaction.tasktimesheet.findFirst({
        where: {
          task_id: task.id,
          staff_id: timesheet.staff_id,
          work_date: timesheet.date,
          is_reversed: false
        },
        select: { id: true }
      })

      if (directEntry) {
        const error = new Error('DUPLICATE_TIME_SOURCE')

        error.code = 'DUPLICATE_TIME_SOURCE'
        throw error
      }

      await transaction.hrmstafftimesheet.update({ where: { id: entryId }, data: { task_id: task.id } })
      await Promise.all([
        syncTaskActualHours(transaction, [task.id, timesheet.task_id]),
        syncProjectActualHours(transaction, [task.project_id])
      ])
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_TIMESHEET_ATTACHED',
          module: 'TASKS',
          details: {
            taskId: task.id,
            previousTaskId: timesheet.task_id,
            timesheetId: entryId,
            projectId: task.project_id
          }
        }
      })
    })
    revalidateTasks()

    return { success: true, message: context.translations.messages.timesheetAttached }
  } catch (error) {
    if (error?.code === 'DUPLICATE_TIME_SOURCE') {
      return { success: false, code: error.code, error: context.translations.validation.duplicateTimeSource }
    }

    return { success: false, code: 'TIMESHEET_ATTACH_FAILED', error: context.translations.messages.operationFailed }
  }
}

const getCollaborativeTask = (context, taskId) =>
  prisma.task.findFirst({
    where: { AND: [{ id: normalizeId(taskId) }, visibilityWhere(context)] },
    select: { id: true, project_id: true, status: { select: { value: true } } }
  })

const canModifySubtasks = task => !TASK_TERMINAL_STATUSES.includes(task?.status?.value)

export const addTaskSubtask = async (taskId, payload = {}) => {
  const context = await getContext(payload, SUBTASK_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const title = typeof payload.title === 'string' ? payload.title.trim() : ''
  const parentId = normalizeId(payload.parent_id)

  if (!title || title.length > 191)
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.subtaskInvalid }

  try {
    const task = await getCollaborativeTask(context, taskId)

    if (!task) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    if (!canModifySubtasks(task))
      return { success: false, code: 'TASK_CLOSED', error: context.translations.messages.subtasksLocked }

    const parent = parentId
      ? await prisma.tasksubtask.findFirst({ where: { id: parentId, task_id: task.id }, select: { id: true } })
      : null

    if (parentId && !parent)
      return { success: false, code: 'INVALID_PARENT', error: context.translations.validation.subtaskInvalid }

    const aggregate = await prisma.tasksubtask.aggregate({
      where: { task_id: task.id, parent_id: parentId || null },
      _max: { sort_order: true }
    })

    const created = await prisma.$transaction(async transaction => {
      const subtask = await transaction.tasksubtask.create({
        data: {
          task_id: task.id,
          parent_id: parentId || null,
          title,
          created_by_id: context.staffId,
          sort_order: (aggregate._max.sort_order ?? -1) + 1
        },
        select: { id: true }
      })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_SUBTASK_CREATED',
          module: 'TASKS',
          details: { taskId: task.id, subtaskId: subtask.id, parentId: parentId || null, title }
        }
      })

      return subtask
    })

    revalidateTasks()

    return { success: true, data: created, message: context.translations.messages.subtaskAdded }
  } catch {
    return { success: false, code: 'SUBTASK_CREATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const toggleTaskSubtask = async (taskId, subtaskId, payload = {}) => {
  const context = await getContext(payload, SUBTASK_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const task = await getCollaborativeTask(context, taskId)

    if (task && !canModifySubtasks(task))
      return { success: false, code: 'TASK_CLOSED', error: context.translations.messages.subtasksLocked }

    const subtask = task
      ? await prisma.tasksubtask.findFirst({
          where: { id: normalizeId(subtaskId), task_id: task.id },
          select: { id: true, is_completed: true }
        })
      : null

    if (!subtask) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    await prisma.$transaction([
      prisma.tasksubtask.update({ where: { id: subtask.id }, data: { is_completed: !subtask.is_completed } }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_SUBTASK_UPDATED',
          module: 'TASKS',
          details: {
            taskId: task.id,
            subtaskId: subtask.id,
            previousCompleted: subtask.is_completed,
            completed: !subtask.is_completed
          }
        }
      })
    ])
    revalidateTasks()

    return { success: true, message: context.translations.messages.subtaskUpdated }
  } catch {
    return { success: false, code: 'SUBTASK_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateTaskSubtask = async (taskId, subtaskId, payload = {}) => {
  const context = await getContext(payload, SUBTASK_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const title = typeof payload.title === 'string' ? payload.title.trim() : ''

  if (!title || title.length > 191)
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.subtaskInvalid }

  try {
    const task = await getCollaborativeTask(context, taskId)

    if (task && !canModifySubtasks(task))
      return { success: false, code: 'TASK_CLOSED', error: context.translations.messages.subtasksLocked }

    const subtask = task
      ? await prisma.tasksubtask.findFirst({
          where: { id: normalizeId(subtaskId), task_id: task.id },
          select: { id: true, title: true }
        })
      : null

    if (!subtask) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    await prisma.$transaction([
      prisma.tasksubtask.update({ where: { id: subtask.id }, data: { title } }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_SUBTASK_UPDATED',
          module: 'TASKS',
          details: { taskId: task.id, subtaskId: subtask.id, previousTitle: subtask.title, title }
        }
      })
    ])
    revalidateTasks()

    return { success: true, message: context.translations.messages.subtaskUpdated }
  } catch {
    return { success: false, code: 'SUBTASK_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteTaskSubtask = async (taskId, subtaskId, payload = {}) => {
  const context = await getContext(payload, SUBTASK_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const task = await getCollaborativeTask(context, taskId)

    if (task && !canModifySubtasks(task))
      return { success: false, code: 'TASK_CLOSED', error: context.translations.messages.subtasksLocked }

    const subtask = task
      ? await prisma.tasksubtask.findFirst({
          where: { id: normalizeId(subtaskId), task_id: task.id },
          select: { id: true, title: true, parent_id: true }
        })
      : null

    if (!subtask) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    // Children are removed by the self-relation's cascading delete rule.
    await prisma.$transaction([
      prisma.tasksubtask.delete({ where: { id: subtask.id } }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_SUBTASK_DELETED',
          module: 'TASKS',
          details: { taskId: task.id, subtaskId: subtask.id, parentId: subtask.parent_id, title: subtask.title }
        }
      })
    ])
    revalidateTasks()

    return {
      success: true,
      message: context.translations.messages.subtaskDeleted || context.translations.messages.subtaskUpdated
    }
  } catch {
    return { success: false, code: 'SUBTASK_DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const addTaskAttachment = async (taskId, payload = {}) => {
  const context = await getContext(payload, ATTACHMENT_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const type = payload.attachment_type === 'LINK' ? 'LINK' : 'FILE'
  const name = typeof payload.name === 'string' ? payload.name.trim().slice(0, 191) : ''
  const url = typeof payload.url === 'string' ? payload.url.trim() : ''

  const validUrl =
    type === 'LINK' ? /^https?:\/\//i.test(url) : /^\/uploads\/task-attachments\/[a-zA-Z0-9._-]+$/.test(url)

  if (!name || !validUrl)
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.attachmentInvalid }

  try {
    const task = await getCollaborativeTask(context, taskId)

    if (!task) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    const created = await prisma.taskattachment.create({
      data: {
        task_id: task.id,
        created_by_user_id: context.session.user.id,
        attachment_type: type,
        name,
        url,
        mime_type: typeof payload.mime_type === 'string' ? payload.mime_type.slice(0, 191) : null,
        file_size: Number.isInteger(payload.file_size) ? payload.file_size : null
      },
      select: { id: true }
    })

    revalidateTasks()

    return { success: true, data: created, message: context.translations.messages.attachmentAdded }
  } catch {
    return { success: false, code: 'ATTACHMENT_CREATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateTaskAttachment = async (taskId, attachmentId, payload = {}) => {
  const context = await getContext(payload, ATTACHMENT_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const type = payload.attachment_type === 'LINK' ? 'LINK' : 'FILE'
  const name = typeof payload.name === 'string' ? payload.name.trim().slice(0, 191) : ''
  const url = typeof payload.url === 'string' ? payload.url.trim() : ''

  const validUrl =
    type === 'LINK' ? /^https?:\/\//i.test(url) : /^\/uploads\/task-attachments\/[a-zA-Z0-9._-]+$/.test(url)

  if (!name || !validUrl)
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.attachmentInvalid }

  try {
    const task = await getCollaborativeTask(context, taskId)

    const attachment = task
      ? await prisma.taskattachment.findFirst({
          where: { id: normalizeId(attachmentId), task_id: task.id },
          select: { id: true }
        })
      : null

    if (!attachment) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    await prisma.taskattachment.update({
      where: { id: attachment.id },
      data: {
        attachment_type: type,
        name,
        url,
        mime_type: type === 'FILE' && typeof payload.mime_type === 'string' ? payload.mime_type.slice(0, 191) : null,
        file_size: type === 'FILE' && Number.isInteger(payload.file_size) ? payload.file_size : null
      }
    })
    revalidateTasks()

    return {
      success: true,
      message: context.translations.messages.attachmentUpdated || context.translations.messages.attachmentAdded
    }
  } catch {
    return { success: false, code: 'ATTACHMENT_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteTaskAttachment = async (taskId, attachmentId, payload = {}) => {
  const context = await getContext(payload, ATTACHMENT_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const task = await getCollaborativeTask(context, taskId)

    const attachment = task
      ? await prisma.taskattachment.findFirst({
          where: { id: normalizeId(attachmentId), task_id: task.id },
          select: { id: true }
        })
      : null

    if (!attachment) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    await prisma.taskattachment.delete({ where: { id: attachment.id } })
    revalidateTasks()

    return {
      success: true,
      message: context.translations.messages.attachmentDeleted || context.translations.messages.attachmentAdded
    }
  } catch {
    return { success: false, code: 'ATTACHMENT_DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateTaskComment = async (taskId, commentId, payload = {}) => {
  const context = await getContext(payload, COMMENT_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const body = typeof payload.body === 'string' ? payload.body.trim() : ''

  if (!body || body.length > 5000)
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.commentInvalid }

  try {
    const task = await getCollaborativeTask(context, taskId)

    const comment = task
      ? await prisma.taskcomment.findFirst({
          where: { id: normalizeId(commentId), task_id: task.id },
          select: { id: true }
        })
      : null

    if (!comment) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    await prisma.$transaction([
      prisma.taskcomment.update({ where: { id: comment.id }, data: { body } }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_COMMENT_UPDATED',
          module: 'TASKS',
          details: { taskId: task.id, commentId: comment.id }
        }
      })
    ])
    revalidateTasks()

    return {
      success: true,
      message: context.translations.messages.commentUpdated || context.translations.messages.commentAdded
    }
  } catch {
    return { success: false, code: 'COMMENT_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteTaskComment = async (taskId, commentId, payload = {}) => {
  const context = await getContext(payload, COMMENT_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const task = await getCollaborativeTask(context, taskId)

    const comment = task
      ? await prisma.taskcomment.findFirst({
          where: { id: normalizeId(commentId), task_id: task.id },
          select: { id: true }
        })
      : null

    if (!comment) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    await prisma.$transaction([
      prisma.taskcomment.delete({ where: { id: comment.id } }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_COMMENT_DELETED',
          module: 'TASKS',
          details: { taskId: task.id, commentId: comment.id }
        }
      })
    ])
    revalidateTasks()

    return {
      success: true,
      message: context.translations.messages.commentDeleted || context.translations.messages.commentAdded
    }
  } catch {
    return { success: false, code: 'COMMENT_DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const addTaskComment = async (taskId, payload = {}) => {
  const context = await getContext(payload, COMMENT_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  if (!context.staffId)
    return { success: false, code: 'STAFF_PROFILE_REQUIRED', error: context.translations.messages.staffProfileRequired }
  const body = typeof payload.body === 'string' ? payload.body.trim() : ''

  if (!body || body.length > 5000)
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.commentInvalid }

  try {
    const task = await getCollaborativeTask(context, taskId)

    if (!task) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    const created = await prisma.$transaction(async transaction => {
      const comment = await transaction.taskcomment.create({
        data: { task_id: task.id, author_id: context.staffId, body },
        select: { id: true }
      })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_COMMENT_ADDED',
          module: 'TASKS',
          details: {
            taskId: task.id,
            commentId: comment.id,
            mentions: [...body.matchAll(/@([\p{L}\p{N}_. -]+)/gu)].map(match => match[1].trim())
          }
        }
      })

      return comment
    })

    revalidateTasks()

    return { success: true, data: created, message: context.translations.messages.commentAdded }
  } catch {
    return { success: false, code: 'COMMENT_CREATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteTask = async (taskId, payload = {}) => {
  const context = await getContext(payload, DELETE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const id = normalizeId(taskId)

  try {
    const task = await prisma.task.findFirst({
      where: { AND: [{ id }, visibilityWhere(context)] },
      select: {
        id: true,
        title: true,
        status: { select: { value: true } },
        _count: { select: { time_logs: true, timesheets: true, comments: true, attachments: true, subtasks: true } }
      }
    })

    if (!task) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    if (
      task.status?.value !== 'TO_DO' ||
      task._count.time_logs ||
      task._count.timesheets ||
      task._count.comments ||
      task._count.attachments ||
      task._count.subtasks
    ) {
      return {
        success: false,
        code: 'TASK_HISTORY_ARCHIVE_REQUIRED',
        error: context.translations.messages.archiveRequired
      }
    }

    await prisma.$transaction([
      prisma.task.delete({ where: { id } }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TASK_DELETED',
          module: 'TASKS',
          details: { taskId: id, title: task.title }
        }
      })
    ])
    revalidateTasks()

    return { success: true, message: context.translations.messages.deleted }
  } catch {
    return { success: false, code: 'DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}
