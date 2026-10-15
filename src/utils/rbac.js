import { getPermissionImplications } from '@/data/permissionRegistry'

const normalizeRole = role =>
  String(role || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')

const getAccessContext = subject => subject?.user || subject || {}

const getPermissions = subject => {
  const permissions = getAccessContext(subject).permissions

  if (permissions instanceof Set) return permissions

  return new Set(Array.isArray(permissions) ? permissions : [])
}

const getRoles = subject => {
  const roles = getAccessContext(subject).roles

  return Array.isArray(roles) ? roles : roles ? [roles] : []
}

export const hasSuperAdminRole = subject => getRoles(subject).some(role => normalizeRole(role) === 'super_admin')

const hasWildcardAccess = subject =>
  getAccessContext(subject).all_permissions === true || getPermissions(subject).has('*')

const PAYROLL_PAYOUT_ROLES = new Set(['super_admin', 'admin', 'finance_manager'])
const ATTENDANCE_PAYROLL_OVERRIDE_ROLES = new Set(['super_admin', 'hr_admin'])
const ADMINISTRATIVE_ROLES = new Set(['super_admin', 'administrator', 'admin'])

export const hasAdministrativeRole = session =>
  getRoles(session).some(role => ADMINISTRATIVE_ROLES.has(normalizeRole(role)))

export const hasAttendancePayrollOverrideRole = session =>
  getRoles(session).some(role => ATTENDANCE_PAYROLL_OVERRIDE_ROLES.has(normalizeRole(role)))

export const hasPayrollPayoutRole = session =>
  getRoles(session).some(role => PAYROLL_PAYOUT_ROLES.has(normalizeRole(role)))

export const hasPermission = (subject, requiredPermissionKey) => {
  if (!requiredPermissionKey) return false

  const permissions = getPermissions(subject)

  return (
    hasSuperAdminRole(subject) ||
    hasWildcardAccess(subject) ||
    permissions.has(requiredPermissionKey) ||
    getPermissionImplications(requiredPermissionKey).some(permission => permissions.has(permission))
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
