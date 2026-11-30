import { Prisma } from '@prisma/client'
import sanitizeHtml from 'sanitize-html'
import { safeParse } from 'valibot'

import { authorizeAction } from '@/libs/actionAuthorization'
import { hasAgencyServices } from '@/libs/appMode'
import { SYSTEM_STATUS_VALUES } from '@/data/systemStatuses'
import {
  CRM_DELETE_PERMISSIONS,
  CRM_UPDATE_PERMISSIONS,
  leadInclude,
  normalizeLead,
  parseOptionalDate
} from '@/libs/crmLeads'
import { prisma } from '@/libs/prisma'
import { createLeadSchema } from '@/schemas/crm/leads'
import { SYSTEM_BASE_CURRENCY, convertToBaseCurrency } from '@/utils/formatCurrency'
import { getDictionary } from '@/utils/getDictionary'

const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')
const LEAD_STATUS_VALUES = SYSTEM_STATUS_VALUES.LEAD_STATUS
const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })
const cleanText = value => sanitizeHtml(value || '', { allowedTags: [], allowedAttributes: {} }).trim()
const agencyServicesEnabled = hasAgencyServices()

const getContext = async (request, permissions) => {
  const locale = localeFrom(request.nextUrl.searchParams.get('locale'))
  const [authorization, translations] = await Promise.all([authorizeAction(permissions), getDictionary(locale)])

  return { authorization, dictionary: translations.crmLeads }
}

export async function PUT(request, context) {
  const { id } = await context.params
  const { authorization, dictionary } = await getContext(request, CRM_UPDATE_PERMISSIONS)

  if (!authorization.authorized)
    return errorResponse(
      dictionary.messages.forbidden,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  try {
    const payload = await request.json()

    const parsed = safeParse(createLeadSchema(dictionary.validation, { requireService: agencyServicesEnabled }), {
      ...payload,
      estimated_value: Number(payload.estimated_value || 0),
      exchange_rate: Number(payload.exchange_rate)
    })

    if (!parsed.success)
      return errorResponse(parsed.issues[0]?.message || dictionary.validation.invalid, 400, 'VALIDATION_ERROR')

    const values = parsed.output

    const existing = await prisma.crmlead.findUnique({
      where: { id },
      select: {
        id: true,
        country_id: true,
        service_type_id: true,
        client_id: true,
        currency: true,
        exchange_rate: true,
        status_id: true,
        title: true,
        contact_name: true,
        company_name: true,
        email: true,
        phone: true,
        source_id: true,
        assigned_to_id: true,
        estimated_value: true,
        next_follow_up_date: true,
        notes: true,
        converted_client: { select: { id: true } }
      }
    })

    const [source, status, assignedStaff, country, serviceType] = await Promise.all([
      prisma.option.findFirst({
        where: { id: values.source_id, category: 'LEAD_SOURCE', is_active: true },
        select: { id: true }
      }),
      prisma.option.findFirst({
        where: { id: values.status_id, category: 'LEAD_STATUS', value: { in: LEAD_STATUS_VALUES }, is_active: true },
        select: { id: true }
      }),
      values.assigned_to_id
        ? prisma.hrmstaff.findFirst({ where: { id: values.assigned_to_id, status: 'ACTIVE' }, select: { id: true } })
        : null,
      values.country_id
        ? prisma.option.findFirst({
            where: {
              id: values.country_id,
              category: 'COUNTRY',
              ...(existing?.country_id === values.country_id ? {} : { is_active: true })
            },
            select: { id: true }
          })
        : null,
      agencyServicesEnabled
        ? prisma.option.findFirst({
            where: {
              id: values.service_type_id,
              category: 'CONTRACT_SERVICE_TYPE',
              ...(existing?.service_type_id === values.service_type_id ? {} : { is_active: true })
            },
            select: { id: true }
          })
        : null
    ])

    if (!existing) return errorResponse(dictionary.messages.notFound, 404, 'LEAD_NOT_FOUND')
    if (!agencyServicesEnabled && existing.service_type_id)
      return errorResponse(dictionary.messages.notFound, 404, 'LEAD_NOT_FOUND')
    if (existing.converted_client || existing.client_id)
      return errorResponse(dictionary.messages.leadLocked, 409, 'LEAD_LOCKED')
    if (values.status_id !== existing.status_id)
      return errorResponse(dictionary.messages.invalidTransition, 409, 'INVALID_LEAD_TRANSITION')
    if (
      !source ||
      !status ||
      (agencyServicesEnabled && !serviceType) ||
      (values.assigned_to_id && !assignedStaff) ||
      (values.country_id && !country)
    )
      return errorResponse(dictionary.messages.invalidRelations, 400, 'INVALID_RELATIONS')

    const lead = await prisma.$transaction(async transaction => {
      const updated = await transaction.crmlead.update({
        where: { id },
        data: {
          title: cleanText(values.title),
          contact_name: cleanText(values.contact_name),
          company_name: cleanText(values.company_name) || null,
          email: values.email.toLowerCase(),
          phone: cleanText(values.phone) || null,
          country_id: values.country_id || null,
          source_id: values.source_id,
          status_id: values.status_id,
          service_type_id: agencyServicesEnabled ? serviceType.id : null,
          assigned_to_id: values.assigned_to_id || null,
          estimated_value: new Prisma.Decimal(values.estimated_value),
          currency: values.currency,
          exchange_rate: new Prisma.Decimal(values.exchange_rate),
          amount_base: new Prisma.Decimal(
            convertToBaseCurrency(values.estimated_value, values.currency, values.exchange_rate, SYSTEM_BASE_CURRENCY)
          ),
          next_follow_up_date: parseOptionalDate(values.next_follow_up_date),
          notes: cleanText(values.notes) || null
        },
        include: leadInclude
      })

      await transaction.auditlog.create({
        data: {
          user_id: authorization.session.user.id,
          action: 'CRM_LEAD_UPDATED',
          module: 'CRM',
          details: {
            leadId: id,
            previousValues: {
              title: existing.title,
              contact_name: existing.contact_name,
              company_name: existing.company_name,
              email: existing.email,
              phone: existing.phone,
              country_id: existing.country_id,
              source_id: existing.source_id,
              assigned_to_id: existing.assigned_to_id,
              estimated_value: existing.estimated_value?.toString() || '0',
              currency: existing.currency,
              exchange_rate: existing.exchange_rate.toString(),
              next_follow_up_date: existing.next_follow_up_date?.toISOString() || null,
              notes: existing.notes
            },
            newValues: {
              title: cleanText(values.title),
              contact_name: cleanText(values.contact_name),
              company_name: cleanText(values.company_name) || null,
              email: values.email.toLowerCase(),
              phone: cleanText(values.phone) || null,
              country_id: values.country_id || null,
              source_id: values.source_id,
              assigned_to_id: values.assigned_to_id || null,
              estimated_value: String(values.estimated_value),
              currency: values.currency,
              exchange_rate: String(values.exchange_rate),
              next_follow_up_date: parseOptionalDate(values.next_follow_up_date)?.toISOString() || null,
              notes: cleanText(values.notes) || null
            }
          }
        }
      })

      return updated
    })

    return Response.json({ success: true, data: normalizeLead(lead), message: dictionary.messages.updated })
  } catch (error) {
    console.error('CRM lead update failed', error)

    return errorResponse(dictionary.messages.operationFailed, 500, 'LEAD_UPDATE_FAILED')
  }
}

export async function DELETE(request, context) {
  const { id } = await context.params
  const { authorization, dictionary } = await getContext(request, CRM_DELETE_PERMISSIONS)

  if (!authorization.authorized)
    return errorResponse(
      dictionary.messages.forbidden,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  try {
    const lead = await prisma.crmlead.findUnique({
      where: { id },
      select: {
        id: true,
        converted_client: { select: { id: true } },
        client_id: true,
        contracts: { select: { id: true }, take: 1 },
        activities: { select: { id: true }, take: 1 },
        status: { select: { value: true } }
      }
    })

    if (!lead) return errorResponse(dictionary.messages.notFound, 404, 'LEAD_NOT_FOUND')
    if (
      lead.converted_client ||
      lead.client_id ||
      lead.contracts.length ||
      lead.activities.length ||
      lead.status.value !== 'NEW'
    )
      return errorResponse(dictionary.messages.deleteBlocked, 409, 'LEAD_IN_USE')

    await prisma.$transaction([
      prisma.crmlead.delete({ where: { id } }),
      prisma.auditlog.create({
        data: {
          user_id: authorization.session.user.id,
          action: 'CRM_LEAD_DELETED',
          module: 'CRM',
          details: { leadId: id }
        }
      })
    ])

    return Response.json({ success: true, message: dictionary.messages.deleted })
  } catch (error) {
    console.error('CRM lead deletion failed', error)

    return errorResponse(dictionary.messages.operationFailed, 500, 'LEAD_DELETE_FAILED')
  }
}
