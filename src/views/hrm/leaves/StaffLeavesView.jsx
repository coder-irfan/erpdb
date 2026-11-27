'use client'

import { useCallback, useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import UserAvatar from '@/components/common/UserAvatar'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableDateRange from '@/components/table/TableDateRange'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatStatusLabel } from '@/utils/formatStatusLabel'

import LeaveStatsCards from './LeaveStatsCards'
import StaffLeaveDrawer from './StaffLeaveDrawer'
import LeaveDetailDialog from './LeaveDetailDialog'

import tableStyles from '@core/styles/table.module.css'

const EMPTY_DATA = {
  leaves: [],
  totalCount: 0,
  page: 1,
  totalPages: 1,
  options: { statuses: [], leaveTypes: [], staff: [], holidays: [] },
  summary: { pending: 0, onLeaveToday: 0, monthlyDays: 0 },
  currentStaffId: null,
  canManage: false,
  canCancelApproved: false,
  isSuperAdmin: false
}

const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

const STATUS_COLORS = {
  APPROVED: 'success',
  REJECTED: 'error',
  PENDING: 'warning',
  EXPIRED: 'secondary',
  CANCELLED: 'error'
}

const formatDate = (value, locale) =>
  new Intl.DateTimeFormat(localeMap[locale] || 'en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(`${value}T00:00:00.000Z`)
  )

const getInitials = staff =>
  `${staff?.first_name?.charAt(0) || ''}${staff?.last_name?.charAt(0) || ''}`.toUpperCase() || '?'

const getKabulToday = () => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kabul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date())

  const datePart = type => parts.find(part => part.type === type)?.value

  return `${datePart('year')}-${datePart('month')}-${datePart('day')}`
}

const getStatusLabel = (status, dictionary) =>
  status.value === 'EXPIRED'
    ? dictionary.leaveExpiry.status
    : status.value === 'CANCELLED'
      ? dictionary.leaveCancellation.status
      : dictionary.status[status.value] || status.label

const StaffLeavesView = ({ locale, dictionary }) => {
  const [data, setData] = useState(EMPTY_DATA)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [staffId, setStaffId] = useState('')
  const [leaveTypeId, setLeaveTypeId] = useState('')
  const [statusId, setStatusId] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editingLeave, setEditingLeave] = useState(null)
  const [viewingLeave, setViewingLeave] = useState(null)
  const [retroactiveTarget, setRetroactiveTarget] = useState(null)
  const [retroactiveReason, setRetroactiveReason] = useState('')
  const [retroactiveError, setRetroactiveError] = useState('')
  const [cancellationTarget, setCancellationTarget] = useState(null)
  const [cancellationReason, setCancellationReason] = useState('')
  const [cancellationError, setCancellationError] = useState('')
  const [correctionTarget, setCorrectionTarget] = useState(null)
  const [correctionReason, setCorrectionReason] = useState('')
  const [correctionError, setCorrectionError] = useState('')

  const loadLeaves = useCallback(async () => {
    setLoading(true)

    try {
      const params = new URLSearchParams({ page: String(page + 1), limit: String(rowsPerPage), locale })

      if (search) params.set('search', search)
      if (staffId) params.set('staff_id', staffId)
      if (leaveTypeId) params.set('leave_type_id', leaveTypeId)
      if (statusId) params.set('status_id', statusId)

      const response = await fetch(`/api/hrm/leaves?${params.toString()}`, { cache: 'no-store' })
      const result = await response.json()

      if (!response.ok || !result.success) {
        toast.error(result.error || dictionary.messages.loadFailed)

        return
      }

      setData(result.data)
    } catch {
      toast.error(dictionary.messages.loadFailed)
    } finally {
      setLoading(false)
    }
  }, [dictionary.messages.loadFailed, leaveTypeId, locale, page, rowsPerPage, search, staffId, statusId])

  useEffect(() => {
    loadLeaves()
  }, [loadLeaves])

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const openCreate = () => {
    setPage(0)
    setEditingLeave(null)
    setDrawerOpen(true)
  }

  const openEdit = leave => {
    setEditingLeave(leave)
    setDrawerOpen(true)
  }

  const updateStatus = async (leave, status) => {
    setBusyId(leave.id)

    try {
      const response = await fetch(`/api/hrm/leaves/${leave.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, locale })
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        toast.error(result.error || dictionary.messages.operationFailed)

        return { success: false, error: result.error || dictionary.messages.operationFailed }
      }

      toast.success(result.message)
      await loadLeaves()

      return result
    } catch {
      toast.error(dictionary.messages.operationFailed)

      return { success: false, error: dictionary.messages.operationFailed }
    } finally {
      setBusyId(null)
    }
  }

  const recordPastLeave = async () => {
    if (!retroactiveTarget) return

    const reason = retroactiveReason.trim()

    if (!reason) {
      setRetroactiveError(dictionary.leaveExpiry.reasonRequired)

      return
    }

    setBusyId(retroactiveTarget.id)
    setRetroactiveError('')

    try {
      const response = await fetch(`/api/hrm/leaves/${retroactiveTarget.id}/retroactive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, locale })
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        setRetroactiveError(result.error || dictionary.messages.operationFailed)

        return
      }

      toast.success(result.message)
      setRetroactiveTarget(null)
      setRetroactiveReason('')
      await loadLeaves()
    } catch {
      setRetroactiveError(dictionary.messages.operationFailed)
    } finally {
      setBusyId(null)
    }
  }

  const cancelLeave = async () => {
    if (!cancellationTarget) return

    const reason = cancellationReason.trim()
    const requiresReason = cancellationTarget.status.value === 'APPROVED'

    if (requiresReason && !reason) {
      setCancellationError(dictionary.leaveCancellation.reasonRequired)

      return
    }

    setBusyId(cancellationTarget.id)
    setCancellationError('')

    try {
      const response = await fetch(`/api/hrm/leaves/${cancellationTarget.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, locale })
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        setCancellationError(result.error || dictionary.messages.operationFailed)

        return
      }

      toast.success(result.message)
      setCancellationTarget(null)
      setCancellationReason('')
      await loadLeaves()
    } catch {
      setCancellationError(dictionary.messages.operationFailed)
    } finally {
      setBusyId(null)
    }
  }

  const correctLeave = async () => {
    if (!correctionTarget) return

    const reason = correctionReason.trim()

    if (!reason) {
      setCorrectionError(dictionary.leaveCorrection.reasonRequired)

      return
    }

    setBusyId(correctionTarget.id)
    setCorrectionError('')

    try {
      const response = await fetch(`/api/hrm/leaves/${correctionTarget.id}/correction`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, locale })
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        setCorrectionError(result.error || dictionary.messages.operationFailed)

        return
      }

      toast.success(result.message)
      setCorrectionTarget(null)
      setCorrectionReason('')
      await loadLeaves()
    } catch {
      setCorrectionError(dictionary.messages.operationFailed)
    } finally {
      setBusyId(null)
    }
  }

  const canCreate = data.canManage || Boolean(data.currentStaffId)

  const renderLeaveActions = leave => {
    const isPending = leave.status.value === 'PENDING'
    const isApproved = leave.status.value === 'APPROVED'
    const isExpired = leave.status.value === 'EXPIRED'
    const hasStarted = leave.start_date < getKabulToday()
    const isFuture = leave.start_date > getKabulToday()
    const canEditOwnPending = leave.staff_id === data.currentStaffId && isPending && !hasStarted
    const canModify = isPending && !hasStarted && (data.canManage || canEditOwnPending)

    const canCancelPending =
      isPending && isFuture && (leave.staff_id === data.currentStaffId || data.canManage || data.canCancelApproved)

    const canCancelApproved = isApproved && isFuture && data.canCancelApproved
    const canCorrectApproved = isApproved && !isFuture && data.isSuperAdmin

    return (
      <EntityActionsMenu
        actions={[
          {
            label: dictionary.actions.view || 'View details',
            icon: 'tabler-eye',
            onClick: () => setViewingLeave(leave)
          },
          data.canManage &&
            isPending && {
              label: dictionary.actions.approve,
              icon: 'tabler-check',
              disabled: busyId === leave.id,
              onClick: () => updateStatus(leave, 'APPROVED')
            },
          data.canManage &&
            isPending && {
              label: dictionary.actions.reject,
              icon: 'tabler-x',
              color: 'error',
              disabled: busyId === leave.id,
              onClick: () => updateStatus(leave, 'REJECTED')
            },
          data.isSuperAdmin &&
            isExpired && {
              label: dictionary.leaveExpiry.recordAction,
              icon: 'tabler-history-toggle',
              disabled: busyId === leave.id,
              onClick: () => {
                setRetroactiveReason('')
                setRetroactiveError('')
                setRetroactiveTarget(leave)
              }
            },
          canCancelPending && {
            label: dictionary.leaveCancellation.cancelAction,
            icon: 'tabler-ban',
            color: 'warning',
            disabled: busyId === leave.id,
            onClick: () => {
              setCancellationReason('')
              setCancellationError('')
              setCancellationTarget(leave)
            }
          },
          canCancelApproved && {
            label: dictionary.leaveCancellation.cancelApprovedAction,
            icon: 'tabler-calendar-x',
            color: 'warning',
            disabled: busyId === leave.id,
            onClick: () => {
              setCancellationReason('')
              setCancellationError('')
              setCancellationTarget(leave)
            }
          },
          canCorrectApproved && {
            label: dictionary.leaveCorrection.action,
            icon: 'tabler-file-pencil',
            color: 'secondary',
            disabled: busyId === leave.id,
            onClick: () => {
              setCorrectionReason('')
              setCorrectionError('')
              setCorrectionTarget(leave)
            }
          },
          canModify && {
            label: dictionary.actions.edit,
            icon: 'tabler-edit',
            disabled: busyId === leave.id,
            onClick: () => openEdit(leave)
          }
        ]}
        moreActionsLabel={dictionary.table.actions}
      />
    )
  }

  return (
    <div className='flex flex-col md:gap-4 gap-2'>
      <LeaveStatsCards summary={data.summary} dictionary={dictionary} />

      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <CardContent className='flex flex-wrap items-center justify-between gap-4'>
          <CustomTextField
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            label={dictionary.filters.search}
            placeholder={dictionary.filters.searchPlaceholder}
            className='is-full sm:is-[380px]'
            slotProps={{ input: { startAdornment: <i className='tabler-search text-textSecondary' /> } }}
          />
          <div className='grid is-full grid-cols-2 gap-2 sm:flex sm:is-auto sm:flex-wrap sm:gap-3 sm:justify-end'>
            <TableFiltersPopover
              activeCount={
                Number(Boolean(searchInput.trim())) +
                Number(Boolean(staffId)) +
                Number(Boolean(leaveTypeId)) +
                Number(Boolean(statusId))
              }
              locale={locale}
              onReset={() => {
                setSearchInput('')
                setSearch('')
                setStaffId('')
                setLeaveTypeId('')
                setStatusId('')
                setPage(0)
              }}
            >
              {data.canManage && (
                <CustomTextField
                  select
                  label={dictionary.filters.staff}
                  value={staffId}
                  onChange={event => {
                    setStaffId(event.target.value)
                    setPage(0)
                  }}
                  className='is-full'
                  slotProps={{
                    select: {
                      displayEmpty: true,
                      renderValue: selected =>
                        data.options.staff.find(staff => staff.id === selected)?.full_name ||
                        dictionary.filters.allStaff
                    }
                  }}
                >
                  <MenuItem value=''>{dictionary.filters.allStaff}</MenuItem>
                  {data.options.staff.map(staff => (
                    <MenuItem key={staff.id} value={staff.id}>
                      {staff.full_name}
                    </MenuItem>
                  ))}
                </CustomTextField>
              )}
              <CustomTextField
                select
                label={dictionary.filters.leaveType}
                value={leaveTypeId}
                onChange={event => {
                  setLeaveTypeId(event.target.value)
                  setPage(0)
                }}
                className='is-full'
                slotProps={{
                  select: {
                    displayEmpty: true,
                    renderValue: selected =>
                      data.options.leaveTypes.find(type => type.id === selected)?.label ||
                      dictionary.filters.allLeaveTypes
                  }
                }}
              >
                <MenuItem value=''>{dictionary.filters.allLeaveTypes}</MenuItem>
                {data.options.leaveTypes.map(type => (
                  <MenuItem key={type.id} value={type.id}>
                    {type.label}
                  </MenuItem>
                ))}
              </CustomTextField>
              <CustomTextField
                select
                label={dictionary.filters.status}
                value={statusId}
                onChange={event => {
                  setStatusId(event.target.value)
                  setPage(0)
                }}
                className='is-full'
                slotProps={{
                  select: {
                    displayEmpty: true,
                    renderValue: selected => {
                      const status = data.options.statuses.find(item => item.id === selected)

                      return status ? getStatusLabel(status, dictionary) : dictionary.filters.allStatuses
                    }
                  }
                }}
              >
                <MenuItem value=''>{dictionary.filters.allStatuses}</MenuItem>
                {data.options.statuses.map(status => (
                  <MenuItem key={status.id} value={status.id}>
                    {formatStatusLabel(status.value, getStatusLabel(status, dictionary))}
                  </MenuItem>
                ))}
              </CustomTextField>
            </TableFiltersPopover>
            {canCreate && (
              <Tooltip title={dictionary.actions.requestLeave} arrow>
                <Button
                  data-tour='primary-action-btn'
                  variant='contained'
                  startIcon={<i className='tabler-plus' />}
                  onClick={openCreate}
                >
                  <span>{dictionary.actions.requestLeave}</span>
                </Button>
              </Tooltip>
            )}
          </div>
        </CardContent>

        <ResponsiveDataTable
          mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
          mobileRows={data.leaves}
          loading={loading}
          getMobileRowId={leave => leave.id}
          renderMobilePrimary={leave => (
            <div className='flex min-is-0 items-center gap-3'>
              <UserAvatar user={leave.staff} size={40} />
              <div className='min-is-0'>
                <Typography color='text.primary' className='truncate font-medium'>
                  {leave.staff.full_name}
                </Typography>
                <Typography variant='body2' color='text.secondary' className='truncate'>
                  {leave.staff.position}
                </Typography>
              </div>
            </div>
          )}
          renderMobileStatus={leave => (
            <Chip
              size='small'
              variant='tonal'
              color={STATUS_COLORS[leave.status.value] || 'default'}
              label={formatStatusLabel(leave.status.value, getStatusLabel(leave.status, dictionary))}
            />
          )}
          renderMobileActions={renderLeaveActions}
          mobileMetadata={[
            { id: 'leave-type', label: dictionary.table.leaveType, render: leave => leave.leave_type.label },
            {
              id: 'duration',
              label: dictionary.table.duration,
              render: leave => (
                <TableDateRange start={formatDate(leave.start_date, locale)} end={formatDate(leave.end_date, locale)} />
              )
            },
            {
              id: 'approved-by',
              label: dictionary.table.approvedBy,
              render: leave => leave.approved_by?.full_name || '-'
            }
          ]}
          emptyState={{
            icon: 'tabler-calendar-off',
            title: dictionary.empty.title,
            description: dictionary.empty.description,
            actionLabel: canCreate ? dictionary.empty.action : undefined,
            onAction: canCreate ? openCreate : undefined
          }}
          onPrimaryClick={leave => setViewingLeave(leave)}
        >
          <div className='no-scrollbar overflow-x-auto scroll-smooth'>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th>{dictionary.table.staff}</th>
                  <th>{dictionary.table.leaveType}</th>
                  <th>{dictionary.table.duration}</th>
                  <th>{dictionary.table.status}</th>
                  <th>{dictionary.table.approvedBy}</th>
                  <th className='text-end'>{dictionary.table.actions}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableSkeletonRows columns={6} rows={5} />
                ) : data.leaves.length === 0 ? (
                  <TableEmptyStateRow
                    colSpan={6}
                    icon='tabler-calendar-off'
                    title={dictionary.empty.title}
                    description={dictionary.empty.description}
                    actionLabel={canCreate ? dictionary.empty.action : null}
                    onAction={canCreate ? openCreate : null}
                  />
                ) : (
                  data.leaves.map(leave => (
                    <tr key={leave.id}>
                      <td className='cursor-pointer' onClick={() => setViewingLeave(leave)}>
                        <div className='flex min-is-[220px] items-center gap-3'>
                          <UserAvatar user={leave.staff} size={40} />
                          <div>
                            <Typography color='text.primary' className='font-medium'>
                              {leave.staff.full_name}
                            </Typography>
                            <Typography variant='body2' color='text.secondary'>
                              {leave.staff.position}
                            </Typography>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Typography color='text.primary'>{leave.leave_type.label}</Typography>
                      </td>
                      <td>
                        <div className='min-is-[190px]'>
                          <Tooltip title={dictionary.table.days.replace('{count}', leave.total_days)}>
                            <TableDateRange
                              start={formatDate(leave.start_date, locale)}
                              end={formatDate(leave.end_date, locale)}
                              className='w-fit cursor-default text-textPrimary'
                            />
                          </Tooltip>
                        </div>
                      </td>
                      <td>
                        <Chip
                          size='small'
                          variant='tonal'
                          color={STATUS_COLORS[leave.status.value] || 'default'}
                          label={formatStatusLabel(leave.status.value, getStatusLabel(leave.status, dictionary))}
                        />
                      </td>
                      <td>{leave.approved_by?.full_name || '-'}</td>
                      <td className='text-end'>{renderLeaveActions(leave)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </ResponsiveDataTable>

        <DashboardTablePagination
          count={data.totalCount}
          page={page}
          rowsPerPage={rowsPerPage}
          rowsPerPageLabel={dictionary.pagination.rowsPerPage}
          ofLabel={dictionary.pagination.of}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
        />
      </Card>

      <StaffLeaveDrawer
        open={drawerOpen}
        leave={editingLeave}
        options={data.options}
        currentStaffId={data.currentStaffId}
        canManage={data.canManage}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setDrawerOpen(false)}
        onSaved={loadLeaves}
      />
      <LeaveDetailDialog
        open={Boolean(viewingLeave)}
        leave={viewingLeave}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setViewingLeave(null)}
      />

      <Dialog
        open={Boolean(retroactiveTarget)}
        onClose={busyId ? undefined : () => setRetroactiveTarget(null)}
        fullWidth
        maxWidth='xs'
        PaperProps={{ className: 'confirmation-dialog' }}
      >
        <DialogContent className='flex flex-col items-center px-5 pb-6 pt-7 text-center sm:px-8 sm:pb-8'>
          <div className='mb-4 flex size-14 items-center justify-center rounded-full bg-secondaryLighter text-warning'>
            <i className='tabler-history-toggle text-3xl' />
          </div>
          <Typography variant='h5' className='font-semibold'>
            {dictionary.leaveExpiry.recordTitle}
          </Typography>
          <Typography color='text.secondary' className='mt-2 max-is-[380px] leading-relaxed'>
            {dictionary.leaveExpiry.recordDescription}
          </Typography>
          <CustomTextField
            fullWidth
            multiline
            minRows={3}
            className='mt-4 text-start'
            label={dictionary.leaveExpiry.reasonLabel}
            placeholder={dictionary.leaveExpiry.reasonPlaceholder}
            value={retroactiveReason}
            error={Boolean(retroactiveError)}
            helperText={retroactiveError}
            onChange={event => {
              setRetroactiveReason(event.target.value)
              if (retroactiveError) setRetroactiveError('')
            }}
          />
          <div className='mt-6 grid w-full grid-cols-2 gap-3'>
            <Button
              variant='tonal'
              color='secondary'
              onClick={() => setRetroactiveTarget(null)}
              disabled={Boolean(busyId)}
            >
              {dictionary.actions.cancel}
            </Button>
            <Button variant='contained' onClick={recordPastLeave} disabled={busyId === retroactiveTarget?.id}>
              {dictionary.leaveExpiry.recordConfirm}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(cancellationTarget)}
        onClose={busyId ? undefined : () => setCancellationTarget(null)}
        fullWidth
        maxWidth='xs'
        PaperProps={{ className: 'confirmation-dialog' }}
      >
        <DialogContent className='flex flex-col items-center px-5 pb-6 pt-7 text-center sm:px-8 sm:pb-8'>
          <div className='mb-4 flex size-14 items-center justify-center rounded-full bg-secondaryLighter text-warning'>
            <i className='tabler-calendar-x text-3xl' />
          </div>
          <Typography variant='h5' className='font-semibold'>
            {cancellationTarget?.status.value === 'APPROVED'
              ? dictionary.leaveCancellation.approvedTitle
              : dictionary.leaveCancellation.pendingTitle}
          </Typography>
          <Typography color='text.secondary' className='mt-2 max-is-[380px] leading-relaxed'>
            {cancellationTarget?.status.value === 'APPROVED'
              ? dictionary.leaveCancellation.approvedDescription
              : dictionary.leaveCancellation.pendingDescription}
          </Typography>
          <CustomTextField
            fullWidth
            multiline
            minRows={3}
            className='mt-4 text-start'
            label={dictionary.leaveCancellation.reasonLabel}
            placeholder={dictionary.leaveCancellation.reasonPlaceholder}
            value={cancellationReason}
            required={cancellationTarget?.status.value === 'APPROVED'}
            error={Boolean(cancellationError)}
            helperText={cancellationError}
            onChange={event => {
              setCancellationReason(event.target.value)
              if (cancellationError) setCancellationError('')
            }}
          />
          <div className='mt-6 grid w-full grid-cols-2 gap-3'>
            <Button
              variant='tonal'
              color='secondary'
              onClick={() => setCancellationTarget(null)}
              disabled={Boolean(busyId)}
            >
              {dictionary.actions.cancel}
            </Button>
            <Button
              variant='contained'
              color='warning'
              onClick={cancelLeave}
              disabled={busyId === cancellationTarget?.id}
            >
              {dictionary.leaveCancellation.confirm}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(correctionTarget)}
        onClose={() => setCorrectionTarget(null)}
        fullWidth
        maxWidth='sm'
        slotProps={{ paper: { className: 'overflow-hidden rounded-2xl' } }}
      >
        <DialogTitle className='px-6 pb-2 pt-6'>
          <div className='flex items-start gap-3'>
            <span className='flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondaryLighter text-secondary'>
              <i className='tabler-file-pencil text-2xl' />
            </span>
            <div>
              <Typography component='h2' variant='h5' color='text.primary'>
                {dictionary.leaveCorrection.title}
              </Typography>
              <Typography variant='body2' color='text.secondary' className='mt-1'>
                {dictionary.leaveCorrection.description}
              </Typography>
            </div>
          </div>
        </DialogTitle>
        <DialogContent className='px-6 pb-6 pt-4'>
          <div className='rounded-xl border border-divider bg-actionHover p-4'>
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              <div>
                <Typography variant='caption' color='text.secondary'>
                  {dictionary.table.staff}
                </Typography>
                <Typography variant='body2' color='text.primary' className='font-medium'>
                  {correctionTarget?.staff?.full_name || '—'}
                </Typography>
              </div>
              <div>
                <Typography variant='caption' color='text.secondary'>
                  {dictionary.table.leaveType}
                </Typography>
                <Typography variant='body2' color='text.primary' className='font-medium'>
                  {correctionTarget?.leave_type?.label || '—'}
                </Typography>
              </div>
              <div>
                <Typography variant='caption' color='text.secondary'>
                  {dictionary.table.dates}
                </Typography>
                <Typography variant='body2' color='text.primary' className='font-medium'>
                  {correctionTarget &&
                    `${formatDate(correctionTarget.start_date, locale)} – ${formatDate(correctionTarget.end_date, locale)}`}
                </Typography>
              </div>
              <div>
                <Typography variant='caption' color='text.secondary'>
                  {dictionary.leaveCorrection.totalDays}
                </Typography>
                <Typography variant='body2' color='text.primary' className='font-medium'>
                  {dictionary.table.days.replace('{count}', correctionTarget?.total_days || 0)}
                </Typography>
              </div>
            </div>
          </div>

          <CustomTextField
            fullWidth
            multiline
            minRows={3}
            required
            className='mt-5'
            label={dictionary.leaveCorrection.reasonLabel}
            placeholder={dictionary.leaveCorrection.reasonPlaceholder}
            helperText={correctionError}
            value={correctionReason}
            error={Boolean(correctionError)}
            onChange={event => {
              setCorrectionReason(event.target.value)
              if (correctionError) setCorrectionError('')
            }}
          />
        </DialogContent>
        <DialogActions className='border-t border-divider px-6 py-4'>
          <Button onClick={() => setCorrectionTarget(null)}>{dictionary.actions.cancel}</Button>
          <Button
            variant='contained'
            color='secondary'
            startIcon={<i className='tabler-file-pencil' />}
            onClick={correctLeave}
            disabled={busyId === correctionTarget?.id}
          >
            {dictionary.leaveCorrection.confirm}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

export default StaffLeavesView
