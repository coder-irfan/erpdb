import 'server-only'

import { canReopenLead, canTransitionLead, CLOSED_LEAD_STATUSES, LEAD_PIPELINE_TRANSITIONS } from '@/data/crmLeadPipeline'
import { prisma } from '@/libs/prisma'
import { serializeData } from '@/libs/serialize'

export const CRM_READ_PERMISSIONS = ['crm_lead:read']
export const CRM_CREATE_PERMISSIONS = ['crm_lead:create']
export const CRM_UPDATE_PERMISSIONS = ['crm_lead:update']
export const CRM_STATUS_PERMISSIONS = ['crm_lead:change_status']
export const CRM_CONVERT_PERMISSIONS = ['crm_lead:convert']
export const CRM_ACTIVITY_CREATE_PERMISSIONS = ['crm_lead_activities:create']
export const CRM_DELETE_PERMISSIONS = ['crm_lead:delete']
export const CRM_ACTIVITY_TYPES = ['CALL', 'MEETING', 'EMAIL', 'NOTE', 'FOLLOW_UP']
export { canReopenLead, canTransitionLead, CLOSED_LEAD_STATUSES, LEAD_PIPELINE_TRANSITIONS }

export const getCurrentStaffId = async userId => {
  const staff = await prisma.hrmstaff.findUnique({ where: { user_id: userId }, select: { id: true } })

  return staff?.id || null
}

export const resolveActivityStaffId = async (userId, fallbackStaffIds = []) => {
  const currentStaffId = await getCurrentStaffId(userId)

  return currentStaffId || fallbackStaffIds.find(Boolean) || null
}

export const leadInclude = {
  service_type: { select: { id: true, label: true, value: true } },
  country: { select: { id: true, label: true, value: true } },
  source: { select: { id: true, label: true, value: true, color_code: true } },
  status: { select: { id: true, label: true, value: true, color_code: true } },
  assigned_to: {
    select: {
      id: true,
      first_name: true,
      last_name: true,
      position: true,
      user: { select: { image: true } }
    }
  },
  converted_client: { select: { id: true } },
  activities: {
    select: {
      id: true,
      activity_type: true,
      title: true,
      description: true,
      activity_date: true,
      due_date: true,
      is_completed: true,
      staff: { select: { id: true, first_name: true, last_name: true, position: true } }
    },
    orderBy: { activity_date: 'desc' }
  }
}

const normalizeStaff = staff =>
  staff ? { ...staff, full_name: `${staff.first_name} ${staff.last_name}`.trim() } : null

export const normalizeLead = lead => serializeData({
  ...lead,
  estimated_value: lead.estimated_value?.toFixed(2) || '0.00',
  exchange_rate: lead.exchange_rate.toFixed(4),
  amount_base: lead.amount_base.toFixed(2),
  next_follow_up_date: lead.next_follow_up_date?.toISOString() || null,
  created_at: lead.created_at.toISOString(),
  updated_at: lead.updated_at.toISOString(),
  assigned_to: normalizeStaff(lead.assigned_to),
  activities: lead.activities.map(activity => ({
    ...activity,
    activity_date: activity.activity_date.toISOString(),
    due_date: activity.due_date?.toISOString() || null,
    staff: normalizeStaff(activity.staff)
  }))
})

export const parseOptionalDate = value => (value ? new Date(value) : null)
