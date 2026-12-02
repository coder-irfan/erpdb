import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { getInventoryDictionary } from '@/data/dictionaries/inventory'
import { authorizeAction } from '@/libs/actionAuthorization'
import {
  getInventoryBalances,
  getInventoryOptions,
  getStockState,
  INVENTORY_CREATE_PERMISSIONS,
  INVENTORY_READ_PERMISSIONS,
  inventoryPayload,
  inventorySelect,
  nextInventorySku,
  normalizeInventoryItem,
  prepareInventoryData,
  recordInventoryMovement
} from '@/libs/inventory'
import { prisma } from '@/libs/prisma'
import { withSequentialNumberRetry } from '@/libs/sequentialNumbers'
import { inventoryItemSchema } from '@/schemas/inventory'
import { SYSTEM_BASE_CURRENCY, roundMoney, sumBaseAtLockedRatesToUsd, toFiniteNumber } from '@/utils/formatCurrency'

const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')
const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })

export async function GET(request) {
  const params = request.nextUrl.searchParams
  const locale = localeFrom(params.get('locale'))
  const dictionary = getInventoryDictionary(locale)
  const authorization = await authorizeAction(INVENTORY_READ_PERMISSIONS)

  if (!authorization.authorized)
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  const search = (params.get('search') || '').trim()
  const categoryId = params.get('category_id') || ''
  const statusId = params.get('status_id') || ''

  const stockState = ['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'].includes(params.get('stock_state'))
    ? params.get('stock_state')
    : ''

  const page = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(params.get('limit') || '10', 10) || 10))

  const where = {
    ...(categoryId && { category_id: categoryId }),
    ...(statusId && { status_id: statusId }),
    ...(search && { OR: [{ name: { contains: search } }, { sku_code: { contains: search } }] })
  }

  try {
    const options = await getInventoryOptions()

    const filteredRows = await prisma.inventory.findMany({
      where,
      select: inventorySelect,
      orderBy: { created_at: 'desc' }
    })

    const balances = await getInventoryBalances(
      prisma,
      filteredRows.map(item => item.id)
    )

    const withBalances = filteredRows.map(item => ({ ...item, quantity_in_stock: balances.get(item.id) || 0 }))
    const matchingRows = stockState ? withBalances.filter(item => getStockState(item) === stockState) : withBalances
    const pagedRows = matchingRows.slice((page - 1) * limit, page * limit)

    const allocationExpenses = matchingRows.length
      ? await prisma.financeexpense.findMany({
          where: {
            is_inventory_allocation: true,
            approval_status: 'PAID',
            inventory_movement: { is: { inventory_id: { in: matchingRows.map(item => item.id) } } }
          },
          select: { amount_base: true, exchange_rate: true }
        })
      : []

    // Total inventory value represents every quantity originally recorded into stock,
    // including records whose current balance has since reached zero. Transfers and
    // returns are intentionally excluded so the same company asset is not counted twice.
    const recordedQuantities = new Map()

    if (matchingRows.length) {
      const stockEntries = await prisma.inventorymovement.findMany({
        where: {
          inventory_id: { in: matchingRows.map(item => item.id) },
          movement_type: { in: ['OPENING_BALANCE', 'ADDITION', 'STOCK_COUNT_ADJUSTMENT'] },
          direction: 'IN'
        },
        select: { inventory_id: true, quantity: true }
      })

      for (const entry of stockEntries)
        recordedQuantities.set(entry.inventory_id, (recordedQuantities.get(entry.inventory_id) || 0) + entry.quantity)
    }

    const summary = matchingRows.reduce(
      (totals, item) => {
        const state = getStockState(item)

        totals.totalItems += 1
        const recordedQuantity = recordedQuantities.get(item.id) || item.quantity_in_stock

        totals.totalInventoryValue += toFiniteNumber(item.amount_base) * recordedQuantity
        totals.totalValue += toFiniteNumber(item.amount_base) * item.quantity_in_stock
        if (state === 'LOW_STOCK') totals.lowStock += 1
        if (state === 'OUT_OF_STOCK') totals.outOfStock += 1

        return totals
      },
      { totalItems: 0, totalInventoryValue: 0, totalValue: 0, allocatedStockCost: 0, lowStock: 0, outOfStock: 0 }
    )

    summary.totalInventoryValue = roundMoney(summary.totalInventoryValue)
    summary.totalValue = roundMoney(summary.totalValue)
    summary.totalInventoryValueUsd = sumBaseAtLockedRatesToUsd(
      matchingRows,
      item => ({
        amountBase: toFiniteNumber(item.amount_base) * (recordedQuantities.get(item.id) || item.quantity_in_stock),
        exchangeRate: item.exchange_rate
      })
    )
    summary.totalValueUsd = sumBaseAtLockedRatesToUsd(
      matchingRows,
      item => ({ amountBase: toFiniteNumber(item.amount_base) * item.quantity_in_stock, exchangeRate: item.exchange_rate })
    )
    summary.allocatedStockCost = roundMoney(
      allocationExpenses.reduce((total, expense) => total + toFiniteNumber(expense.amount_base), 0)
    )
    summary.allocatedStockCostUsd = sumBaseAtLockedRatesToUsd(allocationExpenses)

    return Response.json({
      success: true,
      data: {
        items: pagedRows.map(normalizeInventoryItem),
        totalCount: matchingRows.length,
        page,
        summary,
        options: {
          categories: options.categories,
          statuses: options.statuses,
          staff: options.staff,
          expenseTypes: options.expenseTypes,
          baseCurrency: SYSTEM_BASE_CURRENCY,
          exchangeRate: options.setup.usd_afn_exchange_rate || '65.0000'
        }
      }
    })
  } catch {
    return errorResponse(dictionary.messages.loadFailed, 500, 'INVENTORY_LOAD_FAILED')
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
  const authorization = await authorizeAction(INVENTORY_CREATE_PERMISSIONS)

  if (!authorization.authorized)
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  try {
    const options = await getInventoryOptions()

    const validation = safeParse(
      inventoryItemSchema(dictionary.validation),
      inventoryPayload({ ...payload, sku_code: '' }, options.setup)
    )

    if (!validation.success) return errorResponse(validation.issues[0]?.message, 400, 'VALIDATION_ERROR')

    const prepared = await prepareInventoryData(validation.output, dictionary.validation, options)

    if (!prepared.success) return errorResponse(prepared.error, 400, 'VALIDATION_ERROR')

    const created = await withSequentialNumberRetry(
      () =>
        prisma.$transaction(
          async transaction => {
            const skuCode = prepared.data.sku_code || (await nextInventorySku(transaction))

            const item = await transaction.inventory.create({
              data: { ...prepared.data, sku_code: skuCode },
              select: inventorySelect
            })

            const stocked =
              prepared.openingQuantity > 0
                ? await recordInventoryMovement(transaction, {
                    inventoryId: item.id,
                    movementType: 'OPENING_BALANCE',
                    direction: 'IN',
                    quantity: prepared.openingQuantity,
                    occurredAt: item.created_at,
                    referenceId: `opening-${item.id}`,
                    notes: 'Opening inventory balance.',
                    createdByUserId: authorization.session.user.id
                  })
                : { item }

            await transaction.auditlog.create({
              data: {
                user_id: authorization.session.user.id,
                action: 'INVENTORY_ITEM_CREATED',
                module: 'INVENTORY',
                details: { inventoryId: item.id, skuCode, openingQuantity: prepared.openingQuantity }
              }
            })

            return stocked.item
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
        ),
      { attempts: prepared.data.sku_code ? 1 : 8 }
    )

    return Response.json(
      { success: true, data: normalizeInventoryItem(created), message: dictionary.messages.created },
      { status: 201 }
    )
  } catch (error) {
    if (error?.code === 'P2002') return errorResponse(dictionary.messages.duplicateSku, 409, 'DUPLICATE_SKU')

    return errorResponse(dictionary.messages.operationFailed, 500, 'INVENTORY_CREATE_FAILED')
  }
}
