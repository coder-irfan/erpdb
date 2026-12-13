'use client'

import { useCallback, useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import UserAvatar from '@/components/common/UserAvatar'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatStatusLabel } from '@/utils/formatStatusLabel'
import { formatAttendanceLateness } from '@/utils/attendanceLateness'
import { EMPTY_TABLE_CELL, formatTableCellValue } from '@/libs/tableCell'

import AttendanceDrawer from './AttendanceDrawer'
import AttendanceVoidDialog from './AttendanceVoidDialog'
import AttendanceStatsCards from './AttendanceStatsCards'
import TimesheetDetailDialog from './TimesheetDetailDialog'
import TimesheetPrintModal from './TimesheetPrintModal'

import tableStyles from '@core/styles/table.module.css'

const EMPTY_DATA = {
  records: [],
  unmarkedStaff: [],
  attendanceStaff: [],
  totalCount: 0,
  page: 1,
  totalPages: 1,
  guard: { blocked: false, isFuture: false, payrollLocked: false },
  summary: { total_present: 0, total_absent: 0, total_leave: 0, unmarked_count: 0 }
}

const STATUS_COLORS = { PRESENT: 'success', ABSENT: 'error', LEAVE: 'info' }
const getStatusBadgeColor = status => (status === 'LEAVE_PAID' ? 'primary' : 'secondary')
const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

const shiftDate = (date, offset) => {
  const value = new Date(`${date}T12:00:00.000Z`)

  value.setUTCDate(value.getUTCDate() + offset)

  return value.toISOString().slice(0, 10)
}

const formatDate = (value, locale) =>
  new Intl.DateTimeFormat(localeMap[locale] || 'en-US', { dateStyle: 'full', timeZone: 'UTC' }).format(
    new Date(`${value}T00:00:00.000Z`)
  )

const escapeCsv = value => `"${String(value ?? '').replaceAll('"', '""')}"`

const TimesheetsView = ({
  initialDate,
  canBulkUpdate,
  canDelete,
  canExportCsv,
  canPrint,
  canOverridePayrollLock,
  defaultWorkHours,
  printSetup,
  locale,
  dictionary
}) => {
  const [selectedDate, setSelectedDate] = useState(initialDate)
  const [data, setData] = useState(EMPTY_DATA)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editingStaffId, setEditingStaffId] = useState(null)
  const [viewingRecord, setViewingRecord] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [printData, setPrintData] = useState(null)
  const [printLoadingId, setPrintLoadingId] = useState(null)
  const [printSummaryLoading, setPrintSummaryLoading] = useState(false)
  const [payrollOverrideEnabled, setPayrollOverrideEnabled] = useState(false)
  const [holidayOverrideEnabled, setHolidayOverrideEnabled] = useState(false)

  const changeDate = nextDate => {
    if (!nextDate || nextDate > initialDate) return

    setSelectedDate(nextDate)
    setPage(0)
    setDrawerOpen(false)
    setEditingStaffId(null)
    setPayrollOverrideEnabled(false)
    setHolidayOverrideEnabled(false)
  }

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const params = new URLSearchParams({
        date: selectedDate,
        locale,
        page: String(page + 1),
        limit: String(rowsPerPage)
      })

      if (search) params.set('search', search)
      if (statusFilter) params.set('status', statusFilter)

      const response = await fetch(`/api/hrm/timesheets?${params.toString()}`, { cache: 'no-store' })
      const result = await response.json()

      if (!response.ok || !result.success) {
        setError(result.error || dictionary.messages.loadFailed)

        return
      }

      setData(result.data)
    } catch {
      setError(dictionary.messages.loadFailed)
    } finally {
      setLoading(false)
    }
  }, [dictionary.messages.loadFailed, locale, page, rowsPerPage, search, selectedDate, statusFilter])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const openCreate = () => {
    setPage(0)
    setEditingStaffId(null)
    setDrawerOpen(true)
  }

  const openEdit = record => {
    setEditingStaffId(record.staff_id)
    setDrawerOpen(true)
  }

  const payrollOverrideActive = Boolean(canOverridePayrollLock && data.guard?.payrollLocked && payrollOverrideEnabled)
  const isHoliday = data.guard?.nonWorkingReason === 'PUBLIC_HOLIDAY'
  const holidayOverrideActive = Boolean(canOverridePayrollLock && isHoliday && holidayOverrideEnabled)
  const holidayName = data.guard?.holidayName || dictionary.holiday.fallbackName

  const effectiveGuard = {
    ...data.guard,
    payrollOverride: payrollOverrideActive,
    holidayOverride: holidayOverrideActive,
    blocked: Boolean(
      data.guard?.isFuture ||
        (data.guard?.payrollLocked && !payrollOverrideActive) ||
        data.guard?.nonWorkingReason === 'FRIDAY' ||
        (isHoliday && !holidayOverrideActive)
    )
  }

  const attendanceBlocked = loading || effectiveGuard.blocked
  const fridayAttendanceLocked = data.guard?.nonWorkingReason === 'FRIDAY'

  const emptyStateTitle = fridayAttendanceLocked
    ? dictionary.table.fridayLockedTitle
    : isHoliday
      ? dictionary.holiday.closedTitle.replace('{name}', holidayName)
      : dictionary.table.emptyTitle

  const emptyStateDescription = fridayAttendanceLocked
    ? dictionary.table.fridayLockedDescription
    : isHoliday
      ? dictionary.holiday.closedDescription
      : dictionary.table.emptyDescription

  const renderCheckIn = record => {
    const value = formatTableCellValue(record.check_in_time)

    if (!record.check_in_time) return value

    return (
      <Tooltip
        title={`${dictionary.fields.late}: ${formatAttendanceLateness(record.check_in_time, defaultWorkHours.start, dictionary.lateness)}`}
        arrow
      >
        <span className='cursor-help'>{value}</span>
      </Tooltip>
    )
  }

  const attendanceBlockedMessage = data.guard?.isFuture
    ? dictionary.messages.futureDateBlocked
    : data.guard?.payrollLocked && !canOverridePayrollLock
      ? dictionary.messages.payrollLocked
      : ''

  const exportCsv = () => {
    const rows = [
      dictionary.export.columns,
      ...data.records.map(record => [
        record.staff.full_name,
        record.staff.position,
        dictionary.status[record.status],
        record.check_in_time || '',
        record.check_out_time || '',
        record.hours_worked || '',
        record.notes || ''
      ])
    ]

    const csv = rows.map(row => row.map(escapeCsv).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')

    link.href = url
    link.download = `attendance-${selectedDate}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const printStaffTimecard = async record => {
    const [year, month] = selectedDate.split('-')

    setPrintLoadingId(record.id)

    try {
      const params = new URLSearchParams({
        date: selectedDate,
        month: String(Number(month)),
        year,
        staff_id: record.staff_id,
        locale,
        page: '1',
        limit: '100'
      })

      const response = await fetch(`/api/hrm/timesheets?${params.toString()}`, { cache: 'no-store' })
      const result = await response.json()

      if (!response.ok || !result.success) {
        toast.error(result.error || dictionary.messages.loadFailed)

        return
      }

      setPrintData({ staff: record.staff, records: result.data.records, period: `${year}-${month}` })
    } catch {
      toast.error(dictionary.messages.loadFailed)
    } finally {
      setPrintLoadingId(null)
    }
  }

  const printSelectedDateSummary = async () => {
    setPrintSummaryLoading(true)

    try {
      const createParams = pageNumber => {
        const params = new URLSearchParams({
          date: selectedDate,
          locale,
          page: String(pageNumber),
          limit: '100'
        })

        if (search) params.set('search', search)
        if (statusFilter) params.set('status', statusFilter)

        return params
      }

      const response = await fetch(`/api/hrm/timesheets?${createParams(1).toString()}`, { cache: 'no-store' })
      const result = await response.json()

      if (!response.ok || !result.success) {
        toast.error(result.error || dictionary.messages.loadFailed)

        return
      }

      const remainingPages = Array.from(
        { length: Math.max(0, Number(result.data.totalPages || 1) - 1) },
        (_, index) => index + 2
      )

      const remainingResults = await Promise.all(
        remainingPages.map(async pageNumber => {
          const pageResponse = await fetch(`/api/hrm/timesheets?${createParams(pageNumber).toString()}`, {
            cache: 'no-store'
          })

          const pageResult = await pageResponse.json()

          if (!pageResponse.ok || !pageResult.success) throw new Error('TIMESHEET_PAGE_LOAD_FAILED')

          return pageResult.data.records
        })
      )

      setPrintData({ records: [result.data.records, ...remainingResults].flat(), reportDate: selectedDate })
    } catch {
      toast.error(dictionary.messages.loadFailed)
    } finally {
      setPrintSummaryLoading(false)
    }
  }

  const renderRecordActions = record => (
    <EntityActionsMenu
      actions={[
        {
          label: dictionary.actions.view || 'View details',
          icon: 'tabler-eye',
          onClick: () => setViewingRecord(record)
        },
        canPrint && {
          label: dictionary.actions.print,
          icon: 'tabler-printer',
          disabled: printLoadingId === record.id,
          onClick: () => printStaffTimecard(record)
        },
        canBulkUpdate && {
          label: dictionary.actions.edit,
          icon: 'tabler-edit',
          disabled: attendanceBlocked,
          onClick: () => openEdit(record)
        },
        canDelete &&
          !record.leave_id &&
          !record.leave_request_id && {
            label: dictionary.void.action,
            icon: 'tabler-ban',
            color: 'error',
            disabled: attendanceBlocked,
            onClick: () => setDeleteTarget(record)
          }
      ]}
      moreActionsLabel={dictionary.table.actions}
    />
  )

  return (
    <div className='attendance-print-report flex flex-col md:gap-4 gap-2'>
      <AttendanceStatsCards summary={data.summary} dictionary={dictionary} />

      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <CardContent className='no-print flex flex-wrap items-center justify-between gap-4'>
          <CustomTextField
            className='is-full sm:max-is-[300px]'
            label={dictionary.filters.search}
            placeholder={dictionary.filters.searchPlaceholder}
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            slotProps={{ input: { startAdornment: <i className='tabler-search text-textSecondary' /> } }}
          />
          <div className='grid is-full grid-cols-2 gap-2 sm:flex sm:is-auto sm:flex-wrap sm:justify-end'>
            <TableFiltersPopover
              activeCount={
                Number(Boolean(searchInput.trim())) +
                Number(Boolean(statusFilter)) +
                Number(selectedDate !== initialDate)
              }
              locale={locale}
              onReset={() => {
                setSearchInput('')
                setSearch('')
                setStatusFilter('')
                changeDate(initialDate)
              }}
            >
              <div className='flex min-is-0 items-end gap-1.5'>
                <Tooltip title={dictionary.date.previous}>
                  <IconButton
                    className='shrink-0'
                    aria-label={dictionary.date.previous}
                    onClick={() => changeDate(shiftDate(selectedDate, -1))}
                  >
                    <i className='tabler-chevron-left' />
                  </IconButton>
                </Tooltip>
                <div className='min-is-0 flex-1'>
                  <CustomDatePicker
                    locale={locale}
                    label={dictionary.date.date}
                    value={selectedDate}
                    className='is-full'
                    inputProps={{ max: initialDate }}
                    slotProps={{ htmlInput: { max: initialDate }, inputLabel: { shrink: true } }}
                    onChange={changeDate}
                  />
                </div>
                <Tooltip title={dictionary.date.next}>
                  <IconButton
                    className='shrink-0'
                    aria-label={dictionary.date.next}
                    disabled={selectedDate >= initialDate}
                    onClick={() => changeDate(shiftDate(selectedDate, 1))}
                  >
                    <i className='tabler-chevron-right' />
                  </IconButton>
                </Tooltip>
              </div>
              <Button variant='tonal' onClick={() => changeDate(initialDate)}>
                {dictionary.date.today}
              </Button>
              <CustomTextField
                select
                className='is-full'
                label={dictionary.filters.status}
                value={statusFilter}
                slotProps={{
                  select: {
                    displayEmpty: true,
                    renderValue: selected => (selected ? dictionary.status[selected] : dictionary.filters.allStatuses)
                  }
                }}
                onChange={event => {
                  setStatusFilter(event.target.value)
                  setPage(0)
                }}
              >
                <MenuItem value=''>{dictionary.filters.allStatuses}</MenuItem>
                {Object.keys(STATUS_COLORS).map(status => (
                  <MenuItem key={status} value={status}>
                    {dictionary.status[status]}
                  </MenuItem>
                ))}
              </CustomTextField>
            </TableFiltersPopover>
            {canExportCsv && (
              <Tooltip title={dictionary.actions.export} arrow>
                <Button variant='tonal' startIcon={<i className='tabler-file-download' />} onClick={exportCsv}>
                  <span>{dictionary.actions.export}</span>
                </Button>
              </Tooltip>
            )}
            {canPrint && (
              <Tooltip title={dictionary.actions.print} arrow>
                <Button
                  variant='tonal'
                  startIcon={<i className='tabler-printer' />}
                  disabled={printSummaryLoading}
                  onClick={printSelectedDateSummary}
                >
                  <span>{dictionary.actions.print}</span>
                </Button>
              </Tooltip>
            )}
            {canBulkUpdate && (
              <Tooltip title={dictionary.actions.mark} arrow>
                <Button
                  data-tour='primary-action-btn'
                  variant='contained'
                  startIcon={<i className='tabler-users' />}
                  onClick={openCreate}
                  disabled={attendanceBlocked || data.attendanceStaff.length === 0}
                >
                  <span>{dictionary.actions.mark}</span>
                </Button>
              </Tooltip>
            )}
          </div>
        </CardContent>
        {error && <Alert severity='error'>{error}</Alert>}
        {attendanceBlockedMessage && <Alert severity='warning'>{attendanceBlockedMessage}</Alert>}
        {isHoliday && (
          <Alert
            severity={holidayOverrideActive ? 'warning' : 'info'}
            icon={<i className={holidayOverrideActive ? 'tabler-calendar-exclamation' : 'tabler-calendar-off'} />}
            action={
              canOverridePayrollLock ? (
                <Button
                  color='inherit'
                  size='small'
                  variant='outlined'
                  onClick={() => setHolidayOverrideEnabled(current => !current)}
                >
                  {holidayOverrideActive ? dictionary.holiday.disableOverride : dictionary.holiday.enableOverride}
                </Button>
              ) : undefined
            }
          >
            <strong>{dictionary.holiday.closedTitle.replace('{name}', holidayName)}</strong>{' '}
            {holidayOverrideActive ? dictionary.holiday.overrideActive : dictionary.holiday.closedDescription}
          </Alert>
        )}
        {data.guard?.payrollLocked && canOverridePayrollLock && (
          <Alert
            severity={payrollOverrideActive ? 'success' : 'info'}
            icon={<i className={payrollOverrideActive ? 'tabler-lock-open' : 'tabler-lock'} />}
            action={
              <Button
                color='inherit'
                size='small'
                variant='outlined'
                onClick={() => setPayrollOverrideEnabled(current => !current)}
              >
                {payrollOverrideActive
                  ? dictionary.actions.lockAttendance || 'Disable Force Edit'
                  : dictionary.actions.unlockAttendance || 'Unlock Attendance for Edit'}
              </Button>
            }
          >
            {payrollOverrideActive
              ? dictionary.messages.payrollOverrideActive ||
                'Administrative override is active for this payroll period.'
              : dictionary.messages.payrollLockedAdmin ||
                'Payroll for this month has been finalized. Unlock attendance only for an authorized correction.'}
          </Alert>
        )}
        <ResponsiveDataTable
          mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
          mobileRows={data.records}
          loading={loading}
          getMobileRowId={record => record.id}
          renderMobilePrimary={record => (
            <div className='flex min-is-0 items-center gap-3'>
              <UserAvatar user={record.staff} size={40} />
              <div className='min-is-0'>
                <Typography color='text.primary' className='truncate font-medium'>
                  {record.staff.full_name}
                </Typography>
                <Typography variant='body2' color='text.secondary' className='truncate'>
                  {record.staff.position || EMPTY_TABLE_CELL}
                </Typography>
              </div>
            </div>
          )}
          renderMobileStatus={record => (
            <Chip
              size='small'
              variant='tonal'
              color={getStatusBadgeColor(record.status)}
              label={formatStatusLabel(record.status, dictionary.status[record.status])}
            />
          )}
          renderMobileActions={renderRecordActions}
          mobileMetadata={[
            {
              id: 'check-in',
              label: dictionary.fields.checkIn,
              render: renderCheckIn
            },
            {
              id: 'check-out',
              label: dictionary.fields.checkOut,
              render: record => formatTableCellValue(record.check_out_time)
            },
            {
              id: 'hours',
              label: dictionary.fields.hours,
              render: record =>
                record.hours_worked
                  ? `${Number(record.hours_worked).toFixed(2)} ${dictionary.hoursShort}`
                  : EMPTY_TABLE_CELL
            }
          ]}
          emptyState={{
            icon: fridayAttendanceLocked ? 'tabler-calendar-off' : 'tabler-calendar-time',
            title: emptyStateTitle,
            description: emptyStateDescription,
            actionLabel:
              canBulkUpdate && !attendanceBlocked && data.attendanceStaff.length > 0
                ? dictionary.actions.mark
                : undefined,
            onAction: canBulkUpdate && !attendanceBlocked && data.attendanceStaff.length > 0 ? openCreate : undefined
          }}
          onPrimaryClick={record => setViewingRecord(record)}
        >
          <div className='no-scrollbar overflow-x-auto scroll-smooth'>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th>{dictionary.fields.staff}</th>
                  <th>{dictionary.fields.checkIn}</th>
                  <th>{dictionary.fields.checkOut}</th>
                  <th>{dictionary.fields.hours}</th>
                  <th>{dictionary.fields.status}</th>
                  <th className='no-print text-end'>{dictionary.table.actions}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableSkeletonRows columns={6} />
                ) : data.records.length === 0 ? (
                  <TableEmptyStateRow
                    colSpan={6}
                    icon={fridayAttendanceLocked ? 'tabler-calendar-off' : 'tabler-calendar-time'}
                    title={emptyStateTitle}
                    description={emptyStateDescription}
                    actionLabel={
                      canBulkUpdate && !attendanceBlocked && data.attendanceStaff.length > 0
                        ? dictionary.actions.mark
                        : undefined
                    }
                    onAction={
                      canBulkUpdate && !attendanceBlocked && data.attendanceStaff.length > 0 ? openCreate : undefined
                    }
                  />
                ) : (
                  data.records.map(record => (
                    <tr key={record.id}>
                      <td className='cursor-pointer' onClick={() => setViewingRecord(record)}>
                        <div className='flex min-is-[250px] items-center gap-3'>
                          <UserAvatar user={record.staff} size={40} />
                          <div className='flex min-is-0 flex-col'>
                            <Typography color='text.primary' className='font-medium'>
                              {record.staff.full_name}
                            </Typography>
                            <Typography variant='body2' color='text.secondary'>
                              {record.staff.position || EMPTY_TABLE_CELL}
                            </Typography>
                          </div>
                        </div>
                      </td>
                      <td>{renderCheckIn(record)}</td>
                      <td>{formatTableCellValue(record.check_out_time)}</td>
                      <td>
                        {record.hours_worked
                          ? `${Number(record.hours_worked).toFixed(2)} ${dictionary.hoursShort}`
                          : EMPTY_TABLE_CELL}
                      </td>
                      <td>
                        <Chip
                          size='small'
                          variant='tonal'
                          color={getStatusBadgeColor(record.status)}
                          label={formatStatusLabel(record.status, dictionary.status[record.status])}
                        />
                      </td>
                      <td className='no-print text-end'>{renderRecordActions(record)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </ResponsiveDataTable>
        <div className='no-print'>
          <DashboardTablePagination
            count={data.totalCount}
            page={page}
            rowsPerPage={rowsPerPage}
            rowsPerPageOptions={[10, 25, 50]}
            rowsPerPageLabel={dictionary.table.rowsPerPage}
            ofLabel={dictionary.table.of}
            onPageChange={(_, nextPage) => setPage(nextPage)}
            onRowsPerPageChange={event => {
              setRowsPerPage(Number(event.target.value))
              setPage(0)
            }}
          />
        </div>
      </Card>

      <AttendanceDrawer
        open={drawerOpen}
        date={selectedDate}
        attendanceStaff={data.attendanceStaff}
        editingStaffId={editingStaffId}
        defaultWorkHours={defaultWorkHours}
        guard={effectiveGuard}
        loading={loading}
        locale={locale}
        dictionary={dictionary}
        canVoid={canDelete}
        onClose={() => {
          setDrawerOpen(false)
          setEditingStaffId(null)
          loadData()
        }}
        onSaved={loadData}
      />
      <TimesheetDetailDialog
        open={Boolean(viewingRecord)}
        record={viewingRecord}
        dictionary={dictionary}
        workStartTime={defaultWorkHours.start}
        onClose={() => setViewingRecord(null)}
      />
      <AttendanceVoidDialog
        record={deleteTarget}
        locale={locale}
        dictionary={dictionary}
        payrollOverride={payrollOverrideActive}
        onVoided={loadData}
        onClose={() => setDeleteTarget(null)}
      />
      <TimesheetPrintModal
        open={Boolean(printData)}
        {...printData}
        locale={locale}
        dictionary={dictionary}
        setup={printSetup}
        onClose={() => setPrintData(null)}
      />
    </div>
  )
}

export default TimesheetsView
