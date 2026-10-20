'use client'

import { useCallback, useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { deleteAuditLogs, getAuditLogsPage } from '@/actions/notifications'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatAfghanDateTime } from '@/utils/afghanDate'

import tableStyles from '@core/styles/table.module.css'

const CATEGORY_COLORS = { CONTRACT: 'primary', HRM: 'success', FINANCE: 'warning', CRM: 'info', SYSTEM: 'secondary' }

const AuditLogsView = ({ initialResult, initialError, locale, dictionary, attendanceDictionary }) => {
  const [logs, setLogs] = useState(initialResult.logs)
  const [totalCount, setTotalCount] = useState(initialResult.totalCount)
  const [canDelete, setCanDelete] = useState(initialResult.canDelete)
  const [page, setPage] = useState(Math.max(0, initialResult.page - 1))
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [attendanceDetail, setAttendanceDetail] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [selectedIds, setSelectedIds] = useState(new Set())

  const loadLogs = useCallback(async () => {
    setLoading(true)

    try {
      const result = await getAuditLogsPage({ page: page + 1, limit: rowsPerPage, search })

      if (!result.success) {
        toast.error(result.error || dictionary.loadFailed)

        return
      }

      setLogs(result.data.logs)
      setTotalCount(result.data.totalCount)
      setCanDelete(result.data.canDelete)
      setSelectedIds(new Set())
    } catch {
      toast.error(dictionary.loadFailed)
    } finally {
      setLoading(false)
    }
  }, [dictionary.loadFailed, page, rowsPerPage, search])

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => window.clearTimeout(timeout)
  }, [searchInput])

  useEffect(() => {
    void loadLogs()
  }, [loadLogs])

  const removeLogs = async () => {
    if (!deleteTarget) return
    setDeleting(true)

    try {
      const ids = deleteTarget.ids || [deleteTarget.id]
      const result = await deleteAuditLogs(ids)

      if (!result.success) {
        toast.error(result.error || dictionary.deleteFailed)

        return
      }

      setDeleteTarget(null)
      setSelectedIds(new Set())
      toast.success(dictionary.deleteSuccess)

      if (logs.length <= ids.length && page > 0) setPage(current => current - 1)
      else await loadLogs()
    } catch {
      toast.error(dictionary.deleteFailed)
    } finally {
      setDeleting(false)
    }
  }

  const formatDate = timestamp => formatAfghanDateTime(timestamp, locale, { dateStyle: 'medium' })

  const actionLabel = item => ({
    ATTENDANCE_CREATED: attendanceDictionary.audit.created,
    ATTENDANCE_UPDATED: attendanceDictionary.audit.updated,
    ATTENDANCE_VOIDED: attendanceDictionary.audit.voided
  })[item.action] || item.action.replaceAll('_', ' ').toLowerCase()

  const attendanceDetailButton = item => item.action.startsWith('ATTENDANCE_') && Object.hasOwn(item.details, 'previousValues') ? (
    <Button size='small' onClick={() => setAttendanceDetail(item)}>{attendanceDictionary.audit.view}</Button>
  ) : null

  const attendanceSnapshot = (snapshot, title) => (
    <div className='rounded-xl border border-divider p-4'>
      <Typography className='font-semibold'>{title}</Typography>
      {!snapshot ? <Typography color='text.secondary'>{attendanceDictionary.status.UNMARKED}</Typography> : (
        <div className='mt-2 space-y-1'>
          {[
            [attendanceDictionary.fields.status, attendanceDictionary.status[snapshot.status] || snapshot.status],
            [attendanceDictionary.fields.checkIn, snapshot.check_in_time?.slice(11, 16)],
            [attendanceDictionary.fields.checkOut, snapshot.check_out_time?.slice(11, 16)],
            [attendanceDictionary.fields.hours, snapshot.hours_worked],
            [attendanceDictionary.fields.notes, snapshot.notes],
            [attendanceDictionary.audit.projectId, snapshot.project_id],
            [attendanceDictionary.audit.taskId, snapshot.task_id]
          ].map(([label, value]) => <Typography key={label} variant='body2'>{label}: {value || '—'}</Typography>)}
        </div>
      )}
    </div>
  )

  const categoryBadge = item => (
    <Chip size='small' variant='tonal' color={CATEGORY_COLORS[item.category] || 'secondary'} label={item.category} />
  )

  const deleteButton = item =>
    canDelete ? (
      <Tooltip title={dictionary.deleteAction}>
        <IconButton
          size='small'
          color='error'
          aria-label={dictionary.deleteAction}
          onClick={() => setDeleteTarget(item)}
        >
          <i className='tabler-trash' />
        </IconButton>
      </Tooltip>
    ) : null

  const mobileActions = item =>
    canDelete ? (
      <div className='flex items-center gap-1'>
        <Checkbox
          size='small'
          checked={selectedIds.has(item.id)}
          onChange={() => toggleOne(item.id)}
          inputProps={{ 'aria-label': `${dictionary.action}: ${item.action}` }}
        />
        {deleteButton(item)}
      </div>
    ) : null

  const allPageSelected = logs.length > 0 && logs.every(item => selectedIds.has(item.id))
  const somePageSelected = logs.some(item => selectedIds.has(item.id)) && !allPageSelected

  const toggleAll = () => {
    setSelectedIds(current => {
      const next = new Set(current)

      if (allPageSelected) logs.forEach(item => next.delete(item.id))
      else logs.forEach(item => next.add(item.id))

      return next
    })
  }

  const toggleOne = id => {
    setSelectedIds(current => {
      const next = new Set(current)

      if (next.has(id)) next.delete(id)
      else next.add(id)

      return next
    })
  }

  return (
    <div className='flex flex-col gap-4'>
      {initialError && <Alert severity='error'>{initialError}</Alert>}
      <Card className='border border-divider/70 shadow-sm'>
        <CardContent className='flex flex-wrap items-center justify-between gap-3'>
          <CustomTextField
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            placeholder={dictionary.search}
            className='is-full sm:is-[360px]'
            slotProps={{ input: { startAdornment: <i className='tabler-search text-textSecondary' /> } }}
          />
          {canDelete && (
            <div className='flex w-full items-center justify-between gap-3 lg:hidden'>
              <Button
                variant='tonal'
                color='secondary'
                startIcon={<i className={allPageSelected ? 'tabler-square-check' : 'tabler-square'} />}
                onClick={toggleAll}
              >
                {dictionary.selectAll}
              </Button>
              {selectedIds.size > 0 && (
                <Button
                  color='error'
                  variant='tonal'
                  startIcon={<i className='tabler-trash' />}
                  onClick={() => setDeleteTarget({ ids: [...selectedIds], action: `${selectedIds.size} audit logs` })}
                >
                  {dictionary.deleteSelected || `Delete selected (${selectedIds.size})`}
                </Button>
              )}
            </div>
          )}
          {canDelete && selectedIds.size > 0 && (
            <Button
              className='hidden lg:inline-flex'
              color='error'
              variant='tonal'
              startIcon={<i className='tabler-trash' />}
              onClick={() => setDeleteTarget({ ids: [...selectedIds], action: `${selectedIds.size} audit logs` })}
            >
              {dictionary.deleteSelected || `Delete selected (${selectedIds.size})`}
            </Button>
          )}
        </CardContent>
        <ResponsiveDataTable
          mobileRows={logs}
          loading={loading}
          getMobileRowId={item => item.id}
          renderMobilePrimary={item => (
            <div className='min-is-0'>
              <Typography className='truncate font-medium'>{actionLabel(item)}</Typography>
              {attendanceDetailButton(item)}
              <Typography variant='body2' color='text.secondary' className='truncate'>
                {item.actor || dictionary.systemActor}
              </Typography>
            </div>
          )}
          renderMobileStatus={categoryBadge}
          renderMobileActions={mobileActions}
          mobileMetadata={[
            { id: 'module', label: dictionary.module, render: item => item.module },
            { id: 'time', label: dictionary.time, render: item => formatDate(item.timestamp) }
          ]}
          emptyState={{ icon: 'tabler-history-off', title: dictionary.emptyTitle, description: dictionary.noActivity }}
        >
          <div className='no-scrollbar overflow-x-auto'>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  {canDelete && (
                    <th className='w-12'>
                      <Checkbox
                        size='small'
                        checked={allPageSelected}
                        indeterminate={somePageSelected}
                        onChange={toggleAll}
                        inputProps={{ 'aria-label': dictionary.selectAll || 'Select all audit logs on this page' }}
                      />
                    </th>
                  )}
                  <th>{dictionary.action}</th>
                  <th>{dictionary.actor}</th>
                  <th>{dictionary.module}</th>
                  <th>{dictionary.category}</th>
                  <th>{dictionary.time}</th>
                  {canDelete && <th className='text-end'>{dictionary.actions}</th>}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableSkeletonRows columns={canDelete ? 7 : 5} rows={rowsPerPage} />
                ) : logs.length === 0 ? (
                  <TableEmptyStateRow
                    colSpan={canDelete ? 7 : 5}
                    icon='tabler-history-off'
                    title={dictionary.emptyTitle}
                    description={dictionary.noActivity}
                  />
                ) : (
                  logs.map(item => (
                    <tr key={item.id}>
                      {canDelete && (
                        <td>
                          <Checkbox
                            size='small'
                            checked={selectedIds.has(item.id)}
                            onChange={() => toggleOne(item.id)}
                            inputProps={{ 'aria-label': `${dictionary.action}: ${item.action}` }}
                          />
                        </td>
                      )}
                      <td>
                        <Typography className='font-medium capitalize!'>
                          {actionLabel(item)}
                        </Typography>
                        {attendanceDetailButton(item)}
                      </td>
                      <td>{item.actor || dictionary.systemActor}</td>
                      <td>{item.module}</td>
                      <td>{categoryBadge(item)}</td>
                      <td className='whitespace-nowrap'>{formatDate(item.timestamp)}</td>
                      {canDelete && <td className='text-end'>{deleteButton(item)}</td>}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </ResponsiveDataTable>
        <DashboardTablePagination
          count={totalCount}
          page={page}
          rowsPerPage={rowsPerPage}
          rowsPerPageOptions={[10, 25, 50]}
          rowsPerPageLabel={dictionary.rowsPerPage}
          ofLabel={dictionary.of}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
        />
      </Card>
      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={dictionary.deleteTitle}
        description={dictionary.deleteDescription}
        itemName={deleteTarget?.action?.replaceAll('_', ' ')}
        confirmText={dictionary.deleteAction}
        cancelText={dictionary.cancel}
        loading={deleting}
        onConfirm={removeLogs}
        onClose={() => setDeleteTarget(null)}
      />
      <Dialog open={Boolean(attendanceDetail)} onClose={() => setAttendanceDetail(null)} fullWidth maxWidth='sm'>
        <DialogTitle>{attendanceDictionary.audit.title}</DialogTitle>
        <DialogContent className='flex flex-col gap-4'>
          <Typography variant='body2'>{dictionary.actor}: {attendanceDetail?.actor || dictionary.systemActor} ({attendanceDetail?.actorId || '—'})</Typography>
          <Typography variant='body2'>{attendanceDictionary.audit.staffId}: {attendanceDetail?.details?.staffId || '—'}</Typography>
          <Typography variant='body2'>{attendanceDictionary.fields.date}: {attendanceDetail?.details?.date || '—'}</Typography>
          {attendanceDetail?.details?.reason && <Typography variant='body2'>{attendanceDictionary.void.reason}: {attendanceDetail.details.reason}</Typography>}
          {attendanceSnapshot(attendanceDetail?.details?.previousValues, attendanceDictionary.audit.previous)}
          {attendanceSnapshot(attendanceDetail?.details?.newValues, attendanceDictionary.audit.new)}
        </DialogContent>
        <DialogActions><Button onClick={() => setAttendanceDetail(null)}>{dictionary.cancel}</Button></DialogActions>
      </Dialog>
    </div>
  )
}

export default AuditLogsView
