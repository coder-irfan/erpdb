import { getPermissionImplications } from '@/data/permissionRegistry'

const normalizeRole = role => String(role || '').trim().toLowerCase().replace(/[\s-]+/g, '_')

const hasSuperAdminRole = session =>
  (session?.user?.roles || []).some(role => normalizeRole(role) === 'super_admin')

const hasWildcardAccess = session =>
  session?.user?.all_permissions === true || (session?.user?.permissions || []).includes('*')

const PAYROLL_PAYOUT_ROLES = new Set(['super_admin', 'admin', 'finance_manager'])
const ATTENDANCE_PAYROLL_OVERRIDE_ROLES = new Set(['super_admin', 'hr_admin'])
const ADMINISTRATIVE_ROLES = new Set(['super_admin', 'administrator', 'admin'])

export const hasAdministrativeRole = session =>
  (session?.user?.roles || []).some(role => ADMINISTRATIVE_ROLES.has(normalizeRole(role)))

export const hasAttendancePayrollOverrideRole = session =>
  (session?.user?.roles || []).some(role =>
    ATTENDANCE_PAYROLL_OVERRIDE_ROLES.has(normalizeRole(role))
  )

export const hasPayrollPayoutRole = session =>
  (session?.user?.roles || []).some(role => PAYROLL_PAYOUT_ROLES.has(normalizeRole(role)))

export const hasPermission = (session, requiredPermissionKey) => {
  if (!requiredPermissionKey) return false

  const permissions = session?.user?.permissions || []

  return (
    hasSuperAdminRole(session) ||
    hasWildcardAccess(session) ||
    permissions.includes(requiredPermissionKey) ||
    getPermissionImplications(requiredPermissionKey).some(permission => permissions.includes(permission))
  )
}

export const hasAnyPermission = (session, permissionKeys) => {
  if (!Array.isArray(permissionKeys) || permissionKeys.length === 0) return false

  return hasSuperAdminRole(session) || permissionKeys.some(permission => hasPermission(session, permission))
}

export const hasAllPermissions = (session, permissionKeys) => {
  if (!Array.isArray(permissionKeys)) return false

  return hasSuperAdminRole(session) || permissionKeys.every(permission => hasPermission(session, permission))
}
