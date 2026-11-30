'use server'

import { revalidatePath } from 'next/cache'

import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { getTeamsDictionary } from '@/data/dictionaries/teams'
import { authorizeAction } from '@/libs/actionAuthorization'
import { activeStaffWorkWhere } from '@/libs/hrmWorkEligibility'
import { prisma } from '@/libs/prisma'
import { teamSchema } from '@/schemas/hrm/teams'

const READ_PERMISSIONS = ['hrm_team:read']
const MANAGE_PERMISSIONS = ['hrm_team:manage']
const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)

const uniqueIds = values => [
  ...new Set(
    (Array.isArray(values) ? values : [])
      .filter(value => typeof value === 'string' && value.trim())
      .map(value => value.trim())
  )
]

const fullName = staff => (staff ? { ...staff, full_name: `${staff.first_name} ${staff.last_name}`.trim() } : null)

const staffSelect = {
  id: true,
  first_name: true,
  last_name: true,
  position: true,
  profile_image: true,
  user: { select: { image: true } }
}

const contextFor = async (payload, permissions) => {
  const locale = normalizeLocale(payload?.locale)
  const dictionary = getTeamsDictionary(locale)
  const authorization = await authorizeAction(permissions)

  if (!authorization.authorized)
    return {
      authorized: false,
      code: authorization.code,
      error:
        authorization.code === 'UNAUTHENTICATED' ? dictionary.messages.unauthenticated : dictionary.messages.forbidden,
      dictionary
    }

  return { authorized: true, session: authorization.session, dictionary }
}

const activeStaffWhere = activeStaffWorkWhere({ startDate: new Date() })

const teamSelect = {
  id: true,
  name: true,
  description: true,
  leader_staff_id: true,
  is_active: true,
  created_at: true,
  leader: { select: staffSelect },
  members: {
    select: { id: true, staff_id: true, assigned_at: true, staff: { select: staffSelect } },
    orderBy: { assigned_at: 'asc' }
  },
  _count: { select: { projects: true } }
}

const normalizeTeam = team => ({
  ...team,
  created_at: team.created_at.toISOString(),
  leader: fullName(team.leader),
  members: team.members.map(member => ({
    ...member,
    assigned_at: member.assigned_at.toISOString(),
    staff: fullName(member.staff)
  }))
})

const revalidateTeams = () => {
  revalidatePath('/[lang]/hrm', 'page')
  revalidatePath('/[lang]/projects', 'page')
  revalidatePath('/[lang]/tasks', 'page')
}

export const getTeams = async (payload = {}) => {
  const context = await contextFor(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const search = typeof payload.search === 'string' ? payload.search.trim() : ''
  const includeArchived = payload.includeArchived === true

  try {
    const teams = await prisma.hrmteam.findMany({
      where: { ...(includeArchived ? {} : { is_active: true }), ...(search ? { name: { contains: search } } : {}) },
      select: teamSelect,
      orderBy: [{ is_active: 'desc' }, { name: 'asc' }]
    })

    return { success: true, data: { teams: teams.map(normalizeTeam) } }
  } catch {
    return { success: false, code: 'LOAD_FAILED', error: context.dictionary.messages.loadFailed }
  }
}

export const getTeamFormOptions = async (payload = {}) => {
  const context = await contextFor(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const staff = await prisma.hrmstaff.findMany({
      where: activeStaffWhere,
      select: staffSelect,
      orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }]
    })

    return { success: true, data: { staff: staff.map(fullName) } }
  } catch {
    return { success: false, code: 'OPTIONS_LOAD_FAILED', error: context.dictionary.messages.loadFailed }
  }
}

const validateStaff = async (leaderId, memberIds) => {
  const ids = uniqueIds([leaderId, ...memberIds])
  const count = await prisma.hrmstaff.count({ where: { id: { in: ids }, ...activeStaffWhere } })

  return count === ids.length
}

const saveTeam = async (id, payload = {}) => {
  const context = await contextFor(payload, MANAGE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = safeParse(teamSchema(context.dictionary.validation), payload)

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message }

  const values = validation.output
  const memberIds = uniqueIds(values.member_ids)
  const activeStaff = await validateStaff(values.leader_staff_id, memberIds)

  if (!activeStaff)
    return { success: false, code: 'VALIDATION_ERROR', error: context.dictionary.validation.invalidMembers }

  try {
    const team = await prisma.$transaction(async transaction => {
      const result = id
        ? await transaction.hrmteam.update({
            where: { id },
            data: {
              name: values.name,
              description: values.description || null,
              leader_staff_id: values.leader_staff_id
            },
            select: { id: true }
          })
        : await transaction.hrmteam.create({
            data: {
              name: values.name,
              description: values.description || null,
              leader_staff_id: values.leader_staff_id
            },
            select: { id: true }
          })

      await transaction.hrmteammember.deleteMany({ where: { team_id: result.id, staff_id: { notIn: memberIds } } })
      if (memberIds.length)
        await transaction.hrmteammember.createMany({
          data: memberIds.map(staff_id => ({ team_id: result.id, staff_id })),
          skipDuplicates: true
        })

      // Adding someone to a permanent team also makes them available on its
      // already-attached projects. We never remove existing project members:
      // their historical tasks and time records must stay intact.
      const attachedProjects = await transaction.projectteam.findMany({
        where: { team_id: result.id },
        select: { project_id: true }
      })

      const projectStaffIds = uniqueIds([values.leader_staff_id, ...memberIds])

      if (attachedProjects.length && projectStaffIds.length)
        await transaction.projectmember.createMany({
          data: attachedProjects.flatMap(project =>
            projectStaffIds.map(staff_id => ({ project_id: project.project_id, staff_id }))
          ),
          skipDuplicates: true
        })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: id ? 'TEAM_UPDATED' : 'TEAM_CREATED',
          module: 'HRM',
          details: { teamId: result.id, leaderStaffId: values.leader_staff_id, memberIds }
        }
      })

      return result
    })

    revalidateTeams()

    return {
      success: true,
      data: team,
      message: id ? context.dictionary.messages.updated : context.dictionary.messages.created
    }
  } catch (error) {
    if (error?.code === 'P2002')
      return { success: false, code: 'DUPLICATE', error: context.dictionary.validation.duplicateName }

    return { success: false, code: 'SAVE_FAILED', error: context.dictionary.messages.operationFailed }
  }
}

export const createTeam = async payload => saveTeam(null, payload)
export const updateTeam = async (id, payload) => saveTeam(id, payload)

export const setTeamStatus = async (id, isActive, payload = {}) => {
  const context = await contextFor(payload, MANAGE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    await prisma.$transaction([
      prisma.hrmteam.update({ where: { id }, data: { is_active: Boolean(isActive) } }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: isActive ? 'TEAM_RESTORED' : 'TEAM_ARCHIVED',
          module: 'HRM',
          details: { teamId: id }
        }
      })
    ])
    revalidateTeams()

    return {
      success: true,
      message: isActive ? context.dictionary.messages.restored : context.dictionary.messages.archived
    }
  } catch {
    return { success: false, code: 'STATUS_FAILED', error: context.dictionary.messages.operationFailed }
  }
}

export const deleteTeam = async (id, payload = {}) => {
  const context = await contextFor(payload, MANAGE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const team = await prisma.hrmteam.findUnique({
      where: { id },
      select: { id: true, _count: { select: { projects: true } } }
    })

    if (!team) return { success: false, code: 'NOT_FOUND', error: context.dictionary.messages.operationFailed }
    if (team._count.projects > 0)
      return {
        success: false,
        code: 'TEAM_IN_USE',
        error: context.dictionary.messages.deleteInUse || 'This team is attached to a project and cannot be deleted.'
      }

    await prisma.$transaction([
      prisma.hrmteam.delete({ where: { id } }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'TEAM_DELETED',
          module: 'HRM',
          details: { teamId: id }
        }
      })
    ])
    revalidateTeams()

    return { success: true, message: context.dictionary.messages.deleted || 'Team deleted successfully.' }
  } catch {
    return { success: false, code: 'DELETE_FAILED', error: context.dictionary.messages.operationFailed }
  }
}
