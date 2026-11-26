import { getInventoryDictionary } from '@/data/dictionaries/inventory'
import { authorizeAction } from '@/libs/actionAuthorization'
import { getInventoryBalances, getInventoryOptions, INVENTORY_READ_PERMISSIONS } from '@/libs/inventory'
import { prisma } from '@/libs/prisma'

const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')

export async function GET(request) {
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
    const [items, options] = await Promise.all([
      prisma.inventory.findMany({
        select: { id: true, name: true, sku_code: true, quantity_in_stock: true },
        orderBy: [{ name: 'asc' }, { sku_code: 'asc' }],
        take: 5000
      }),
      getInventoryOptions()
    ])

    const balances = await getInventoryBalances(
      prisma,
      items.map(item => item.id)
    )

    const availableItems = items
      .map(item => ({ ...item, quantity_in_stock: balances.get(item.id) || 0 }))
      .filter(item => item.quantity_in_stock > 0)

    return Response.json({ success: true, data: { items: availableItems, staff: options.staff } })
  } catch {
    return Response.json({ success: false, error: dictionary.handover.messages.optionsLoadFailed }, { status: 500 })
  }
}
