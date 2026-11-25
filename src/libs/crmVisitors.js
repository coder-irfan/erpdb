import 'server-only'

import { serializeData } from '@/libs/serialize'

export const CRM_VISITOR_READ_PERMISSIONS = ['crm_visitor:read']
export const CRM_VISITOR_CREATE_PERMISSIONS = ['crm_visitor:create']
export const CRM_VISITOR_UPDATE_PERMISSIONS = ['crm_visitor:update']
export const CRM_VISITOR_CHECKOUT_PERMISSIONS = ['crm_visitor:checkout']
export const CRM_VISITOR_CONVERT_PERMISSIONS = ['crm_visitor:convert']
export const CRM_VISITOR_DELETE_PERMISSIONS = ['crm_visitor:delete']

const normalizeStaff = staff =>
  staff ? { ...staff, full_name: `${staff.first_name} ${staff.last_name}`.trim() } : null

export const normalizeVisitor = visitor => serializeData({
  ...visitor,
  visited_at: visitor.visited_at.toISOString(),
  check_out_time: visitor.check_out_time?.toISOString() || null,
  created_at: visitor.created_at.toISOString(),
  updated_at: visitor.updated_at.toISOString(),
  host_staff: normalizeStaff(visitor.host_staff)
})

export const visitorInclude = {
  host_staff: { select: { id: true, first_name: true, last_name: true, position: true } },
  converted_lead: { select: { id: true, title: true } },
  service_type: { select: { id: true, label: true, value: true } }
}
