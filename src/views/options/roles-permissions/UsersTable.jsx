'use client'

import { useMemo, useState } from 'react'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'

import CustomTextField from '@core/components/mui/TextField'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import UserAvatar from '@/components/common/UserAvatar'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'

import tableStyles from '@core/styles/table.module.css'

const STATUS_COLORS = {
  ACTIVE: 'success',
  INACTIVE: 'secondary',
  SUSPENDED: 'error',
  PENDING_ACTIVATION: 'warning'
}

const formatDate = (value, locale) => {
  const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

  try {
    return new Intl.DateTimeFormat(localeMap[locale] || 'en-US', { dateStyle: 'medium' }).format(new Date(value))
  } catch {
    return new Date(value).toLocaleDateString()
  }
}

const UsersTable = ({
  users,
  roles,
  locale,
  onInvite,
  onStatusChange,
  onRoleChange,
  onInvitationRevoke,
  onUserAccessRemove,
  onUserDelete,
  translations,
  capabilities
}) => {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)

  const invitedByLabel = user => {
    const invitedBy = user.invitedBy

    if (!invitedBy) return translations.table.system

    return invitedBy.roleDisplayName ? `${invitedBy.roleDisplayName} · ${invitedBy.name}` : invitedBy.name
  }

  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [busyUserId, setBusyUserId] = useState(null)
  const [roleUser, setRoleUser] = useState(null)
  const [selectedRoleId, setSelectedRoleId] = useState('')
  const [isRoleSaving, setIsRoleSaving] = useState(false)
  const [roleReplacementConfirmation, setRoleReplacementConfirmation] = useState(null)
  const [isConfirmingRoleReplacement, setIsConfirmingRoleReplacement] = useState(false)
  const [confirmAction, setConfirmAction] = useState(null)
  const [isConfirming, setIsConfirming] = useState(false)

  const currentUserIsSystemOwner = users.some(user => user.isCurrentUser && user.isSystemOwner)

  const assignableRoles = currentUserIsSystemOwner
    ? roles.filter(role => role.name !== 'system_owner')
    : roles.filter(role => !['system_owner', 'super_admin'].includes(role.name))

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()

    if (!query) return users

    return users.filter(user =>
      [
        user.name,
        user.email,
        user.status,
        user.invitedBy?.name,
        user.invitedBy?.roleDisplayName,
        user.staff?.name,
        ...user.roles.map(role => role.displayName)
      ]
        .filter(Boolean)
        .some(value => value.toLocaleLowerCase().includes(query))
    )
  }, [search, users])

  const paginatedUsers = filteredUsers.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)

  const handleStatusChange = async (userId, status) => {
    setBusyUserId(userId)

    try {
      return await onStatusChange(userId, status)
    } finally {
      setBusyUserId(null)
    }
  }

  const openRoleDialog = user => {
    setRoleUser(user)
    setSelectedRoleId(user.roles[0]?.id ?? '')
  }

  const closeRoleDialog = () => {
    if (!isRoleSaving && !roleReplacementConfirmation) setRoleUser(null)
  }

  const saveRole = async () => {
    if (!roleUser || !selectedRoleId) return

    const currentRoleIds = roleUser.roles.map(role => role.id)
    const targetAlreadyAssigned = currentRoleIds.length === 1 && currentRoleIds[0] === selectedRoleId

    if (targetAlreadyAssigned) {
      setRoleUser(null)

      return
    }

    setRoleReplacementConfirmation({
      user: roleUser,
      currentRoles: roleUser.roles,
      nextRole: assignableRoles.find(role => role.id === selectedRoleId)
    })
  }

  const confirmRoleReplacement = async () => {
    if (!roleReplacementConfirmation || !selectedRoleId) return

    setIsConfirmingRoleReplacement(true)
    setIsRoleSaving(true)

    try {
      const succeeded = await onRoleChange(roleReplacementConfirmation.user.id, selectedRoleId, true)

      if (succeeded) {
        setRoleReplacementConfirmation(null)
        setRoleUser(null)
      }
    } finally {
      setIsRoleSaving(false)
      setIsConfirmingRoleReplacement(false)
    }
  }

  const confirmUserAction = async () => {
    if (!confirmAction) return

    setIsConfirming(true)

    try {
      const succeeded =
        confirmAction.type === 'revoke'
          ? await onInvitationRevoke(confirmAction.user.id)
          : confirmAction.type === 'delete'
            ? await onUserDelete(confirmAction.user.id)
            : await onUserAccessRemove(confirmAction.user.id)

      if (succeeded) setConfirmAction(null)
    } finally {
      setIsConfirming(false)
    }
  }

  const renderActions = user => {
    const protectedUser = user.isCurrentUser || user.isSystemOwner || (user.isSuperAdmin && !currentUserIsSystemOwner)
    const currentStatusIsSelectable = ['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(user.status)

    return (
      <EntityActionsMenu
        actions={[
          capabilities.usersAssignRole && {
            label: translations.editUserRole,
            icon: 'tabler-user-cog',
            disabled: protectedUser || busyUserId === user.id,
            onClick: () => openRoleDialog(user)
          },
          capabilities.usersRevokeInvitation &&
            user.status === 'PENDING_ACTIVATION' && {
              label: translations.revokeInvitation,
              icon: 'tabler-mail-x',
              color: 'error',
              disabled: protectedUser || busyUserId === user.id,
              onClick: () => setConfirmAction({ type: 'revoke', user })
            },
          capabilities.usersRemoveAccess &&
            user.status === 'INACTIVE' &&
            user.roles.length === 0 && {
              label: translations.deleteUser,
              icon: 'tabler-trash',
              color: 'error',
              disabled: protectedUser || busyUserId === user.id,
              onClick: () => setConfirmAction({ type: 'delete', user })
            },
          capabilities.usersRemoveAccess &&
            user.status !== 'PENDING_ACTIVATION' &&
            !(user.status === 'INACTIVE' && user.roles.length === 0) && {
              label: translations.removeAccess,
              icon: 'tabler-user-x',
              color: 'error',
              disabled: protectedUser || busyUserId === user.id,
              onClick: () => setConfirmAction({ type: 'remove', user })
            }
        ]}
        statusOptions={
          capabilities.usersChangeStatus && currentStatusIsSelectable
            ? ['ACTIVE', 'INACTIVE', 'SUSPENDED'].map(status => ({ id: status, label: translations.status[status] }))
            : []
        }
        currentStatus={user.status}
        statusDisabled={protectedUser || busyUserId === user.id}
        changeStatusLabel={translations.changeStatus}
        moreActionsLabel={translations.table.actions}
        onStatusChange={status => handleStatusChange(user.id, status)}
      />
    )
  }

  return (
    <>
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <CardContent>
          <div className='flex flex-wrap items-center justify-between gap-4'>
            <CustomTextField
              value={search}
              onChange={event => {
                setSearch(event.target.value)
                setPage(0)
              }}
              placeholder={translations.searchUsers}
              className='is-full sm:is-[300px]'
              slotProps={{ input: { startAdornment: <i className='tabler-search text-textSecondary' /> } }}
            />
            {capabilities.usersInvite && (
              <Button
                variant='contained'
                startIcon={<i className='tabler-user-plus' />}
                onClick={onInvite}
                className='is-full sm:is-auto'
              >
                {translations.inviteUser}
              </Button>
            )}
          </div>
        </CardContent>
        <ResponsiveDataTable
          mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
          mobileRows={paginatedUsers}
          getMobileRowId={user => user.id}
          renderMobilePrimary={user => (
            <div className='flex min-is-0 items-center gap-3'>
              <UserAvatar user={user} size={40} />
              <div className='min-is-0'>
                <Typography color='text.primary' className='truncate font-medium'>
                  {user.name || translations.table.notAssigned}
                </Typography>
                <Typography variant='body2' color='text.secondary' className='truncate'>
                  {user.email}
                </Typography>
              </div>
            </div>
          )}
          renderMobileStatus={user => (
            <Chip
              size='small'
              variant='tonal'
              color={STATUS_COLORS[user.status] || 'default'}
              label={translations.status[user.status] || user.status}
            />
          )}
          renderMobileActions={renderActions}
          mobileMetadata={[
            {
              id: 'role',
              label: translations.table.role,
              render: user =>
                user.roles.length ? user.roles.map(role => role.displayName).join(', ') : translations.table.notAssigned
            },
            {
              id: 'invited-date',
              label: translations.table.invitedDate,
              render: user => formatDate(user.createdAt, locale)
            },
            {
              id: 'invited-by',
              label: translations.table.invitedBy,
              render: invitedByLabel
            }
          ]}
          emptyState={{
            icon: 'tabler-users-plus',
            title: translations.noUsers,
            description: translations.usersDescription,
            actionLabel: translations.inviteUser,
            onAction: onInvite
          }}
        >
          <div className='overflow-x-auto'>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th>{translations.table.user}</th>
                  <th>{translations.table.role}</th>
                  <th>{translations.table.status}</th>
                  <th>{translations.table.invitedDate}</th>
                  <th>{translations.table.invitedBy}</th>
                  <th className='text-end'>{translations.table.actions}</th>
                </tr>
              </thead>
              <tbody>
                {paginatedUsers.length === 0 ? (
                  <TableEmptyStateRow
                    colSpan={6}
                    icon='tabler-users-plus'
                    title={translations.noUsers}
                    description={translations.usersDescription}
                    actionLabel={translations.inviteUser}
                    onAction={onInvite}
                  />
                ) : (
                  paginatedUsers.map(user => (
                    <tr key={user.id}>
                      <td>
                        <div className='flex min-is-[250px] items-center gap-3'>
                          <UserAvatar user={user} size={40} />
                          <div className='flex flex-col'>
                            <Typography color='text.primary' className='font-medium'>
                              {user.name || translations.table.notAssigned}
                            </Typography>
                            <Typography variant='body2' color='text.secondary'>
                              {user.email}
                            </Typography>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className='flex max-is-[220px] flex-wrap gap-1'>
                          {user.roles.length > 0 ? (
                            user.roles.map(role => (
                              <Chip
                                key={role.id}
                                size='small'
                                variant='tonal'
                                color={['system_owner', 'super_admin'].includes(role.name) ? 'primary' : 'info'}
                                label={role.displayName}
                              />
                            ))
                          ) : (
                            <Typography variant='body2'>{translations.table.notAssigned}</Typography>
                          )}
                        </div>
                      </td>
                      <td>
                        <Chip
                          size='small'
                          variant='tonal'
                          color={STATUS_COLORS[user.status] || 'default'}
                          label={translations.status[user.status] || user.status}
                        />
                      </td>
                      <td>{formatDate(user.createdAt, locale)}</td>
                      <td>{invitedByLabel(user)}</td>
                      <td className='text-end'>{renderActions(user)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </ResponsiveDataTable>
        <DashboardTablePagination
          count={filteredUsers.length}
          page={page}
          rowsPerPage={rowsPerPage}
          rowsPerPageOptions={[10, 25, 50]}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
          rowsPerPageLabel={translations.rowsPerPage}
          ofLabel={translations.of}
        />
      </Card>

      <Dialog
        open={Boolean(roleUser)}
        onClose={closeRoleDialog}
        fullWidth
        maxWidth='xs'
        PaperProps={{ className: 'role-assignment-dialog' }}
      >
        <DialogTitle className='flex items-start justify-between gap-3 pb-2'>
          <div className='flex items-start gap-3'>
            <span className='flex size-10 shrink-0 items-center justify-center rounded-lg bg-primaryLighter text-primary'>
              <i className='tabler-user-cog text-xl' />
            </span>
            <div>
              <Typography variant='h6'>{translations.editUserRole}</Typography>
              <Typography variant='body2' color='text.secondary' className='mt-1'>
                {roleUser?.name || roleUser?.email}
              </Typography>
            </div>
          </div>
          <IconButton onClick={closeRoleDialog} disabled={isRoleSaving} aria-label={translations.close}>
            <i className='tabler-x' />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers className='flex flex-col gap-4'>
          <div className='rounded-lg border border-warning/20 bg-secondaryLighter p-3'>
            <Typography variant='body2' color='text.secondary'>
              {translations.roleReplacement.description}
            </Typography>
          </div>
          <CustomTextField
            fullWidth
            select
            label={translations.inviteForm.role}
            value={selectedRoleId}
            onChange={event => setSelectedRoleId(event.target.value)}
            disabled={isRoleSaving}
          >
            {assignableRoles.map(role => (
              <MenuItem key={role.id} value={role.id}>
                {role.displayName}
              </MenuItem>
            ))}
          </CustomTextField>
        </DialogContent>
        <DialogActions className='p-5'>
          <Button variant='tonal' color='secondary' onClick={closeRoleDialog} disabled={isRoleSaving}>
            {translations.cancel}
          </Button>
          <Button variant='contained' onClick={saveRole} disabled={isRoleSaving || !selectedRoleId}>
            <LoadingButtonContent loading={isRoleSaving} loadingLabel={translations.saving}>
              {translations.saveRole}
            </LoadingButtonContent>
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(roleReplacementConfirmation)}
        onClose={isConfirmingRoleReplacement ? undefined : () => setRoleReplacementConfirmation(null)}
        fullWidth
        maxWidth='xs'
        PaperProps={{ className: 'role-replacement-dialog' }}
      >
        <DialogTitle className='flex items-start gap-3 pb-2'>
          <span className='flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondaryLighter text-warning'>
            <i className='tabler-arrows-exchange text-xl' />
          </span>
          <div>
            <Typography variant='h6'>{translations.roleReplacement.title}</Typography>
            <Typography variant='body2' color='text.secondary' className='mt-1'>
              {roleReplacementConfirmation?.user?.name || roleReplacementConfirmation?.user?.email}
            </Typography>
          </div>
        </DialogTitle>
        <DialogContent dividers className='flex flex-col gap-4'>
          <Typography color='text.secondary'>{translations.roleReplacement.description}</Typography>
          <div className='rounded-lg border border-divider p-3'>
            <Typography variant='subtitle2'>{translations.roleReplacement.currentRoles}</Typography>
            <Typography variant='body2' color='text.secondary'>
              {roleReplacementConfirmation?.currentRoles?.map(role => role.displayName).join(', ') ||
                translations.table.notAssigned}
            </Typography>
          </div>
          <div className='rounded-lg border border-primary/20 bg-primaryLighter p-3'>
            <Typography variant='subtitle2'>{translations.roleReplacement.nextRole}</Typography>
            <Typography variant='body2' color='text.secondary'>
              {roleReplacementConfirmation?.nextRole?.displayName}
            </Typography>
          </div>
        </DialogContent>
        <DialogActions className='p-5'>
          <Button
            variant='tonal'
            color='secondary'
            onClick={() => setRoleReplacementConfirmation(null)}
            disabled={isConfirmingRoleReplacement}
          >
            {translations.cancel}
          </Button>
          <Button variant='contained' onClick={confirmRoleReplacement} disabled={isConfirmingRoleReplacement}>
            <LoadingButtonContent loading={isConfirmingRoleReplacement} loadingLabel={translations.saving}>
              {translations.roleReplacement.confirm}
            </LoadingButtonContent>
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmationDeleteModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'revoke'
            ? translations.revokeInvitation
            : confirmAction?.type === 'delete'
              ? translations.deleteUser
              : translations.removeAccess
        }
        description={
          confirmAction?.type === 'revoke'
            ? translations.revokeInvitationConfirmation
            : confirmAction?.type === 'delete'
              ? translations.deleteUserConfirmation
              : translations.removeAccessConfirmation
        }
        itemName={confirmAction?.user.email}
        confirmText={
          confirmAction?.type === 'revoke'
            ? translations.revokeInvitation
            : confirmAction?.type === 'delete'
              ? translations.deleteUser
              : translations.removeAccess
        }
        cancelText={translations.cancel}
        loading={isConfirming}
        onClose={() => setConfirmAction(null)}
        onConfirm={confirmUserAction}
      />
    </>
  )
}

export default UsersTable
