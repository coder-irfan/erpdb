import sanitizeHtml from 'sanitize-html'

import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { getInventoryDictionary } from '@/data/dictionaries/inventory'
import { authorizeAction } from '@/libs/actionAuthorization'
import {
  INVENTORY_MOVEMENT_CREATE_PERMISSIONS,
  INVENTORY_READ_PERMISSIONS,
  assetHandoverDetailSelect,
  assetHandoverListSelect,
  nextAssetHandoverNumber,
  normalizeAssetHandover,
  recordInventoryMovement
} from '@/libs/inventory'
import { prisma } from '@/libs/prisma'
import { withSequentialNumberRetry } from '@/libs/sequentialNumbers'
import { assetHandoverSchema } from '@/schemas/inventory'

const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')
const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })
const plainText = value => sanitizeHtml(value || '', { allowedTags: [], allowedAttributes: {} }).trim()

const authorizationError = (authorization, dictionary) =>
  errorResponse(
    authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
    authorization.code === 'FORBIDDEN' ? 403 : 401,
    authorization.code
  )

export async function GET(request) {
  const locale = localeFrom(request.nextUrl.searchParams.get('locale'))
  const dictionary = getInventoryDictionary(locale)
  const authorization = await authorizeAction(INVENTORY_READ_PERMISSIONS)

  if (!authorization.authorized) return authorizationError(authorization, dictionary)

  const search = (request.nextUrl.searchParams.get('search') || '').trim()
  const staffId = request.nextUrl.searchParams.get('staff_id') || ''
  const page = Math.max(1, Number.parseInt(request.nextUrl.searchParams.get('page') || '1', 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(request.nextUrl.searchParams.get('limit') || '10', 10) || 10))

  const where = {
    ...(staffId && { staff_id: staffId }),
    ...(search && {
      OR: [
        { handover_number: { contains: search } },
        { staff: { is: { first_name: { contains: search } } } },
        { staff: { is: { last_name: { contains: search } } } }
      ]
    })
  }

  try {
    const [handovers, totalCount] = await Promise.all([
      prisma.assethandover.findMany({
        where,
        select: assetHandoverListSelect,
        orderBy: [{ issued_at: 'desc' }, { created_at: 'desc' }],
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.assethandover.count({ where })
    ])

    return Response.json({
      success: true,
      data: { handovers: handovers.map(normalizeAssetHandover), totalCount, page }
    })
  } catch {
    return errorResponse(dictionary.handover.messages.loadFailed, 500, 'ASSET_HANDOVER_LOAD_FAILED')
  }
}

export async function POST(request) {
  let payload

  try {
    payload = await request.json()
  } catch {
    return errorResponse('Invalid request body.', 400, 'INVALID_REQUEST')
  }

  const locale = localeFrom(payload?.locale)
  const dictionary = getInventoryDictionary(locale)
  const authorization = await authorizeAction(INVENTORY_MOVEMENT_CREATE_PERMISSIONS)

  if (!authorization.authorized) return authorizationError(authorization, dictionary)

  const validation = safeParse(assetHandoverSchema(dictionary.validation), {
    staff_id: payload?.staff_id || '',
    notes: payload?.notes || '',
    items: Array.isArray(payload?.items) ? payload.items : []
  })

  if (!validation.success) return errorResponse(validation.issues[0]?.message, 400, 'VALIDATION_ERROR')

  const inventoryIds = validation.output.items.map(item => item.inventory_id)

  if (new Set(inventoryIds).size !== inventoryIds.length) {
    return errorResponse(dictionary.validation.handoverDuplicateItem, 400, 'DUPLICATE_HANDOVER_ITEM')
  }

  try {
    const handover = await withSequentialNumberRetry(
      () =>
        prisma.$transaction(
          async transaction => {
            const handoverNumber = await nextAssetHandoverNumber(transaction)
            const issuedAt = new Date()

            const created = await transaction.assethandover.create({
              data: {
                handover_number: handoverNumber,
                staff_id: validation.output.staff_id,
                issued_at: issuedAt,
                notes: plainText(validation.output.notes) || null,
                created_by_user_id: authorization.session.user.id
              },
              select: { id: true }
            })

            for (const item of validation.output.items) {
              const movementResult = await recordInventoryMovement(transaction, {
                inventoryId: item.inventory_id,
                movementType: 'DEDUCTION',
                direction: 'OUT',
                quantity: Number.parseInt(item.quantity, 10),
                occurredAt: issuedAt,
                referenceId: handoverNumber,
                reason: 'ASSIGNED_TO_STAFF',
                assignedStaffId: validation.output.staff_id,
                notes: plainText(item.notes) || `Asset handover ${handoverNumber}.`,
                createdByUserId: authorization.session.user.id
              })

              await transaction.assethandoveritem.create({
                data: {
                  handover_id: created.id,
                  inventory_id: movementResult.item.id,
                  movement_id: movementResult.movement.id,
                  item_name: movementResult.item.name,
                  sku_code: movementResult.item.sku_code,
                  quantity: movementResult.movement.quantity,
                  asset_tag: plainText(item.asset_tag) || null,
                  condition: item.condition,
                  notes: plainText(item.notes) || null
                }
              })
            }

            await transaction.auditlog.create({
              data: {
                user_id: authorization.session.user.id,
                action: 'ASSET_HANDOVER_CREATED',
                module: 'INVENTORY',
                entity_type: 'ASSET_HANDOVER',
                entity_id: created.id,
                details: {
                  handoverNumber,
                  staffId: validation.output.staff_id,
                  itemCount: validation.output.items.length,
                  inventoryIds
                }
              }
            })

            return transaction.assethandover.findUniqueOrThrow({
              where: { id: created.id },
              select: assetHandoverDetailSelect
            })
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
        ),
      { attempts: 8 }
    )

    return Response.json(
      { success: true, data: normalizeAssetHandover(handover), message: dictionary.handover.messages.created },
      { status: 201 }
    )
  } catch (error) {
    if (error?.message === 'INVENTORY_NOT_FOUND')
      return errorResponse(dictionary.messages.notFound, 404, 'INVENTORY_NOT_FOUND')

    if (error?.message === 'INSUFFICIENT_STOCK') {
      return errorResponse(dictionary.handover.messages.stockChanged, 409, 'INSUFFICIENT_STOCK')
    }

    if (error?.message === 'STATUS_NOT_CONFIGURED') {
      return errorResponse(dictionary.validation.statusMissing, 409, 'STATUS_NOT_CONFIGURED')
    }

    if (
      ['INVALID_INVENTORY_ASSIGNEE', 'INVALID_INVENTORY_QUANTITY', 'INVALID_INVENTORY_MOVEMENT'].includes(
        error?.message
      )
    ) {
      return errorResponse(dictionary.validation.adjustmentInvalid, 400, error.message)
    }

    return errorResponse(dictionary.handover.messages.operationFailed, 500, 'ASSET_HANDOVER_CREATE_FAILED')
  }
}
