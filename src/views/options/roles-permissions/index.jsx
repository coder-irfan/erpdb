'use client'

import { useEffect, useState } from 'react'

import { createPortal } from 'react-dom'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomAvatar from '@core/components/mui/Avatar'
import { createRole, deleteRole, toggleRoleStatus, updateRolePermissions } from '@/app/actions/roleActions'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import {
  assignUserRole,
  deleteUser,
  inviteUser,
  removeUserAccess,
  revokeUserInvitation,
  updateUserStatus
} from '@/app/actions/userActions'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'

import CreateRoleDialog from './CreateRoleDialog'
import InviteUserDialog from './InviteUserDialog'
import PermissionDrawer from './PermissionDrawer'
import UsersTable from './UsersTable'

const replaceCount = (value, count) => value.replace('{count}', String(count))
const replaceToken = (value, token, replacement) => value.replace(`{${token}}`, replacement)
const ROLE_DISPLAY_PRIORITY = { system_owner: 0, super_admin: 1 }

const sortRolesForDisplay = roles =>
  [...roles].sort((first, second) => {
    const firstPriority = ROLE_DISPLAY_PRIORITY[first.name] ?? 2
    const secondPriority = ROLE_DISPLAY_PRIORITY[second.name] ?? 2

    return firstPriority - secondPriority || first.displayName.localeCompare(second.displayName)
  })

const RolesPermissionsView = ({
  dictionary,
  locale,
  initialRoles,
  permissionGroups,
  initialUsers,
  initialStaff,
  initialError,
  capabilities
}) => {
  const [roles, setRoles] = useState(() => sortRolesForDisplay(initialRoles))
  const [users, setUsers] = useState(initialUsers)
  const [staff, setStaff] = useState(initialStaff)
  const [permissionRole, setPermissionRole] = useState(null)
  const [createRoleOpen, setCreateRoleOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [busyRoleId, setBusyRoleId] = useState(null)
  const [roleToDelete, setRoleToDelete] = useState(null)
  const [isDeletingRole, setIsDeletingRole] = useState(false)
  const [roleDeactivationConfirmation, setRoleDeactivationConfirmation] = useState(null)
  const [isConfirmingRoleDeactivation, setIsConfirmingRoleDeactivation] = useState(false)
  const [headerActionTarget, setHeaderActionTarget] = useState(null)

  const activeRoles = roles.filter(role => role.isActive)
  const currentUserIsSystemOwner = users.some(user => user.isCurrentUser && user.isSystemOwner)

  const invitationRoles = currentUserIsSystemOwner
    ? activeRoles.filter(role => role.name !== 'system_owner')
    : activeRoles.filter(role => !['system_owner', 'super_admin'].includes(role.name))

  useEffect(() => {
    setHeaderActionTarget(document.getElementById('roles-page-action'))
  }, [])

  const runAction = async (action, fallbackError) => {
    try {
      return await action()
    } catch {
      return { success: false, error: fallbackError }
    }
  }

  const handlePermissionSave = async (roleId, permissionIds) => {
    const result = await runAction(
      () => updateRolePermissions({ roleId, permissionIds, locale }),
      dictionary.messages.operationFailed
    )

    if (!result.success) {
      toast.error(result.error)

      return false
    }

    setRoles(current => current.map(role => (role.id === roleId ? result.data : role)))
    toast.success(result.message)

    return true
  }

  const handleRoleCreate = async values => {
    const result = await runAction(() => createRole({ ...values, locale }), dictionary.messages.operationFailed)

    if (!result.success) {
      toast.error(result.error)

      return false
    }

    setRoles(current => sortRolesForDisplay([...current, result.data]))
    toast.success(result.message)

    return true
  }

  const handleRoleStatusChange = async (role, confirmDeactivation = false) => {
    setBusyRoleId(role.id)

    const result = await runAction(
      () =>
        toggleRoleStatus({
          roleId: role.id,
          isActive: !role.isActive,
          confirmDeactivation,
          locale
        }),
      dictionary.messages.operationFailed
    )

    if (!result.success && result.code === 'ROLE_DEACTIVATION_CONFIRMATION_REQUIRED') {
      setRoleDeactivationConfirmation({ role, ...(result.data || {}) })
    } else if (!result.success) toast.error(result.error)
    else {
      setRoles(current => current.map(item => (item.id === role.id ? result.data : item)))
      toast.success(result.message)
    }

    setBusyRoleId(null)
  }

  const confirmRoleDeactivation = async () => {
    if (!roleDeactivationConfirmation) return

    setIsConfirmingRoleDeactivation(true)

    try {
      await handleRoleStatusChange(roleDeactivationConfirmation.role, true)
      setRoleDeactivationConfirmation(null)
    } finally {
      setIsConfirmingRoleDeactivation(false)
    }
  }

  const handleRoleDelete = async () => {
    if (!roleToDelete) return

    setIsDeletingRole(true)

    const result = await runAction(
      () => deleteRole({ roleId: roleToDelete.id, locale }),
      dictionary.messages.operationFailed
    )

    if (!result.success) toast.error(result.error)
    else {
      setRoles(current => current.filter(role => role.id !== roleToDelete.id))
      setRoleToDelete(null)
      toast.success(result.message)
    }

    setIsDeletingRole(false)
  }

  const handleInvite = async values => {
    const result = await runAction(() => inviteUser({ ...values, locale }), dictionary.messages.operationFailed)

    if (!result.success) {
      toast.error(result.error)

      return false
    }

    setUsers(current => [result.data.user, ...current])

    if (values.staffId) setStaff(current => current.filter(employee => employee.id !== values.staffId))

    toast.success(result.message)

    return true
  }

  const handleStatusChange = async (userId, status) => {
    const result = await runAction(
      () => updateUserStatus({ userId, status, locale }),
      dictionary.messages.operationFailed
    )

    if (!result.success) {
      toast.error(result.error)

      return false
    }

    setUsers(current => current.map(user => (user.id === userId ? result.data : user)))
    toast.success(result.message)

    return true
  }

  const handleRoleChange = async (userId, roleId, confirmRoleReplacement = false) => {
    const result = await runAction(
      () => assignUserRole({ userId, roleId, confirmRoleReplacement, locale }),
      dictionary.messages.operationFailed
    )

    if (!result.success) {
      toast.error(result.error)

      return false
    }

    setUsers(current => current.map(user => (user.id === userId ? result.data : user)))
    toast.success(result.message)

    return true
  }

  const handleInvitationRevoke = async userId => {
    const result = await runAction(() => revokeUserInvitation({ userId, locale }), dictionary.messages.operationFailed)

    if (!result.success) {
      toast.error(result.error)

      return false
    }

    setUsers(current => current.filter(user => user.id !== result.data.deletedUserId))
    toast.success(result.message)

    return true
  }

  const handleUserAccessRemove = async userId => {
    const result = await runAction(() => removeUserAccess({ userId, locale }), dictionary.messages.operationFailed)

    if (!result.success) {
      toast.error(result.error)

      return false
    }

    setUsers(current =>
      result.data.deletedUserId
        ? current.filter(user => user.id !== result.data.deletedUserId)
        : current.map(user => (user.id === userId ? result.data : user))
    )
    toast.success(result.message)

    return true
  }

  const handleUserDelete = async userId => {
    const result = await runAction(() => deleteUser({ userId, locale }), dictionary.messages.operationFailed)

    if (!result.success) {
      toast.error(result.error)

      return false
    }

    setUsers(current => current.filter(user => user.id !== result.data.deletedUserId))
    toast.success(result.message)

    return true
  }

  return (
    <div className='flex flex-col md:gap-4 gap-2'>
      {initialError && <Alert severity='error'>{initialError}</Alert>}

      {capabilities.rolesCreate &&
        headerActionTarget &&
        createPortal(
          <Button
            data-tour='primary-action-btn'
            variant='contained'
            startIcon={<i className='tabler-shield-plus' />}
            onClick={() => setCreateRoleOpen(true)}
          >
            {dictionary.createRole}
          </Button>,
          headerActionTarget
        )}

      <div data-tour='role-management' className='grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3'>
        {roles.map(role => {
          const assignedUsers = users.filter(user => user.roles.some(userRole => userRole.id === role.id)).length
          const isSystemOwnerRole = role.name === 'system_owner'
          const isSuperAdminRole = role.name === 'super_admin'
          const canEditPermissions = !isSystemOwnerRole && (!isSuperAdminRole || currentUserIsSystemOwner)
          const isProtected = isSystemOwnerRole || (isSuperAdminRole && !currentUserIsSystemOwner)

          const protectionMessage = isSystemOwnerRole
            ? dictionary.systemOwnerRoleProtected
            : isSuperAdminRole
              ? currentUserIsSystemOwner
                ? dictionary.superAdminEditableByOwner
                : dictionary.superAdminProtected
              : null

          return (
            <Card key={role.id} className='h-full rounded-2xl border border-divider/80 shadow-sm'>
              <CardContent className='flex h-full flex-col gap-4'>
                <div className='flex items-start justify-between gap-3'>
                  <CustomAvatar skin='light' color={isProtected ? 'primary' : 'info'} size={44}>
                    <i className={isProtected ? 'tabler-crown' : 'tabler-shield-check'} />
                  </CustomAvatar>
                  <Chip
                    size='small'
                    variant='tonal'
                    color={role.isSystem ? 'primary' : 'secondary'}
                    label={role.isSystem ? dictionary.systemRole : dictionary.customRole}
                  />
                </div>
                <div>
                  <Typography variant='h5'>{role.displayName}</Typography>
                  <Typography color='text.secondary'>{role.description}</Typography>
                </div>
                <div className='flex flex-wrap gap-2'>
                  <Chip
                    size='small'
                    variant='tonal'
                    color={role.isActive ? 'success' : 'secondary'}
                    label={role.isActive ? dictionary.activeRole : dictionary.inactiveRole}
                  />
                  <Chip
                    size='small'
                    icon={<i className='tabler-users' />}
                    label={replaceCount(dictionary.usersAssigned, assignedUsers)}
                  />
                  <Chip
                    size='small'
                    icon={<i className='tabler-key' />}
                    label={replaceCount(dictionary.permissionsAssigned, role.permissions.length)}
                  />
                </div>
                {protectionMessage && (
                  <Typography variant='caption' color='text.secondary'>
                    {protectionMessage}
                  </Typography>
                )}
                {!role.isSystem && (
                  <FormControlLabel
                    control={
                      <Switch
                        color={role.isActive ? 'primary' : 'secondary'}
                        checked={role.isActive}
                        onChange={() => handleRoleStatusChange(role)}
                        disabled={!capabilities.rolesChangeStatus || busyRoleId === role.id}
                      />
                    }
                    label={role.isActive ? dictionary.activeRole : dictionary.inactiveRole}
                  />
                )}
                <div className='mt-auto flex flex-wrap gap-2'>
                  {capabilities.rolesUpdatePermissions && (
                    <Button
                      variant='tonal'
                      startIcon={<i className='tabler-edit' />}
                      disabled={!canEditPermissions}
                      onClick={() => setPermissionRole(role)}
                    >
                      {dictionary.editPermissions}
                    </Button>
                  )}
                  {capabilities.rolesDelete && !role.isSystem && (
                    <Button
                      variant='tonal'
                      color='error'
                      startIcon={<i className='tabler-trash' />}
                      disabled={assignedUsers > 0 || busyRoleId === role.id}
                      onClick={() => setRoleToDelete(role)}
                    >
                      {dictionary.deleteRole}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {capabilities.usersRead && (
        <UsersTable
          users={users}
          roles={activeRoles}
          locale={locale}
          onInvite={() => setInviteOpen(true)}
          onStatusChange={handleStatusChange}
          onRoleChange={handleRoleChange}
          onInvitationRevoke={handleInvitationRevoke}
          onUserAccessRemove={handleUserAccessRemove}
          onUserDelete={handleUserDelete}
          translations={dictionary}
          capabilities={capabilities}
        />
      )}

      {capabilities.rolesUpdatePermissions && (
        <PermissionDrawer
          open={Boolean(permissionRole)}
          role={permissionRole}
          groups={permissionGroups}
          canEditSuperAdmin={currentUserIsSystemOwner}
          onClose={() => setPermissionRole(null)}
          onSave={handlePermissionSave}
          translations={dictionary}
        />
      )}

      {capabilities.rolesCreate && (
        <CreateRoleDialog
          open={createRoleOpen}
          groups={permissionGroups}
          onClose={() => setCreateRoleOpen(false)}
          onSubmit={handleRoleCreate}
          translations={dictionary}
        />
      )}

      {capabilities.usersInvite && (
        <InviteUserDialog
          open={inviteOpen}
          roles={invitationRoles}
          staff={staff}
          onClose={() => setInviteOpen(false)}
          onSubmit={handleInvite}
          translations={dictionary}
        />
      )}

      <ConfirmationDeleteModal
        open={Boolean(roleToDelete)}
        title={dictionary.deleteRole}
        description={dictionary.deleteRoleConfirmation}
        itemName={roleToDelete?.displayName}
        confirmText={dictionary.deleteRole}
        cancelText={dictionary.cancel}
        loading={isDeletingRole}
        onClose={() => setRoleToDelete(null)}
        onConfirm={handleRoleDelete}
      />

      <Dialog
        open={Boolean(roleDeactivationConfirmation)}
        onClose={isConfirmingRoleDeactivation ? undefined : () => setRoleDeactivationConfirmation(null)}
        fullWidth
        maxWidth='xs'
        PaperProps={{ className: 'form-dialog-paper' }}
      >
        <DialogTitle>{dictionary.roleDeactivation.title}</DialogTitle>
        <DialogContent dividers className='flex flex-col gap-3'>
          <Typography color='text.secondary'>
            {replaceToken(
              dictionary.roleDeactivation.description,
              'role',
              roleDeactivationConfirmation?.role.displayName || ''
            )}
          </Typography>
          <Typography color='warning.main' className='font-medium'>
            {replaceCount(
              dictionary.roleDeactivation.affectedUsers,
              roleDeactivationConfirmation?.affectedUserCount || 0
            )}
          </Typography>
          {roleDeactivationConfirmation?.affectedUsers?.length > 0 && (
            <div className='flex flex-col gap-1'>
              <Typography variant='subtitle2'>{dictionary.roleDeactivation.affectedUsersList}</Typography>
              {roleDeactivationConfirmation.affectedUsers.map(user => (
                <Typography key={user.id} variant='body2' color='text.secondary'>
                  {user.name || user.email}
                  {user.name && user.email ? ` (${user.email})` : ''}
                </Typography>
              ))}
            </div>
          )}
        </DialogContent>
        <DialogActions className='p-5'>
          <Button
            variant='tonal'
            color='secondary'
            onClick={() => setRoleDeactivationConfirmation(null)}
            disabled={isConfirmingRoleDeactivation}
          >
            {dictionary.cancel}
          </Button>
          <Button
            variant='contained'
            color='error'
            onClick={confirmRoleDeactivation}
            disabled={isConfirmingRoleDeactivation}
          >
            <LoadingButtonContent loading={isConfirmingRoleDeactivation} loadingLabel={dictionary.saving}>
              {dictionary.roleDeactivation.confirm}
            </LoadingButtonContent>
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

export default RolesPermissionsView
