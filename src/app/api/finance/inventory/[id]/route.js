import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { getInventoryDictionary } from '@/data/dictionaries/inventory'
import { authorizeAction } from '@/libs/actionAuthorization'
import {
  getInventoryBalances,
  getInventoryOptions,
  INVENTORY_DELETE_PERMISSIONS,
  INVENTORY_MOVEMENT_CREATE_PERMISSIONS,
  INVENTORY_UPDATE_PERMISSIONS,
  createInventoryExpenseAllocation,
  inventoryPayload,
  inventorySelect,
  normalizeInventoryItem,
  postInventoryStockCountSurplusJournal,
  prepareInventoryData,
  recordInventoryMovement
} from '@/libs/inventory'
import { prisma } from '@/libs/prisma'
import { inventoryAdjustmentSchema, inventoryItemSchema, inventoryStockCountSchema } from '@/schemas/inventory'
import { hasAllPermissions } from '@/utils/rbac'

const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')
const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })

export async function PUT(request, routeContext) {
  const { id } = await routeContext.params
  let payload

  try {
    payload = await request.json()
  } catch {
    return errorResponse('Invalid request body.', 400, 'INVALID_REQUEST')
  }

  const dictionary = getInventoryDictionary(localeFrom(payload?.locale))
  const authorization = await authorizeAction(INVENTORY_UPDATE_PERMISSIONS)

  if (!authorization.authorized)
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  try {
    const [current, options] = await Promise.all([
      prisma.inventory.findUnique({ where: { id }, select: inventorySelect }),
      getInventoryOptions()
    ])

    if (!current) return errorResponse(dictionary.messages.notFound, 404, 'INVENTORY_NOT_FOUND')

    const balances = await getInventoryBalances(prisma, [id])

    const currentWithLedgerBalance = {
      ...current,
      quantity_in_stock: balances.get(id) || 0,
      has_movement_history: current._count.movements > 0
    }

    const validation = safeParse(inventoryItemSchema(dictionary.validation), inventoryPayload(payload, options.setup))

    if (!validation.success) return errorResponse(validation.issues[0]?.message, 400, 'VALIDATION_ERROR')

    const prepared = await prepareInventoryData(
      validation.output,
      dictionary.validation,
      options,
      currentWithLedgerBalance
    )

    if (!prepared.success) return errorResponse(prepared.error, 400, 'VALIDATION_ERROR')

    const updated = await prisma.$transaction(
      async transaction => {
        const item = await transaction.inventory.update({ where: { id }, data: prepared.data, select: inventorySelect })

        await transaction.auditlog.create({
          data: {
            user_id: authorization.session.user.id,
            action: 'INVENTORY_ITEM_UPDATED',
            module: 'INVENTORY',
            details: {
              inventoryId: id,
              skuCode: item.sku_code,
              quantity: item.quantity_in_stock,
              previousValues: {
                name: current.name,
                category_id: current.category_id,
                sku_code: current.sku_code,
                unit_price: current.unit_price.toString(),
                status_id: current.status_id,
                reorder_level: current.reorder_level,
                currency: current.currency,
                exchange_rate: current.exchange_rate.toString()
              },
              newValues: {
                name: item.name,
                category_id: item.category_id,
                sku_code: item.sku_code,
                unit_price: item.unit_price.toString(),
                status_id: item.status_id,
                reorder_level: item.reorder_level,
                currency: item.currency,
                exchange_rate: item.exchange_rate.toString()
              }
            }
          }
        })

        return item
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    return Response.json({ success: true, data: normalizeInventoryItem(updated), message: dictionary.messages.updated })
  } catch (error) {
    if (error?.code === 'P2002') return errorResponse(dictionary.messages.duplicateSku, 409, 'DUPLICATE_SKU')

    return errorResponse(dictionary.messages.operationFailed, 500, 'INVENTORY_UPDATE_FAILED')
  }
}

export async function PATCH(request, routeContext) {
  const { id } = await routeContext.params
  let payload

  try {
    payload = await request.json()
  } catch {
    return errorResponse('Invalid request body.', 400, 'INVALID_REQUEST')
  }

  const dictionary = getInventoryDictionary(localeFrom(payload?.locale))
  const authorization = await authorizeAction(INVENTORY_MOVEMENT_CREATE_PERMISSIONS)

  if (!authorization.authorized)
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  const isStockCount = payload?.operation === 'STOCK_COUNT'
  const createExpenseAllocation = payload?.create_expense_allocation === true

  if (
    createExpenseAllocation &&
    !hasAllPermissions(authorization.session, ['finance_expense:create', 'finance_expense:pay'])
  ) {
    return errorResponse(dictionary.messages.expenseAllocationForbidden, 403, 'EXPENSE_ALLOCATION_FORBIDDEN')
  }

  if (isStockCount) {
    const validation = safeParse(inventoryStockCountSchema(dictionary.validation), {
      counted_quantity: String(payload?.counted_quantity ?? ''),
      reason: String(payload?.reason || '').toUpperCase(),
      notes: payload?.notes || ''
    })

    if (!validation.success) return errorResponse(validation.issues[0]?.message, 400, 'VALIDATION_ERROR')

    const countedQuantity = Number.parseInt(validation.output.counted_quantity, 10)
    const expenseTypeId = String(payload?.expense_type_id || '').trim()

    if (!Number.isSafeInteger(countedQuantity)) {
      return errorResponse(dictionary.validation.quantityInvalid, 400, 'INVALID_INVENTORY_QUANTITY')
    }

    try {
      const result = await prisma.$transaction(
        async transaction => {
          const [item, balances] = await Promise.all([
            transaction.inventory.findUnique({ where: { id }, select: inventorySelect }),
            getInventoryBalances(transaction, [id])
          ])

          if (!item) throw new Error('INVENTORY_NOT_FOUND')

          const expectedQuantity = balances.get(id) || 0
          const difference = countedQuantity - expectedQuantity

          if (difference > 0 && validation.output.reason !== 'PHYSICAL_AUDIT_DISCREPANCY') {
            throw new Error('INVALID_INVENTORY_STOCK_COUNT_REASON')
          }

          if (difference === 0) {
            await transaction.auditlog.create({
              data: {
                user_id: authorization.session.user.id,
                action: 'INVENTORY_STOCK_COUNT_CONFIRMED',
                module: 'INVENTORY',
                details: {
                  inventoryId: id,
                  expectedQuantity,
                  countedQuantity,
                  difference: 0,
                  reason: validation.output.reason,
                  notes: validation.output.notes || null
                }
              }
            })

            return { item, movement: null, difference }
          }

          const recorded = await recordInventoryMovement(transaction, {
            inventoryId: id,
            movementType: 'STOCK_COUNT_ADJUSTMENT',
            direction: difference > 0 ? 'IN' : 'OUT',
            quantity: Math.abs(difference),
            occurredAt: new Date(),
            reason: validation.output.reason,
            expectedQuantity,
            countedQuantity,
            notes: validation.output.notes,
            createdByUserId: authorization.session.user.id
          })

          let allocation = null
          let journalId = null

          if (difference < 0) {
            if (!hasAllPermissions(authorization.session, ['finance_expense:create', 'finance_expense:pay'])) {
              throw new Error('EXPENSE_ALLOCATION_FORBIDDEN')
            }

            if (!expenseTypeId) throw new Error('INVENTORY_EXPENSE_TYPE_REQUIRED')

            allocation = await createInventoryExpenseAllocation(transaction, {
              item: recorded.item,
              movement: recorded.movement,
              expenseTypeId,
              createdByUserId: authorization.session.user.id
            })
          } else {
            journalId = await postInventoryStockCountSurplusJournal(transaction, {
              item: recorded.item,
              movement: recorded.movement,
              createdByUserId: authorization.session.user.id
            })
          }

          await transaction.auditlog.create({
            data: {
              user_id: authorization.session.user.id,
              action: 'INVENTORY_STOCK_COUNT_ADJUSTED',
              module: 'INVENTORY',
              details: {
                inventoryId: id,
                movementId: recorded.movement.id,
                expectedQuantity,
                countedQuantity,
                difference,
                reason: validation.output.reason,
                notes: validation.output.notes || null,
                allocationExpenseId: allocation?.id || null,
                ledgerJournalId: journalId
              }
            }
          })

          return { item: recorded.item, movement: recorded.movement, difference, allocation, journalId }
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      )

      return Response.json({
        success: true,
        data: {
          item: normalizeInventoryItem(result.item),
          movement: result.movement?.id || null,
          difference: result.difference,
          allocation_expense_id: result.allocation?.id || null,
          ledger_journal_id: result.journalId || null
        },
        message: result.movement ? dictionary.messages.stockCountAdjusted : dictionary.messages.stockCountConfirmed
      })
    } catch (error) {
      if (error?.message === 'INVENTORY_NOT_FOUND') {
        return errorResponse(dictionary.messages.notFound, 404, 'INVENTORY_NOT_FOUND')
      }

      if (error?.message === 'STATUS_NOT_CONFIGURED') {
        return errorResponse(dictionary.validation.statusMissing, 409, 'STATUS_NOT_CONFIGURED')
      }

      if (error?.message === 'EXPENSE_ALLOCATION_FORBIDDEN') {
        return errorResponse(dictionary.messages.expenseAllocationForbidden, 403, 'EXPENSE_ALLOCATION_FORBIDDEN')
      }

      if (['INVENTORY_EXPENSE_TYPE_REQUIRED', 'INVALID_INVENTORY_EXPENSE_TYPE'].includes(error?.message)) {
        return errorResponse(dictionary.validation.expenseAllocationInvalid, 400, error.message)
      }

      if (error?.message === 'INVALID_INVENTORY_STOCK_COUNT_REASON') {
        return errorResponse(dictionary.stockCount.surplusReasonInvalid, 400, error.message)
      }

      return errorResponse(dictionary.messages.operationFailed, 500, 'INVENTORY_STOCK_COUNT_FAILED')
    }
  }

  const signedDelta =
    payload?.direction === 'OUT'
      ? `-${String(payload?.quantity_delta || '').replace(/^-/, '')}`
      : String(payload?.quantity_delta || '').replace(/^-/, '')

  const movementType = String(
    payload?.movement_type ||
      (payload?.reason === 'DAMAGED_LOST_WRITTEN_OFF'
        ? 'DAMAGE'
        : payload?.direction === 'OUT'
          ? 'DEDUCTION'
          : 'ADDITION')
  ).toUpperCase()

  const validation = safeParse(inventoryAdjustmentSchema(dictionary.validation), {
    quantity_delta: signedDelta,
    direction: payload?.direction,
    movement_type: movementType,
    occurred_at: payload?.occurred_at || '',
    reference_id: payload?.reference_id || '',
    related_inventory_id: payload?.related_inventory_id || '',
    source_vendor: payload?.source_vendor || '',
    reason: payload?.reason || '',
    assigned_staff_id: payload?.assigned_staff_id || '',
    project_id: payload?.project_id || '',
    notes: payload?.notes || ''
  })

  if (!validation.success) return errorResponse(validation.issues[0]?.message, 400, 'VALIDATION_ERROR')

  const expenseTypeId = String(payload?.expense_type_id || '').trim()

  if (
    createExpenseAllocation &&
    (validation.output.direction !== 'OUT' ||
      !['CLIENT_PROJECT', 'INTERNAL_OFFICE_USE', 'DAMAGED_LOST_WRITTEN_OFF'].includes(validation.output.reason) ||
      !expenseTypeId)
  ) {
    return errorResponse(dictionary.validation.expenseAllocationInvalid, 400, 'INVALID_INVENTORY_EXPENSE_ALLOCATION')
  }

  if (validation.output.movement_type.startsWith('TRANSFER_')) {
    return errorResponse(dictionary.validation.adjustmentInvalid, 400, 'TRANSFER_ENDPOINT_REQUIRED')
  }

  const occurredAt = validation.output.occurred_at ? new Date(validation.output.occurred_at) : new Date()

  if (Number.isNaN(occurredAt.getTime())) {
    return errorResponse(dictionary.validation.adjustmentInvalid, 400, 'INVALID_MOVEMENT_DATE')
  }

  try {
    await getInventoryOptions()

    const result = await prisma.$transaction(
      async transaction => {
        const movement = await recordInventoryMovement(transaction, {
          inventoryId: id,
          movementType: validation.output.movement_type,
          direction: validation.output.direction,
          quantity: Math.abs(Number.parseInt(validation.output.quantity_delta, 10)),
          occurredAt,
          referenceId: validation.output.reference_id || null,
          relatedInventoryId: validation.output.related_inventory_id || null,
          sourceVendor: validation.output.source_vendor || null,
          reason: validation.output.reason || null,
          assignedStaffId: validation.output.assigned_staff_id || null,
          projectId: validation.output.project_id || null,
          notes: validation.output.notes,
          createdByUserId: authorization.session.user.id
        })

        const allocation = createExpenseAllocation
          ? await createInventoryExpenseAllocation(transaction, {
              item: movement.item,
              movement: movement.movement,
              expenseTypeId,
              createdByUserId: authorization.session.user.id
            })
          : null

        await transaction.auditlog.create({
          data: {
            user_id: authorization.session.user.id,
            action: 'INVENTORY_MOVEMENT_RECORDED',
            module: 'INVENTORY',
            details: {
              inventoryId: id,
              movementId: movement.movement.id,
              movementType: movement.movement.direction,
              movementAction: movement.movement.movement_type,
              quantityChanged: movement.movement.quantity,
              previousQuantity: movement.movement.quantity_before,
              newQuantity: movement.movement.quantity_after,
              vendorName: movement.movement.source_vendor,
              reason: movement.movement.reason,
              staffId: movement.movement.assigned_staff_id,
              projectId: movement.movement.project_id,
              allocationExpenseId: allocation?.id || null
            }
          }
        })

        return { ...movement, allocation }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    return Response.json({
      success: true,
      data: {
        ...normalizeInventoryItem(result.item),
        allocation_expense_id: result.allocation?.id || null
      },
      message: dictionary.messages.adjusted
    })
  } catch (error) {
    if (error?.message === 'INVENTORY_NOT_FOUND')
      return errorResponse(dictionary.messages.notFound, 404, 'INVENTORY_NOT_FOUND')

    if (error?.message === 'INSUFFICIENT_STOCK') {
      const current = await prisma.inventory.findUnique({ where: { id }, select: { quantity_in_stock: true } })

      const message = dictionary.messages.insufficientStock
        .replace('{quantity}', String(Math.abs(Number.parseInt(validation.output.quantity_delta, 10))))
        .replace('{currentStock}', String(current?.quantity_in_stock ?? 0))

      return errorResponse(message, 409, 'INSUFFICIENT_STOCK')
    }

    if (error?.message === 'STATUS_NOT_CONFIGURED')
      return errorResponse(dictionary.validation.statusMissing, 409, 'STATUS_NOT_CONFIGURED')

    if (['INVALID_INVENTORY_EXPENSE_ALLOCATION', 'INVALID_INVENTORY_EXPENSE_TYPE'].includes(error?.message)) {
      return errorResponse(dictionary.validation.expenseAllocationInvalid, 400, error.message)
    }

    if (
      [
        'INVALID_INVENTORY_MOVEMENT',
        'INVALID_INVENTORY_QUANTITY',
        'INVALID_INVENTORY_MOVEMENT_DATE',
        'BACKDATED_INVENTORY_MOVEMENT',
        'INVALID_INVENTORY_REASON',
        'INVALID_INVENTORY_ASSIGNEE',
        'INVALID_INVENTORY_PROJECT'
      ].includes(error?.message)
    )
      return errorResponse(dictionary.validation.adjustmentInvalid, 400, error.message)

    return errorResponse(dictionary.messages.operationFailed, 500, 'INVENTORY_ADJUST_FAILED')
  }
}

export async function DELETE(request, routeContext) {
  const { id } = await routeContext.params
  const dictionary = getInventoryDictionary(localeFrom(request.nextUrl.searchParams.get('locale')))
  const authorization = await authorizeAction(INVENTORY_DELETE_PERMISSIONS)

  if (!authorization.authorized)
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  const current = await prisma.inventory.findUnique({
    where: { id },
    select: { id: true, name: true, sku_code: true, _count: { select: { movements: true } } }
  })

  if (!current) return errorResponse(dictionary.messages.notFound, 404, 'INVENTORY_NOT_FOUND')

  if (current._count.movements > 0) {
    return errorResponse(
      dictionary.messages.deleteBlocked || dictionary.messages.operationFailed,
      409,
      'INVENTORY_HAS_MOVEMENTS'
    )
  }

  await prisma.$transaction([
    prisma.inventory.delete({ where: { id } }),
    prisma.auditlog.create({
      data: {
        user_id: authorization.session.user.id,
        action: 'INVENTORY_ITEM_DELETED',
        module: 'INVENTORY',
        details: { inventoryId: id, skuCode: current.sku_code, name: current.name }
      }
    })
  ])

  return Response.json({ success: true, message: dictionary.messages.deleted })
}
