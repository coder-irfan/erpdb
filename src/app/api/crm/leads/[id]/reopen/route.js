import sanitizeHtml from 'sanitize-html'

import { authorizeAction } from '@/libs/actionAuthorization'
import { canReopenLead, CRM_STATUS_PERMISSIONS, getCurrentStaffId } from '@/libs/crmLeads'
import { prisma } from '@/libs/prisma'
import { getDictionary } from '@/utils/getDictionary'

const cleanText = value => sanitizeHtml(value || '', { allowedTags: [], allowedAttributes: {} }).trim()

export async function POST(request, context) {
  const { id } = await context.params
  const payload = await request.json().catch(() => ({}))
  const locale = ['en', 'fa', 'ps'].includes(payload.locale) ? payload.locale : 'en'
  const [authorization, translations] = await Promise.all([authorizeAction(CRM_STATUS_PERMISSIONS), getDictionary(locale)])
  const dictionary = translations.crmLeads
  const reason = cleanText(payload.reason)

  if (!authorization.authorized)
    return Response.json(
      { success: false, error: dictionary.messages.forbidden },
      { status: authorization.code === 'FORBIDDEN' ? 403 : 401 }
    )

  if (!reason) return Response.json({ success: false, error: dictionary.validation.reasonRequired }, { status: 400 })
  if (reason.length > 2000)
    return Response.json({ success: false, error: dictionary.validation.reasonTooLong }, { status: 400 })

  try {
    const [lead, newStatus, staffId] = await Promise.all([
      prisma.crmlead.findUnique({
        where: { id },
        select: {
          id: true,
          assigned_to_id: true,
          client_id: true,
          status: { select: { value: true } },
          converted_client: { select: { id: true } }
        }
      }),
      prisma.option.findFirst({
        where: { category: 'LEAD_STATUS', value: 'NEW', is_active: true },
        select: { id: true, label: true }
      }),
      getCurrentStaffId(authorization.session.user.id)
    ])

    if (!lead) return Response.json({ success: false, error: dictionary.messages.notFound }, { status: 404 })
    if (lead.converted_client || lead.client_id)
      return Response.json({ success: false, error: dictionary.messages.leadLocked }, { status: 409 })
    if (!canReopenLead(lead.status.value) || !newStatus)
      return Response.json({ success: false, error: dictionary.messages.invalidTransition }, { status: 409 })

    const activityStaffId = staffId || lead.assigned_to_id

    if (!activityStaffId)
      return Response.json({ success: false, error: dictionary.messages.staffProfileRequired }, { status: 409 })

    await prisma.$transaction(async transaction => {
      await transaction.crmlead.update({ where: { id }, data: { status_id: newStatus.id } })
      await transaction.crmactivity.create({
        data: {
          lead_id: id,
          staff_id: activityStaffId,
          activity_type: 'FOLLOW_UP',
          title: dictionary.activities.reopened,
          description: reason,
          is_completed: true
        }
      })
      await transaction.auditlog.create({
        data: {
          user_id: authorization.session.user.id,
          action: 'CRM_LEAD_REOPENED',
          module: 'CRM',
          details: { leadId: id, fromStatus: lead.status.value, toStatus: 'NEW', reason }
        }
      })
    })

    return Response.json({ success: true, message: dictionary.messages.reopened })
  } catch (error) {
    console.error('CRM lead reopen failed', error)

    return Response.json({ success: false, error: dictionary.messages.operationFailed }, { status: 500 })
  }
}
