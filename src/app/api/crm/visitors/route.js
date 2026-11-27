import sanitizeHtml from 'sanitize-html'
import { safeParse } from 'valibot'

import { authorizeAction } from '@/libs/actionAuthorization'
import { hasAgencyServices } from '@/libs/appMode'
import { getCrmDateRange } from '@/libs/crmDateRange'
import {
  CRM_VISITOR_CREATE_PERMISSIONS,
  CRM_VISITOR_READ_PERMISSIONS,
  normalizeVisitor,
  visitorInclude
} from '@/libs/crmVisitors'
import { prisma } from '@/libs/prisma'
import { createVisitorSchema } from '@/schemas/crm/visitors'
import { getDictionary } from '@/utils/getDictionary'

const MAX_PAGE_SIZE = 100
const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')
const cleanText = value => sanitizeHtml(value || '', { allowedTags: [], allowedAttributes: {} }).trim()
const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })
const agencyServicesEnabled = hasAgencyServices()

const getContext = async (request, permissions) => {
  const locale = localeFrom(request.nextUrl.searchParams.get('locale'))
  const [authorization, dictionary] = await Promise.all([authorizeAction(permissions), getDictionary(locale)])

  return { authorization, dictionary: dictionary.crmVisitors }
}

export async function GET(request) {
  const { authorization, dictionary } = await getContext(request, CRM_VISITOR_READ_PERMISSIONS)

  if (!authorization.authorized)
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  const params = request.nextUrl.searchParams
  const search = (params.get('search') || '').trim()
  const hostStaffId = params.get('host_staff_id') || ''
  const status = ['CHECKED_IN', 'COMPLETED'].includes(params.get('status')) ? params.get('status') : ''

  const dateRange = getCrmDateRange(
    params.get('date_range') || 'TODAY',
    params.get('start_date') || '',
    params.get('end_date') || ''
  )

  const reportMode = params.get('report') === 'true'
  const includeSummary = params.get('include_summary') === 'true'

  const includeOutstandingVisitors =
    !reportMode && (params.get('date_range') || 'TODAY') === 'TODAY' && status !== 'COMPLETED'

  const page = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1)
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(params.get('limit') || '10', 10) || 10))

  const sharedWhere = {
    ...(!agencyServicesEnabled && { service_type_id: null }),
    ...(hostStaffId && { host_staff_id: hostStaffId }),
    ...(search && {
      OR: [
        { full_name: { contains: search } },
        { company_name: { contains: search } },
        { phone: { contains: search } },
        { email: { contains: search } }
      ]
    })
  }

  const where =
    includeOutstandingVisitors && dateRange
      ? {
          ...(status && { status }),
          AND: [
            sharedWhere,
            {
              OR: [
                { visited_at: dateRange },
                { status: 'CHECKED_IN', check_out_time: null, visited_at: { lt: dateRange.gte } }
              ]
            }
          ]
        }
      : { ...sharedWhere, ...(status && { status }), ...(dateRange && { visited_at: dateRange }) }

  const todayWhere = { ...sharedWhere, visited_at: getCrmDateRange('TODAY') }

  try {
    const [
      visitors,
      totalCount,
      totalToday,
      activeGuests,
      completedToday,
      convertedCount,
      staff,
      purposes,
      serviceTypes
    ] = await Promise.all([
      prisma.crmvisitor.findMany({
        where,
        include: visitorInclude,
        orderBy: includeOutstandingVisitors ? { visited_at: 'asc' } : { created_at: 'desc' },
        ...(reportMode ? {} : { skip: (page - 1) * limit, take: limit })
      }),
      prisma.crmvisitor.count({ where }),
      includeSummary ? prisma.crmvisitor.count({ where: todayWhere }) : Promise.resolve(null),
      includeSummary
        ? prisma.crmvisitor.count({ where: { ...sharedWhere, status: 'CHECKED_IN', check_out_time: null } })
        : Promise.resolve(null),
      includeSummary
        ? prisma.crmvisitor.count({ where: { ...todayWhere, status: 'COMPLETED' } })
        : Promise.resolve(null),
      includeSummary
        ? prisma.crmvisitor.count({ where: { ...sharedWhere, converted_lead_id: { not: null } } })
        : Promise.resolve(null),
      prisma.hrmstaff.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true, first_name: true, last_name: true, position: true },
        orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }]
      }),
      prisma.option.findMany({
        where: { category: 'VISITOR_PURPOSE' },
        select: { id: true, label: true, value: true }
      }),
      agencyServicesEnabled
        ? prisma.option.findMany({
            where: { category: 'CONTRACT_SERVICE_TYPE', is_active: true },
            select: { id: true, label: true, value: true },
            orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
          })
        : Promise.resolve([])
    ])

    return Response.json({
      success: true,
      data: {
        visitors: visitors.map(normalizeVisitor),
        totalCount,
        page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
        ...(includeSummary && { summary: { totalToday, activeGuests, completedToday, convertedCount } }),
        options: {
          staff: staff.map(item => ({ ...item, full_name: `${item.first_name} ${item.last_name}`.trim() })),
          purposes,
          serviceTypes
        }
      }
    })
  } catch (error) {
    console.error('CRM visitors query failed', error)

    return errorResponse(dictionary.messages.loadFailed, 500, 'VISITORS_LOAD_FAILED')
  }
}

export async function POST(request) {
  const { authorization, dictionary } = await getContext(request, CRM_VISITOR_CREATE_PERMISSIONS)

  if (!authorization.authorized)
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  try {
    const payload = await request.json()

    const parsed = safeParse(
      createVisitorSchema(dictionary.validation, { requireService: agencyServicesEnabled }),
      payload
    )

    if (!parsed.success)
      return errorResponse(parsed.issues[0]?.message || dictionary.validation.invalid, 400, 'VALIDATION_ERROR')

    const values = parsed.output

    const [host, serviceType] = await Promise.all([
      values.host_staff_id
        ? prisma.hrmstaff.findFirst({ where: { id: values.host_staff_id, status: 'ACTIVE' }, select: { id: true } })
        : null,
      agencyServicesEnabled
        ? prisma.option.findFirst({
            where: { id: values.service_type_id, category: 'CONTRACT_SERVICE_TYPE', is_active: true },
            select: { id: true }
          })
        : null
    ])

    if (values.host_staff_id && !host) return errorResponse(dictionary.messages.invalidHost, 400, 'INVALID_HOST')
    if (agencyServicesEnabled && !serviceType)
      return errorResponse(dictionary.validation.invalid, 400, 'INVALID_SERVICE')

    const visitor = await prisma.$transaction(async transaction => {
      const created = await transaction.crmvisitor.create({
        data: {
          full_name: cleanText(values.full_name),
          phone: cleanText(values.phone),
          email: values.email.toLowerCase() || null,
          company_name: cleanText(values.company_name) || null,
          purpose: cleanText(values.purpose),
          service_type_id: agencyServicesEnabled ? serviceType.id : null,
          host_staff_id: values.host_staff_id || null,
          notes: cleanText(values.notes) || null,
          status: 'CHECKED_IN',
          visited_at: new Date()
        },
        include: visitorInclude
      })

      await transaction.auditlog.create({
        data: {
          user_id: authorization.session.user.id,
          action: 'CRM_VISITOR_CHECKED_IN',
          module: 'CRM',
          details: { visitorId: created.id }
        }
      })

      return created
    })

    return Response.json(
      { success: true, data: normalizeVisitor(visitor), message: dictionary.messages.created },
      { status: 201 }
    )
  } catch (error) {
    console.error('CRM visitor creation failed', error)

    return errorResponse(dictionary.messages.operationFailed, 500, 'VISITOR_CREATE_FAILED')
  }
}
