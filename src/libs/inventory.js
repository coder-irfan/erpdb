import 'server-only'

import sanitizeHtml from 'sanitize-html'

import { Prisma } from '@prisma/client'

import { getCompanySetupRecord } from '@/libs/companySetup'
import { postBalancedJournal } from '@/libs/generalLedger'
import { prisma } from '@/libs/prisma'
import { serializeData } from '@/libs/serialize'
import { nextSequentialNumber } from '@/libs/sequentialNumbers'
import { SYSTEM_BASE_CURRENCY, convertAfnToUsd, convertToBaseCurrency, toFiniteNumber } from '@/utils/formatCurrency'
import { formatLedgerText } from '@/utils/ledgerDisplay'
import { calculateStockAfterMovement } from '@/utils/inventoryCalculations'

export const INVENTORY_READ_PERMISSIONS = ['finance_inventory:read']
export const INVENTORY_CREATE_PERMISSIONS = ['finance_inventory:create']
export const INVENTORY_UPDATE_PERMISSIONS = ['finance_inventory:update']
export const INVENTORY_STATUS_PERMISSIONS = ['finance_inventory:change_status']
export const INVENTORY_DELETE_PERMISSIONS = ['finance_inventory:delete']
export const INVENTORY_MOVEMENT_READ_PERMISSIONS = ['finance_inventory_movements:read']
export const INVENTORY_MOVEMENT_CREATE_PERMISSIONS = ['finance_inventory_movements:create']
export const INVENTORY_MOVEMENT_TYPES = [
  'OPENING_BALANCE',
  'ADDITION',
  'DEDUCTION',
  'DAMAGE',
  'RETURN',
  'STOCK_COUNT_ADJUSTMENT',
  'TRANSFER_IN',
  'TRANSFER_OUT'
]
export const INVENTORY_STOCK_OUT_REASONS = [
  'ASSIGNED_TO_STAFF',
  'CLIENT_PROJECT',
  'INTERNAL_OFFICE_USE',
  'DAMAGED_LOST_WRITTEN_OFF'
]
export const INVENTORY_STOCK_COUNT_REASONS = ['PHYSICAL_AUDIT_DISCREPANCY', 'DAMAGED', 'LOST']

const IN_MOVEMENT_TYPES = new Set(['OPENING_BALANCE', 'ADDITION', 'RETURN', 'TRANSFER_IN'])
const OUT_MOVEMENT_TYPES = new Set(['DEDUCTION', 'DAMAGE', 'TRANSFER_OUT'])
const STOCK_COUNT_MOVEMENT_TYPE = 'STOCK_COUNT_ADJUSTMENT'

export const optionSelect = { id: true, label: true, value: true, color_code: true, is_active: true, is_default: true }

export const inventorySelect = {
  id: true,
  name: true,
  category_id: true,
  sku_code: true,
  quantity_in_stock: true,
  unit_price: true,
  status_id: true,
  reorder_level: true,
  created_at: true,
  updated_at: true,
  amount_base: true,
  currency: true,
  exchange_rate: true,
  _count: { select: { movements: true } },
  category: { select: optionSelect },
  status: { select: optionSelect }
}

export const inventoryMovementSelect = {
  id: true,
  inventory_id: true,
  movement_type: true,
  direction: true,
  quantity: true,
  quantity_before: true,
  quantity_after: true,
  occurred_at: true,
  reference_id: true,
  related_inventory_id: true,
  source_vendor: true,
  reason: true,
  assigned_staff_id: true,
  project_id: true,
  expected_quantity: true,
  counted_quantity: true,
  notes: true,
  created_by_user_id: true,
  created_at: true,
  created_by_user: { select: { id: true, name: true, email: true } },
  assigned_staff: { select: { id: true, first_name: true, last_name: true, position: true } },
  project: {
    select: { id: true, project_code: true, title: true, client: { select: { id: true, company_name: true } } }
  }
}

const assetHandoverStaffSelect = { id: true, first_name: true, last_name: true, position: true }

export const assetHandoverListSelect = {
  id: true,
  handover_number: true,
  issued_at: true,
  notes: true,
  status: true,
  created_at: true,
  staff: { select: assetHandoverStaffSelect },
  created_by_user: { select: { id: true, name: true } },
  items: { select: { id: true, quantity: true, item_name: true, sku_code: true } }
}

export const assetHandoverDetailSelect = {
  ...assetHandoverListSelect,
  items: {
    select: {
      id: true,
      inventory_id: true,
      movement_id: true,
      item_name: true,
      sku_code: true,
      quantity: true,
      condition: true,
      notes: true,
      created_at: true,
      inventory: { select: { id: true, name: true, sku_code: true } }
    },
    orderBy: { created_at: 'asc' }
  },
  returns: {
    select: {
      id: true,
      notes: true,
      created_at: true,
      returned_by_user: { select: { id: true, name: true } },
      items: { select: { id: true, handover_item_id: true, quantity: true, inventory_id: true } }
    },
    orderBy: { created_at: 'desc' }
  }
}

const numberString = (value, scale = 2) => (value == null ? null : toFiniteNumber(value).toFixed(scale))
const iso = value => value?.toISOString() || null

export const getStockState = item => {
  const quantity = Number(item.quantity_in_stock || 0)
  const reorderLevel = Number(item.reorder_level || 0)

  if (quantity <= 0) return 'OUT_OF_STOCK'
  if (quantity <= reorderLevel) return 'LOW_STOCK'

  return 'IN_STOCK'
}

export const normalizeInventoryItem = item =>
  serializeData({
    ...item,
    unit_price: numberString(item.unit_price),
    amount_base: numberString(item.amount_base),
    exchange_rate: numberString(item.exchange_rate, 4),
    total_value: numberString(toFiniteNumber(item.unit_price) * item.quantity_in_stock),
    total_value_base: numberString(toFiniteNumber(item.amount_base) * item.quantity_in_stock),
    unit_value_usd: numberString(
      item.currency === 'USD' ? item.unit_price : convertAfnToUsd(item.unit_price, item.exchange_rate)
    ),
    total_value_usd: numberString(
      (item.currency === 'USD'
        ? toFiniteNumber(item.unit_price)
        : convertAfnToUsd(item.unit_price, item.exchange_rate)) * item.quantity_in_stock
    ),
    has_movement_history: Boolean(item._count?.movements),
    can_delete: !item._count?.movements,
    stock_state: getStockState(item),
    created_at: iso(item.created_at),
    updated_at: iso(item.updated_at)
  })

export const normalizeInventoryMovement = movement =>
  serializeData({
    ...movement,
    source_vendor: formatLedgerText(movement.source_vendor),
    reason: formatLedgerText(movement.reason),
    assigned_staff: movement.assigned_staff
      ? {
          ...movement.assigned_staff,
          full_name: `${movement.assigned_staff.first_name} ${movement.assigned_staff.last_name}`.trim()
        }
      : null,
    notes: formatLedgerText(movement.notes),
    expected_quantity: movement.expected_quantity ?? null,
    counted_quantity: movement.counted_quantity ?? null,
    occurred_at: iso(movement.occurred_at),
    created_at: iso(movement.created_at)
  })

export const normalizeAssetHandover = handover =>
  serializeData({
    ...handover,
    staff: handover.staff
      ? {
          ...handover.staff,
          full_name: `${handover.staff.first_name} ${handover.staff.last_name}`.trim()
        }
      : null,
    notes: formatLedgerText(handover.notes),
    items: (handover.items || []).map(item => ({
      ...item,
      notes: formatLedgerText(item.notes),
      created_at: iso(item.created_at)
    })),
    returns: (handover.returns || []).map(item => ({
      ...item,
      notes: formatLedgerText(item.notes),
      created_at: iso(item.created_at)
    })),
    issued_at: iso(handover.issued_at),
    created_at: iso(handover.created_at),
    updated_at: iso(handover.updated_at)
  })

export const getInventoryBalances = async (client, inventoryIds, asOf = null) => {
  if (!inventoryIds.length) return new Map()

  const groups = await client.inventorymovement.groupBy({
    by: ['inventory_id', 'direction'],
    where: {
      inventory_id: { in: inventoryIds },
      ...(asOf ? { occurred_at: { lte: asOf } } : {})
    },
    _sum: { quantity: true }
  })

  const balances = new Map(inventoryIds.map(id => [id, 0]))
  const idsWithMovements = new Set()

  for (const group of groups) {
    const signedQuantity = (group._sum.quantity || 0) * (group.direction === 'OUT' ? -1 : 1)

    idsWithMovements.add(group.inventory_id)
    balances.set(group.inventory_id, (balances.get(group.inventory_id) || 0) + signedQuantity)
  }

  const legacyIds = inventoryIds.filter(id => !idsWithMovements.has(id))

  if (legacyIds.length) {
    const legacyItems = await client.inventory.findMany({
      where: {
        id: { in: legacyIds },
        ...(asOf ? { created_at: { lte: asOf } } : {})
      },
      select: { id: true, quantity_in_stock: true }
    })

    for (const item of legacyItems) balances.set(item.id, item.quantity_in_stock || 0)
  }

  return balances
}

export const ensureInventoryLedgerBaseline = async client => {
  const run = async transaction => {
    const legacyItems = await transaction.inventory.findMany({
      where: { quantity_in_stock: { gt: 0 }, movements: { none: {} } },
      select: { id: true, quantity_in_stock: true, created_at: true },
      take: 5000
    })

    let created = 0

    for (const item of legacyItems) {
      const movementCount = await transaction.inventorymovement.count({
        where: { inventory_id: item.id }
      })

      if (movementCount > 0) continue

      await transaction.inventorymovement.create({
        data: {
          inventory_id: item.id,
          movement_type: 'OPENING_BALANCE',
          direction: 'IN',
          quantity: item.quantity_in_stock,
          quantity_before: 0,
          quantity_after: item.quantity_in_stock,
          occurred_at: item.created_at,
          reference_id: `legacy-${item.id}`,
          notes: 'Opening balance migrated from the legacy stock quantity.'
        }
      })
      created += 1
    }

    return created
  }

  if (client) return run(client)

  return prisma.$transaction(run, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
}

export const recordInventoryMovement = async (
  transaction,
  {
    inventoryId,
    movementType,
    direction,
    quantity,
    occurredAt = new Date(),
    referenceId = null,
    relatedInventoryId = null,
    sourceVendor = null,
    reason = null,
    assignedStaffId = null,
    projectId = null,
    expectedQuantity = null,
    countedQuantity = null,
    notes = null,
    createdByUserId = null
  }
) => {
  const item = await transaction.inventory.findUnique({
    where: { id: inventoryId },
    select: {
      id: true,
      name: true,
      sku_code: true,
      quantity_in_stock: true,
      reorder_level: true,
      unit_price: true,
      amount_base: true,
      currency: true,
      exchange_rate: true
    }
  })

  if (!item) throw new Error('INVENTORY_NOT_FOUND')

  const normalizedType = String(movementType || '').toUpperCase()
  const normalizedDirection = String(direction || '').toUpperCase()
  const movementQuantity = Number.parseInt(quantity, 10)
  const isStockCount = normalizedType === STOCK_COUNT_MOVEMENT_TYPE

  if (!INVENTORY_MOVEMENT_TYPES.includes(normalizedType) || !['IN', 'OUT'].includes(normalizedDirection)) {
    throw new Error('INVALID_INVENTORY_MOVEMENT')
  }

  if (
    (normalizedDirection === 'IN' && !IN_MOVEMENT_TYPES.has(normalizedType) && !isStockCount) ||
    (normalizedDirection === 'OUT' && !OUT_MOVEMENT_TYPES.has(normalizedType) && !isStockCount)
  ) {
    throw new Error('INVALID_INVENTORY_MOVEMENT')
  }

  if (!Number.isInteger(movementQuantity) || movementQuantity <= 0) {
    throw new Error('INVALID_INVENTORY_QUANTITY')
  }

  const normalizedReason = String(reason || '').toUpperCase()

  if (isStockCount) {
    if (!INVENTORY_STOCK_COUNT_REASONS.includes(normalizedReason) || assignedStaffId || projectId || sourceVendor) {
      throw new Error('INVALID_INVENTORY_REASON')
    }

    if (
      !Number.isSafeInteger(expectedQuantity) ||
      expectedQuantity < 0 ||
      !Number.isSafeInteger(countedQuantity) ||
      countedQuantity < 0
    ) {
      throw new Error('INVALID_INVENTORY_QUANTITY')
    }
  } else if (
    normalizedDirection === 'OUT' &&
    normalizedType !== 'TRANSFER_OUT' &&
    !INVENTORY_STOCK_OUT_REASONS.includes(normalizedReason)
  ) {
    throw new Error('INVALID_INVENTORY_REASON')
  }

  if (!isStockCount && normalizedDirection === 'IN' && (normalizedReason || assignedStaffId || projectId)) {
    throw new Error('INVALID_INVENTORY_REASON')
  }

  if (normalizedReason === 'ASSIGNED_TO_STAFF') {
    const staff = assignedStaffId
      ? await transaction.hrmstaff.findFirst({ where: { id: assignedStaffId, status: 'ACTIVE' }, select: { id: true } })
      : null

    if (!staff) throw new Error('INVALID_INVENTORY_ASSIGNEE')
  } else if (assignedStaffId) {
    throw new Error('INVALID_INVENTORY_ASSIGNEE')
  }

  if (normalizedReason === 'CLIENT_PROJECT') {
    const project = projectId
      ? await transaction.project.findFirst({
          where: {
            id: projectId,
            client: { is: { status: 'ACTIVE' } },
            status: { is: { value: { notIn: ['COMPLETED', 'CANCELLED'] } } }
          },
          select: { id: true }
        })
      : null

    if (!project) throw new Error('INVALID_INVENTORY_PROJECT')
  } else if (projectId) {
    throw new Error('INVALID_INVENTORY_PROJECT')
  }

  const existingMovements = await transaction.inventorymovement.findMany({
    where: { inventory_id: inventoryId },
    select: { direction: true, quantity: true, occurred_at: true }
  })

  const latestOccurredAt = existingMovements.reduce(
    (latest, movement) => (!latest || movement.occurred_at > latest ? movement.occurred_at : latest),
    null
  )

  if (Number.isNaN(occurredAt?.getTime?.())) throw new Error('INVALID_INVENTORY_MOVEMENT_DATE')
  if (latestOccurredAt && occurredAt < latestOccurredAt) throw new Error('BACKDATED_INVENTORY_MOVEMENT')

  let currentBalance = existingMovements.reduce(
    (total, movement) => total + movement.quantity * (movement.direction === 'OUT' ? -1 : 1),
    0
  )

  if (existingMovements.length === 0 && item.quantity_in_stock > 0) {
    await transaction.inventorymovement.create({
      data: {
        inventory_id: inventoryId,
        movement_type: 'OPENING_BALANCE',
        direction: 'IN',
        quantity: item.quantity_in_stock,
        quantity_before: 0,
        quantity_after: item.quantity_in_stock,
        reference_id: `legacy-${inventoryId}`,
        notes: 'Opening balance migrated from the legacy stock quantity.'
      }
    })
    currentBalance = item.quantity_in_stock
  }

  const nextBalance = calculateStockAfterMovement(currentBalance, movementQuantity, normalizedDirection)

  const stockState = getStockState({ quantity_in_stock: nextBalance, reorder_level: item.reorder_level })

  const automaticStatus = await transaction.option.findUnique({
    where: { category_value: { category: 'INVENTORY_STATUS', value: stockState } },
    select: { id: true }
  })

  if (!automaticStatus) throw new Error('STATUS_NOT_CONFIGURED')

  const movement = await transaction.inventorymovement.create({
    data: {
      inventory_id: inventoryId,
      movement_type: normalizedType,
      direction: normalizedDirection,
      quantity: movementQuantity,
      quantity_before: currentBalance,
      quantity_after: nextBalance,
      occurred_at: occurredAt,
      reference_id: referenceId,
      related_inventory_id: normalizedType.startsWith('TRANSFER_') ? relatedInventoryId : null,
      source_vendor:
        normalizedDirection === 'IN'
          ? sanitizeHtml(sourceVendor || '', { allowedTags: [], allowedAttributes: {} }).trim() || null
          : null,
      reason: normalizedDirection === 'OUT' || isStockCount ? normalizedReason || null : null,
      assigned_staff_id: normalizedReason === 'ASSIGNED_TO_STAFF' ? assignedStaffId : null,
      project_id: normalizedReason === 'CLIENT_PROJECT' ? projectId : null,
      expected_quantity: isStockCount ? expectedQuantity : null,
      counted_quantity: isStockCount ? countedQuantity : null,
      notes: sanitizeHtml(notes || '', { allowedTags: [], allowedAttributes: {} }).trim() || null,
      created_by_user_id: createdByUserId
    },
    select: inventoryMovementSelect
  })

  const updatedItem = await transaction.inventory.update({
    where: { id: inventoryId },
    data: { quantity_in_stock: nextBalance, status_id: automaticStatus.id },
    select: inventorySelect
  })

  return { item: updatedItem, movement }
}

const toUtcDay = value => new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()))

export const createInventoryExpenseAllocation = async (
  transaction,
  { item, movement, expenseTypeId, createdByUserId }
) => {
  const stockCountReasons = new Set(['PHYSICAL_AUDIT_DISCREPANCY', 'DAMAGED', 'LOST'])
  const isStockCount = movement.movement_type === STOCK_COUNT_MOVEMENT_TYPE

  const eligibleReasons = new Set([
    'CLIENT_PROJECT',
    'INTERNAL_OFFICE_USE',
    'DAMAGED_LOST_WRITTEN_OFF',
    ...stockCountReasons
  ])

  if (
    movement.direction !== 'OUT' ||
    !eligibleReasons.has(movement.reason) ||
    !expenseTypeId ||
    (movement.reason === 'CLIENT_PROJECT' && !movement.project_id) ||
    (isStockCount && !stockCountReasons.has(movement.reason))
  ) {
    throw new Error('INVALID_INVENTORY_EXPENSE_ALLOCATION')
  }

  const expenseType = await transaction.option.findFirst({
    where: { id: expenseTypeId, category: 'EXPENSE_TYPE', is_active: true },
    select: { id: true }
  })

  if (!expenseType) throw new Error('INVALID_INVENTORY_EXPENSE_TYPE')

  const unitPrice = new Prisma.Decimal(item.unit_price)
  const unitAmountBase = new Prisma.Decimal(item.amount_base)
  const quantity = new Prisma.Decimal(movement.quantity)
  const subtotal = unitPrice.mul(quantity).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
  const amountBase = unitAmountBase.mul(quantity).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
  const occurredAt = movement.occurred_at
  const context = movement.project_id ? `Project ${movement.project_id}` : 'Company use'
  const description = `Inventory allocation for ${item.sku_code} (${item.name}) — ${context}.`

  const expense = await transaction.financeexpense.create({
    data: {
      voucher_number: `INV-ALLOC-${movement.id.slice(-12).toUpperCase()}`,
      inventory_movement_id: movement.id,
      project_id: movement.project_id,
      vendor_payee: `Inventory: ${item.sku_code}`,
      approval_status: 'PAID',
      approved_at: occurredAt,
      paid_at: occurredAt,
      expense_date: toUtcDay(occurredAt),
      details: description,
      expense_type_id: expenseType.id,
      quantity: movement.quantity,
      unit_price: unitPrice,
      sub_total: subtotal,
      currency: item.currency,
      exchange_rate: item.exchange_rate,
      amount_base: amountBase,
      is_inventory_allocation: true
    },
    select: { id: true, voucher_number: true, amount_base: true }
  })

  await postBalancedJournal(transaction, {
    sourceType: isStockCount ? 'INVENTORY_STOCK_COUNT_SHORTAGE' : 'INVENTORY_ALLOCATION',
    sourceId: movement.id,
    currency: item.currency,
    exchangeRate: item.exchange_rate,
    entryDate: toUtcDay(occurredAt),
    description,
    postedByUserId: createdByUserId,
    lines: [
      {
        expenseId: expense.id,
        accountCode: isStockCount
          ? 'EXPENSE-INVENTORY-SHRINKAGE'
          : movement.project_id
            ? 'EXPENSE-PROJECT'
            : 'EXPENSE-OVERHEAD',
        debitAmount: subtotal,
        debitBase: amountBase,
        description
      },
      {
        accountCode: 'INVENTORY-ASSET',
        creditAmount: subtotal,
        creditBase: amountBase,
        description: `Inventory issued: ${item.sku_code} (${movement.id})`
      }
    ]
  })

  return expense
}

export const postInventoryStockCountSurplusJournal = async (transaction, { item, movement, createdByUserId }) => {
  if (
    movement.movement_type !== STOCK_COUNT_MOVEMENT_TYPE ||
    movement.direction !== 'IN' ||
    !INVENTORY_STOCK_COUNT_REASONS.includes(movement.reason)
  ) {
    throw new Error('INVALID_INVENTORY_STOCK_COUNT_SURPLUS')
  }

  const quantity = new Prisma.Decimal(movement.quantity)
  const amount = new Prisma.Decimal(item.unit_price).mul(quantity).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
  const amountBase = new Prisma.Decimal(item.amount_base).mul(quantity).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
  const description = `Inventory stock-count surplus for ${item.sku_code} (${item.name}) — ${movement.reason}.`

  return postBalancedJournal(transaction, {
    sourceType: 'INVENTORY_STOCK_COUNT_SURPLUS',
    sourceId: movement.id,
    currency: item.currency,
    exchangeRate: item.exchange_rate,
    entryDate: movement.occurred_at,
    description,
    postedByUserId: createdByUserId,
    lines: [
      { accountCode: 'INVENTORY-ASSET', debitAmount: amount, debitBase: amountBase, description },
      { accountCode: 'INCOME-INVENTORY-GAIN', creditAmount: amount, creditBase: amountBase, description }
    ]
  })
}

export const inventoryPayload = (payload, setup) => ({
  name: payload?.name || '',
  sku_code: String(payload?.sku_code || '')
    .trim()
    .toUpperCase(),
  category_id: payload?.category_id || '',
  quantity_in_stock: String(payload?.quantity_in_stock ?? '0'),
  unit_price: String(payload?.unit_price ?? ''),
  reorder_level: String(payload?.reorder_level ?? '5'),
  currency: payload?.currency || SYSTEM_BASE_CURRENCY,
  exchange_rate: String(payload?.exchange_rate || setup.usd_afn_exchange_rate || '')
})

export const getInventoryOptions = async () => {
  const [categories, statuses, staff, expenseTypes, setup] = await Promise.all([
    prisma.option.findMany({
      where: { category: 'INVENTORY_CATEGORY', is_active: true },
      select: optionSelect,
      orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
    }),
    prisma.option.findMany({
      where: { category: 'INVENTORY_STATUS', is_active: true },
      select: optionSelect,
      orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
    }),
    prisma.hrmstaff.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, first_name: true, last_name: true, position: true },
      orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }],
      take: 1000
    }),
    prisma.option.findMany({
      where: { category: 'EXPENSE_TYPE', is_active: true },
      select: optionSelect,
      orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
    }),
    getCompanySetupRecord()
  ])

  return {
    categories,
    statuses,
    staff: staff.map(item => ({ ...item, full_name: `${item.first_name} ${item.last_name}`.trim() })),
    expenseTypes,
    setup
  }
}

export const prepareInventoryData = async (values, messages, options, current = null) => {
  const category = options.categories.find(option => option.id === values.category_id)

  if (!category) return { success: false, error: messages.invalidRelation }

  const quantity = Number.parseInt(values.quantity_in_stock, 10)
  const reorderLevel = Number.parseInt(values.reorder_level, 10)
  const unitPrice = toFiniteNumber(values.unit_price)
  const exchangeRate = toFiniteNumber(values.exchange_rate)

  if (current && quantity !== current.quantity_in_stock) {
    return { success: false, error: messages.stockLocked || messages.quantityInvalid }
  }

  const valuationChanged =
    current &&
    (current.currency !== values.currency ||
      toFiniteNumber(current.unit_price) !== unitPrice ||
      toFiniteNumber(current.exchange_rate) !== exchangeRate)

  if (current?.has_movement_history && valuationChanged) {
    return { success: false, error: messages.valuationLocked || messages.stockLocked || messages.priceInvalid }
  }

  const effectiveQuantity = current ? current.quantity_in_stock : 0
  const stockState = getStockState({ quantity_in_stock: effectiveQuantity, reorder_level: reorderLevel })
  const automaticStatus = options.statuses.find(option => option.value === stockState)

  if (!automaticStatus) return { success: false, error: messages.statusMissing }

  return {
    success: true,
    openingQuantity: current ? 0 : quantity,
    data: {
      name: sanitizeHtml(values.name, { allowedTags: [], allowedAttributes: {} }).trim(),
      ...(values.sku_code && { sku_code: values.sku_code }),
      category_id: category.id,
      quantity_in_stock: effectiveQuantity,
      unit_price: new Prisma.Decimal(unitPrice),
      status_id: automaticStatus.id,
      reorder_level: reorderLevel,
      amount_base: new Prisma.Decimal(
        convertToBaseCurrency(unitPrice, values.currency, exchangeRate, SYSTEM_BASE_CURRENCY)
      ),
      currency: values.currency,
      exchange_rate: new Prisma.Decimal(exchangeRate),
      ...(current && !values.sku_code && { sku_code: current.sku_code })
    }
  }
}

export const nextInventorySku = async (client = prisma) => {
  return nextSequentialNumber(client, 'inventory', { prefix: 'ITM-', digits: 3 })
}

export const nextAssetHandoverNumber = async (client = prisma) => {
  return nextSequentialNumber(client, 'assetHandover', { prefix: 'AH-', digits: 5 })
}
