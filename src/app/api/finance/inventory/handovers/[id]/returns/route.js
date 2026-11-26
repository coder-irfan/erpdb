import sanitizeHtml from 'sanitize-html'

import { Prisma } from '@prisma/client'

import { getInventoryDictionary } from '@/data/dictionaries/inventory'
import { authorizeAction } from '@/libs/actionAuthorization'
import {
  INVENTORY_MOVEMENT_CREATE_PERMISSIONS,
  assetHandoverDetailSelect,
  normalizeAssetHandover,
  recordInventoryMovement
} from '@/libs/inventory'
import { prisma } from '@/libs/prisma'

const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')
const plainText = value => sanitizeHtml(value || '', { allowedTags: [], allowedAttributes: {} }).trim()

const failure = (error, status = 400) => Response.json({ success: false, error }, { status })

export async function POST(request, routeContext) {
  const { id } = await routeContext.params
  let payload

  try {
    payload = await request.json()
  } catch {
    return failure('Invalid request body.')
  }

  const dictionary = getInventoryDictionary(localeFrom(payload?.locale))
  const authorization = await authorizeAction(INVENTORY_MOVEMENT_CREATE_PERMISSIONS)

  if (!authorization.authorized)
    return failure(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401
    )

  const requestedItems = Array.isArray(payload?.items) ? payload.items : []
  const notes = plainText(payload?.notes)

  if (!notes || !requestedItems.length) return failure(dictionary.handover.messages.returnValidation)

  const handover = await prisma.assethandover.findUnique({ where: { id }, select: assetHandoverDetailSelect })

  if (!handover) return failure(dictionary.handover.messages.notFound, 404)
  if (!['APPROVED', 'PARTIALLY_REVERSED'].includes(handover.status))
    return failure(dictionary.handover.messages.returnUnavailable, 409)

  const returnedByItem = new Map()

  for (const reversal of handover.returns || []) {
    for (const item of reversal.items || []) {
      returnedByItem.set(
        item.handover_item_id,
        (returnedByItem.get(item.handover_item_id) || 0) + Number(item.quantity || 0)
      )
    }
  }

  const lineItems = new Map((handover.items || []).map(item => [item.id, item]))
  const normalizedItems = []
  const requestedIds = new Set()

  for (const item of requestedItems) {
    const handoverItem = lineItems.get(item?.handover_item_id)
    const quantity = Number.parseInt(item?.quantity, 10)

    if (!handoverItem || requestedIds.has(handoverItem.id) || !Number.isSafeInteger(quantity) || quantity <= 0)
      return failure(dictionary.handover.messages.returnValidation)

    const remaining = Number(handoverItem.quantity) - (returnedByItem.get(handoverItem.id) || 0)

    if (quantity > remaining) return failure(dictionary.handover.messages.returnQuantityInvalid)

    requestedIds.add(handoverItem.id)
    normalizedItems.push({ handoverItem, quantity })
  }

  try {
    const updated = await prisma.$transaction(
      async transaction => {
        const created = await transaction.assethandoverreturn.create({
          data: {
            handover_id: id,
            notes,
            returned_by_user_id: authorization.session.user.id
          },
          select: { id: true }
        })

        for (const { handoverItem, quantity } of normalizedItems) {
          const movementResult = await recordInventoryMovement(transaction, {
            inventoryId: handoverItem.inventory_id,
            movementType: 'RETURN',
            direction: 'IN',
            quantity,
            referenceId: handover.handover_number,
            notes: `Returned from ${handover.handover_number}: ${notes}`,
            createdByUserId: authorization.session.user.id
          })

          await transaction.assethandoverreturnitem.create({
            data: {
              handover_return_id: created.id,
              handover_item_id: handoverItem.id,
              inventory_id: handoverItem.inventory_id,
              movement_id: movementResult.movement.id,
              quantity
            }
          })
        }

        const allReturned = handover.items.every(item => {
          const returned =
            (returnedByItem.get(item.id) || 0) +
            (requestedIds.has(item.id) ? normalizedItems.find(entry => entry.handoverItem.id === item.id).quantity : 0)

          return returned >= Number(item.quantity)
        })

        await transaction.assethandover.update({
          where: { id },
          data: { status: allReturned ? 'REVERSED' : 'PARTIALLY_REVERSED' }
        })
        await transaction.auditlog.create({
          data: {
            user_id: authorization.session.user.id,
            action: 'ASSET_HANDOVER_RETURNED',
            module: 'INVENTORY',
            entity_type: 'ASSET_HANDOVER',
            entity_id: id,
            details: {
              handoverNumber: handover.handover_number,
              returnId: created.id,
              items: normalizedItems.map(item => ({ handoverItemId: item.handoverItem.id, quantity: item.quantity }))
            }
          }
        })

        return transaction.assethandover.findUniqueOrThrow({ where: { id }, select: assetHandoverDetailSelect })
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    return Response.json({
      success: true,
      data: normalizeAssetHandover(updated),
      message: dictionary.handover.messages.returned
    })
  } catch {
    return failure(dictionary.handover.messages.operationFailed, 500)
  }
}
