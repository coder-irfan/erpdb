import { Prisma } from '@prisma/client'
import sanitizeHtml from 'sanitize-html'
import { safeParse } from 'valibot'

import { authorizeAction } from '@/libs/actionAuthorization'
import { hasAgencyServices } from '@/libs/appMode'
import { getCrmDateRange } from '@/libs/crmDateRange'
import { SYSTEM_STATUS_VALUES } from '@/data/systemStatuses'
import {
  CRM_CREATE_PERMISSIONS,
  CRM_READ_PERMISSIONS,
  leadInclude,
  normalizeLead,
  parseOptionalDate
} from '@/libs/crmLeads'
import { prisma } from '@/libs/prisma'
import { createLeadSchema } from '@/schemas/crm/leads'
import {
  SYSTEM_BASE_CURRENCY,
  convertToBaseCurrency,
  sumBaseAtLockedRatesToUsd,
  toFiniteNumber
} from '@/utils/formatCurrency'
import { getDictionary } from '@/utils/getDictionary'
import { hasPermission } from '@/utils/rbac'

const MAX_PAGE_SIZE = 200
const LEAD_STATUS_VALUES = SYSTEM_STATUS_VALUES.LEAD_STATUS
const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')
const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })
const agencyServicesEnabled = hasAgencyServices()

const getContext = async (request, permissions) => {
  const locale = localeFrom(request.nextUrl.searchParams.get('locale'))
  const [authorization, dictionary] = await Promise.all([authorizeAction(permissions), getDictionary(locale)])

  return { authorization, dictionary: dictionary.crmLeads, locale }
}

const cleanText = value => sanitizeHtml(value || '', { allowedTags: [], allowedAttributes: {} }).trim()

export async function GET(request) {
  const { authorization, dictionary } = await getContext(request, CRM_READ_PERMISSIONS)

  if (!authorization.authorized) {
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )
  }

  const params = request.nextUrl.searchParams
  const view = params.get('view') === 'kanban' ? 'kanban' : 'table'
  const search = (params.get('search') || '').trim()
  const statusId = params.get('status_id') || ''
  const sourceId = params.get('source_id') || ''
  const assignedToId = params.get('assigned_to_id') || ''

  const dateRange = getCrmDateRange(
    params.get('date_range') || 'ALL',
    params.get('start_date') || '',
    params.get('end_date') || ''
  )

  const reportMode = params.get('report') === 'true'
  const includeSummary = params.get('include_summary') === 'true'
  const page = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1)
  const requestedLimit = Number.parseInt(params.get('limit') || '10', 10) || 10
  const limit = view === 'kanban' ? MAX_PAGE_SIZE : Math.min(MAX_PAGE_SIZE, Math.max(1, requestedLimit))

  const where = {
    ...(!agencyServicesEnabled && { service_type_id: null }),
    ...(statusId && { status_id: statusId }),
    ...(sourceId && { source_id: sourceId }),
    ...(assignedToId && { assigned_to_id: assignedToId }),
    ...(dateRange && { created_at: dateRange }),
    ...(search && {
      OR: [
        { title: { contains: search } },
        { company_name: { contains: search } },
        { contact_name: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } }
      ]
    })
  }

  try {
    const [leads, totalCount, summaryLeads, statuses, sources, staff, countries, serviceTypes] = await Promise.all([
      prisma.crmlead.findMany({
        where,
        include: leadInclude,
        orderBy: { created_at: 'desc' },
        ...(reportMode ? {} : { skip: view === 'kanban' ? 0 : (page - 1) * limit, take: limit })
      }),
      prisma.crmlead.count({ where }),
      includeSummary
        ? prisma.crmlead.findMany({
            where,
            select: {
              amount_base: true,
              exchange_rate: true,
              next_follow_up_date: true,
              client_id: true,
              converted_client: { select: { id: true } },
              status: { select: { value: true } }
            }
          })
        : Promise.resolve(null),
      prisma.option.findMany({
        where: { category: 'LEAD_STATUS', value: { in: LEAD_STATUS_VALUES }, is_active: true },
        select: { id: true, label: true, value: true, color_code: true },
        orderBy: { sort_order: 'asc' }
      }),
      prisma.option.findMany({
        where: { category: 'LEAD_SOURCE', is_active: true },
        select: { id: true, label: true, value: true, color_code: true },
        orderBy: { sort_order: 'asc' }
      }),
      prisma.hrmstaff.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true, first_name: true, last_name: true, position: true },
        orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }]
      }),
      prisma.option.findMany({
        where: { category: 'COUNTRY', is_active: true },
        select: { id: true, label: true, value: true },
        orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
      }),
      agencyServicesEnabled
        ? prisma.option.findMany({
            where: { category: 'CONTRACT_SERVICE_TYPE', is_active: true },
            select: { id: true, label: true, value: true },
            orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
          })
        : Promise.resolve([])
    ])

    const today = new Date()
    const startOfToday = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()))
    const endOfToday = new Date(startOfToday.getTime() + 86_400_000 - 1)
    const activeLeads = summaryLeads?.filter(lead => !['WON', 'LOST'].includes(lead.status.value)) || []
    const convertedCount = summaryLeads?.filter(lead => lead.client_id || lead.converted_client).length || 0

    return Response.json({
      success: true,
      data: {
        leads: leads.map(lead => {
          const normalizedLead = normalizeLead(lead)

          normalizedLead.has_activity_history = lead.activities.length > 0
          if (!hasPermission(authorization.session, 'crm_lead_activities:read')) normalizedLead.activities = []

          return normalizedLead
        }),
        totalCount,
        page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
        ...(includeSummary && {
          summary: {
            totalActive: activeLeads.length,
            pipelineValue: activeLeads.reduce((total, lead) => total + toFiniteNumber(lead.amount_base), 0).toFixed(2),
            pipelineValueUsd: sumBaseAtLockedRatesToUsd(activeLeads),
            followUpsToday: activeLeads.filter(
              lead =>
                lead.next_follow_up_date &&
                lead.next_follow_up_date >= startOfToday &&
                lead.next_follow_up_date <= endOfToday
            ).length,
            wonDeals: summaryLeads.filter(lead => lead.status.value === 'WON').length,
            conversionRate: summaryLeads.length ? Number(((convertedCount / summaryLeads.length) * 100).toFixed(2)) : 0
          }
        }),
        options: {
          statuses,
          sources,
          staff: staff.map(item => ({ ...item, full_name: `${item.first_name} ${item.last_name}`.trim() })),
          countries,
          serviceTypes
        }
      }
    })
  } catch (error) {
    console.error('CRM leads query failed', error)

    return errorResponse(dictionary.messages.loadFailed, 500, 'LEADS_LOAD_FAILED')
  }
}

export async function POST(request) {
  const { authorization, dictionary } = await getContext(request, CRM_CREATE_PERMISSIONS)

  if (!authorization.authorized) {
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )
  }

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

    const [source, status, assignedStaff, country, serviceType] = await Promise.all([
      prisma.option.findFirst({
        where: { id: values.source_id, category: 'LEAD_SOURCE', is_active: true },
        select: { id: true }
      }),
      prisma.option.findFirst({
        where: { id: values.status_id, category: 'LEAD_STATUS', value: { in: LEAD_STATUS_VALUES }, is_active: true },
        select: { id: true, value: true }
      }),
      values.assigned_to_id
        ? prisma.hrmstaff.findFirst({ where: { id: values.assigned_to_id, status: 'ACTIVE' }, select: { id: true } })
        : null,
      values.country_id
        ? prisma.option.findFirst({
            where: { id: values.country_id, category: 'COUNTRY', is_active: true },
            select: { id: true }
          })
        : null,
      agencyServicesEnabled
        ? prisma.option.findFirst({
            where: { id: values.service_type_id, category: 'CONTRACT_SERVICE_TYPE', is_active: true },
            select: { id: true }
          })
        : null
    ])

    if (
      !source ||
      !status ||
      (agencyServicesEnabled && !serviceType) ||
      (values.assigned_to_id && !assignedStaff) ||
      (values.country_id && !country)
    )
      return errorResponse(dictionary.messages.invalidRelations, 400, 'INVALID_RELATIONS')
    if (status.value !== 'NEW')
      return errorResponse(dictionary.messages.newLeadStatusRequired, 409, 'NEW_STATUS_REQUIRED')

    const lead = await prisma.$transaction(async transaction => {
      const created = await transaction.crmlead.create({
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
          action: 'CRM_LEAD_CREATED',
          module: 'CRM',
          details: { leadId: created.id }
        }
      })

      return created
    })

    return Response.json(
      { success: true, data: normalizeLead(lead), message: dictionary.messages.created },
      { status: 201 }
    )
  } catch (error) {
    console.error('CRM lead creation failed', error)

    return errorResponse(dictionary.messages.operationFailed, 500, 'LEAD_CREATE_FAILED')
  }
}
