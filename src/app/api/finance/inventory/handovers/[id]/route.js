import { getInventoryDictionary } from '@/data/dictionaries/inventory'
import { authorizeAction } from '@/libs/actionAuthorization'
import { INVENTORY_READ_PERMISSIONS, assetHandoverDetailSelect, normalizeAssetHandover } from '@/libs/inventory'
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
