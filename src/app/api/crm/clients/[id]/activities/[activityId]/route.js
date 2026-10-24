import { authorizeAction } from '@/libs/actionAuthorization'
import { CRM_CLIENT_ACTIVITY_CREATE_PERMISSIONS } from '@/libs/crmClients'
import { prisma } from '@/libs/prisma'
import { getDictionary } from '@/utils/getDictionary'

export async function PATCH(request, context) {
  const { id, activityId } = await context.params
  const payload = await request.json().catch(() => ({}))
  const locale = ['en', 'fa', 'ps'].includes(payload.locale) ? payload.locale : 'en'

  const [authorization, translations] = await Promise.all([
    authorizeAction(CRM_CLIENT_ACTIVITY_CREATE_PERMISSIONS),
    getDictionary(locale)
  ])

  const dictionary = translations.crmClients

  if (!authorization.authorized)
    return Response.json(
      { success: false, error: dictionary.messages.forbidden },
      { status: authorization.code === 'FORBIDDEN' ? 403 : 401 }
    )

  if (typeof payload.is_completed !== 'boolean')
    return Response.json({ success: false, error: dictionary.validation.invalid }, { status: 400 })

  try {
    const [client, activity] = await Promise.all([
      prisma.crmclient.findUnique({ where: { id }, select: { id: true } }),
      prisma.crmactivity.findFirst({ where: { id: activityId, client_id: id }, select: { id: true, is_completed: true } })
    ])

    if (!client) return Response.json({ success: false, error: dictionary.messages.notFound }, { status: 404 })
    if (!activity) return Response.json({ success: false, error: dictionary.messages.activityNotFound }, { status: 404 })

    if (activity.is_completed !== payload.is_completed) {
      await prisma.$transaction([
        prisma.crmactivity.update({ where: { id: activityId }, data: { is_completed: payload.is_completed } }),
        prisma.auditlog.create({
          data: {
            user_id: authorization.session.user.id,
            action: 'CRM_CLIENT_ACTIVITY_COMPLETION_UPDATED',
            module: 'CRM',
            details: { clientId: id, activityId, previousCompleted: activity.is_completed, completed: payload.is_completed }
          }
        })
      ])
    }

    return Response.json({ success: true, message: dictionary.messages.activityUpdated })
  } catch (error) {
    console.error('CRM client activity completion update failed', error)

    return Response.json({ success: false, error: dictionary.messages.operationFailed }, { status: 500 })
  }
}
