import { authorizeAction } from '@/libs/actionAuthorization'
import { ensureInventoryLedgerBaseline, INVENTORY_UPDATE_PERMISSIONS } from '@/libs/inventory'
import { prisma } from '@/libs/prisma'

const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })

export async function POST() {
  const authorization = await authorizeAction(INVENTORY_UPDATE_PERMISSIONS)

  if (!authorization.authorized) {
    return errorResponse(
      authorization.error,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )
  }

  try {
    const created = await ensureInventoryLedgerBaseline()

    await prisma.auditlog.create({
      data: {
        user_id: authorization.session.user.id,
        action: 'INVENTORY_LEDGER_BASELINE_CREATED',
        module: 'INVENTORY',
        details: { movementCount: created, source: 'EXPLICIT_MAINTENANCE_ACTION' }
      }
    })

    return Response.json({ success: true, created })
  } catch {
    return errorResponse('Inventory ledger baseline could not be created.', 500, 'INVENTORY_BASELINE_FAILED')
  }
}
