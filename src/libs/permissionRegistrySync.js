import { permissions } from '@/data/permissionRegistry'

// The registry is application configuration, not role seed data. This keeps
// the selectable permission catalogue present without creating roles, users,
// or assignments and never removes an existing permission.
export const syncPermissionRegistry = async client => {
  await client.$transaction(
    permissions.map(permission =>
      client.permission.upsert({
        where: { key: permission.key },
        update: { module: permission.module, description: permission.description },
        create: permission
      })
    )
  )
}
