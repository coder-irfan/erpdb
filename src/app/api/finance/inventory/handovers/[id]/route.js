import { getInventoryDictionary } from '@/data/dictionaries/inventory'
import { authorizeAction } from '@/libs/actionAuthorization'
import {
  INVENTORY_MOVEMENT_CREATE_PERMISSIONS,
  INVENTORY_READ_PERMISSIONS,
  assetHandoverDetailSelect,
  normalizeAssetHandover,
  recordInventoryMovement
} from '@/libs/inventory'
import { prisma } from '@/libs/prisma'

const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')

export async function GET(request, routeContext) {
  const { id } = await routeContext.params
  const dictionary = getInventoryDictionary(localeFrom(request.nextUrl.searchParams.get('locale')))
  const authorization = await authorizeAction(INVENTORY_READ_PERMISSIONS)

  if (!authorization.authorized) {
    return Response.json(
      {
        success: false,
        error: authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
        code: authorization.code
      },
      { status: authorization.code === 'FORBIDDEN' ? 403 : 401 }
    )
  }

  try {
    const handover = await prisma.assethandover.findUnique({ where: { id }, select: assetHandoverDetailSelect })

    if (!handover) {
      return Response.json(
        { success: false, error: dictionary.handover.messages.notFound, code: 'ASSET_HANDOVER_NOT_FOUND' },
        { status: 404 }
      )
    }

    return Response.json({ success: true, data: normalizeAssetHandover(handover) })
  } catch {
    return Response.json(
      { success: false, error: dictionary.handover.messages.operationFailed, code: 'ASSET_HANDOVER_LOAD_FAILED' },
      { status: 500 }
    )
  }
}

export async function PATCH(request, routeContext) {
  const { id } = await routeContext.params
  const payload = await request.json()
  const dictionary = getInventoryDictionary(localeFrom(payload?.locale))
  const authorization = await authorizeAction(INVENTORY_MOVEMENT_CREATE_PERMISSIONS)

  if (!authorization.authorized)
    return Response.json({ success: false, error: dictionary.messages.forbidden }, { status: 403 })

  const handover = await prisma.assethandover.findUnique({
    where: { id },
    select: { status: true, items: { select: { movement_id: true } } }
  })

  if (!handover) return Response.json({ success: false, error: dictionary.handover.messages.notFound }, { status: 404 })
  if (handover.status !== 'PENDING')
    return Response.json({ success: false, error: dictionary.handover.messages.operationFailed }, { status: 409 })

  const status = payload.action === 'approve' ? 'APPROVED' : 'PENDING'

  const updated = await prisma.$transaction(async transaction => {
    const result = await transaction.assethandover.update({
      where: { id },
      data: status === 'APPROVED' ? { status } : { staff_id: payload.staff_id, notes: payload.notes || null },
      select: assetHandoverDetailSelect
    })

    if (status === 'PENDING')
      await transaction.inventorymovement.updateMany({
        where: { id: { in: handover.items.map(item => item.movement_id) } },
        data: { assigned_staff_id: payload.staff_id }
      })

    return result
  })

  return Response.json({
    success: true,
    data: normalizeAssetHandover(updated),
    message: dictionary.handover.messages.updated
  })
}

export async function DELETE(request, routeContext) {
  const { id } = await routeContext.params
  const dictionary = getInventoryDictionary(localeFrom(request.nextUrl.searchParams.get('locale')))
  const authorization = await authorizeAction(INVENTORY_MOVEMENT_CREATE_PERMISSIONS)

  if (!authorization.authorized)
    return Response.json({ success: false, error: dictionary.messages.forbidden }, { status: 403 })

  const handover = await prisma.assethandover.findUnique({
    where: { id },
    select: {
      status: true,
      handover_number: true,
      items: { select: { id: true, inventory_id: true, movement_id: true, quantity: true } }
    }
  })

  if (!handover) return Response.json({ success: false, error: dictionary.handover.messages.notFound }, { status: 404 })
  if (handover.status !== 'PENDING')
    return Response.json({ success: false, error: dictionary.handover.messages.operationFailed }, { status: 409 })

  await prisma.$transaction(async transaction => {
    for (const item of handover.items)
      await recordInventoryMovement(transaction, {
        inventoryId: item.inventory_id,
        movementType: 'RETURN',
        direction: 'IN',
        quantity: item.quantity,
        referenceId: handover.handover_number,
        reason: 'HANDOVER_CANCELLED',
        notes: `Cancelled ${handover.handover_number}.`,
        createdByUserId: authorization.session.user.id
      })
    await transaction.assethandoveritem.deleteMany({ where: { handover_id: id } })
    await transaction.assethandover.delete({ where: { id } })
  })

  return Response.json({ success: true, message: dictionary.handover.messages.deleted })
}
