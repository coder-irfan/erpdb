import { permissions } from '@/data/permissionRegistry'

// The registry is application configuration, not role seed data. This keeps
// the selectable permission catalogue present without creating roles, users,
// or assignments and never removes an existing permission.
export const syncPermissionRegistry = async client => {
  const existingPermissions = await client.permission.findMany({
    where: { key: { in: permissions.map(permission => permission.key) } },
    select: { id: true, key: true, module: true, description: true }
  })

  const existingByKey = new Map(existingPermissions.map(permission => [permission.key, permission]))

  const missingPermissions = permissions.filter(permission => !existingByKey.has(permission.key))

  const changedPermissions = permissions.filter(permission => {
    const existing = existingByKey.get(permission.key)

    return existing && (existing.module !== permission.module || existing.description !== permission.description)
  })

  // The roles page loads this catalogue frequently. Avoid hundreds of upserts
  // on every request: in the normal case this is one read and no writes.
  const operations = [
    ...(missingPermissions.length > 0
      ? [client.permission.createMany({ data: missingPermissions, skipDuplicates: true })]
      : []),
    ...changedPermissions.map(permission =>
      client.permission.update({
        where: { id: existingByKey.get(permission.key).id },
        data: { module: permission.module, description: permission.description }
      })
    )
  ]

  if (operations.length > 0) await client.$transaction(operations)
}
