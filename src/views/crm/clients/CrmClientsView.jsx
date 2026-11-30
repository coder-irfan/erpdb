'use client'

import { useCallback, useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'

import ClientActivityDialog from './ClientActivityDialog'
import ClientFormDrawer from './ClientFormDrawer'
import ClientProfileModal from './ClientProfileModal'
import ClientReportPrintModal from './ClientReportPrintModal'
import ClientStatsCards from './ClientStatsCards'
import ClientTableView from './ClientTableView'

const EMPTY = {
  clients: [],
  totalCount: 0,
  summary: { totalActive: 0, lifetimeRevenue: 0, activeProjects: 0, pendingBalance: 0 },
  options: { staff: [], countries: [], serviceTypes: [] }
}

const clientQueryParams = ({
  page,
  limit,
  dateRange,
  fromDate,
  toDate,
  locale,
  search,
  managerId,
  status,
  report = false
}) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    date_range: dateRange,
    locale
  })

  if (search) params.set('search', search)
  if (managerId) params.set('account_manager_id', managerId)
  if (status) params.set('status', status)

  if (dateRange === 'CUSTOM') {
    if (fromDate) params.set('start_date', fromDate)
    if (toDate) params.set('end_date', toDate)
  }

  if (report) params.set('report', 'true')
  else params.set('include_summary', 'true')

  return params
}

const CrmClientsView = ({
  locale,
  dictionary,
  currencyCode,
  setup,
  canCreate,
  canUpdate,
  canLogActivity,
  canDelete,
  detailPermissions
}) => {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [managerId, setManagerId] = useState('')
  const [status, setStatus] = useState('')
  const [dateRange, setDateRange] = useState('ALL')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [data, setData] = useState(EMPTY)
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editingClient, setEditingClient] = useState(null)
  const [detailId, setDetailId] = useState(null)
  const [detailVersion, setDetailVersion] = useState(0)
  const [activityClient, setActivityClient] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [statusUpdating, setStatusUpdating] = useState(null)
  const [statusTarget, setStatusTarget] = useState(null)
  const [statusReason, setStatusReason] = useState('')
  const [printOpen, setPrintOpen] = useState(false)
  const [printLoading, setPrintLoading] = useState(false)
  const [printData, setPrintData] = useState(EMPTY)
  const [printSetup, setPrintSetup] = useState(setup || {})
  const [printGeneratedAt, setPrintGeneratedAt] = useState(null)

  useEffect(() => {
    setPrintSetup(setup || {})
  }, [setup])

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const loadData = useCallback(async () => {
    setLoading(true)

    try {
      const params = clientQueryParams({
        page: page + 1,
        limit: rowsPerPage,
        dateRange,
        fromDate,
        toDate,
        locale,
        search,
        managerId,
        status
      })

      const response = await fetch(`/api/crm/clients?${params.toString()}`, { cache: 'no-store' })
      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.loadFailed)
      setData(result.data)
    } catch {
      toast.error(dictionary.messages.loadFailed)
    } finally {
      setLoading(false)
    }
  }, [
    dateRange,
    dictionary.messages.loadFailed,
    fromDate,
    locale,
    managerId,
    page,
    rowsPerPage,
    search,
    status,
    toDate
  ])

  useEffect(() => {
    loadData()
  }, [loadData])

  const refresh = async () => {
    await loadData()
    setDetailVersion(value => value + 1)
  }

  const openPrintPreview = async () => {
    setPrintOpen(true)
    setPrintLoading(true)
    setPrintGeneratedAt(new Date().toISOString())

    try {
      const params = clientQueryParams({
        page: 1,
        limit: rowsPerPage,
        dateRange,
        fromDate,
        toDate,
        locale,
        search,
        managerId,
        status,
        report: true
      })

      const [response, setupResponse] = await Promise.all([
        fetch(`/api/crm/clients?${params.toString()}`, { cache: 'no-store' }),
        fetch('/api/setup', { cache: 'no-store' }).catch(() => null)
      ])

      const result = await response.json()

      if (setupResponse?.ok) {
        const setupResult = await setupResponse.json()

        if (setupResult.success) setPrintSetup(setupResult.data)
      }

      if (!response.ok || !result.success) {
        toast.error(result.error || dictionary.messages.loadFailed)
        setPrintOpen(false)

        return
      }

      setPrintData(result.data)
    } catch {
      toast.error(dictionary.messages.loadFailed)
      setPrintOpen(false)
    } finally {
      setPrintLoading(false)
    }
  }

  const remove = async () => {
    if (!deleteTarget) return
    setDeleting(true)

    try {
      const response = await fetch(`/api/crm/clients/${deleteTarget.id}?locale=${locale}`, { method: 'DELETE' })
      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.operationFailed)
      toast.success(result.message)
      if (detailId === deleteTarget.id) setDetailId(null)
      setDeleteTarget(null)
      await loadData()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    } finally {
      setDeleting(false)
    }
  }

  const edit = client => {
    setEditingClient(client)
    setFormOpen(true)
  }

  const changeStatus = async () => {
    if (!statusTarget || !statusReason.trim()) return false

    const nextStatus = statusTarget.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'

    setStatusUpdating(statusTarget.id)

    try {
      const response = await fetch(`/api/crm/clients/${statusTarget.id}?locale=${locale}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus, reason: statusReason })
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        toast.error(result.error || dictionary.messages.operationFailed)

        return { success: false, error: result.error || dictionary.messages.operationFailed }
      }

      toast.success(result.message)
      setStatusTarget(null)
      setStatusReason('')
      await refresh()

      return result
    } catch {
      toast.error(dictionary.messages.operationFailed)

      return { success: false, error: dictionary.messages.operationFailed }
    } finally {
      setStatusUpdating(null)
    }
  }

  return (
    <div className='flex flex-col gap-4'>
      <ClientStatsCards
        summary={data.summary}
        locale={locale}
        currencyCode={currencyCode}
        dictionary={dictionary}
      />
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <CardContent className='flex flex-wrap items-center justify-between gap-4'>
          <CustomTextField
            label={dictionary.filters.search}
            placeholder={dictionary.filters.searchPlaceholder}
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            className='is-full sm:is-[360px]'
            slotProps={{ input: { startAdornment: <i className='tabler-search' /> } }}
          />
          <div className='grid is-full grid-cols-2 gap-2 sm:flex sm:is-auto sm:flex-wrap sm:gap-3 sm:justify-end'>
            <TableFiltersPopover
              activeCount={
                Number(Boolean(searchInput.trim())) +
                Number(Boolean(managerId)) +
                Number(Boolean(status)) +
                Number(dateRange !== 'ALL')
              }
              locale={locale}
              paperStyle={{ width: '380px', maxWidth: 'calc(100vw - 2rem)' }}
              onReset={() => {
                setSearchInput('')
                setSearch('')
                setManagerId('')
                setStatus('')
                setDateRange('ALL')
                setFromDate('')
                setToDate('')
                setPage(0)
              }}
            >
              <CustomTextField
                select
                label={dictionary.filters.manager}
                value={managerId || ''}
                onChange={event => {
                  setManagerId(event.target.value)
                  setPage(0)
                }}
                className='is-full'
                slotProps={{
                  select: {
                    displayEmpty: true,
                    renderValue: selected =>
                      data.options.staff.find(item => item.id === selected)?.full_name || dictionary.filters.allManagers
                  }
                }}
              >
                <MenuItem value=''>{dictionary.filters.allManagers}</MenuItem>
                {data.options.staff.map(item => (
                  <MenuItem key={item.id} value={item.id}>
                    {item.full_name}
                  </MenuItem>
                ))}
              </CustomTextField>
              <CustomTextField
                select
                label={dictionary.filters.status}
                value={status || ''}
                onChange={event => {
                  setStatus(event.target.value)
                  setPage(0)
                }}
                className='is-full'
                slotProps={{
                  select: {
                    displayEmpty: true,
                    renderValue: selected => (selected ? dictionary.status[selected] : dictionary.filters.allStatuses)
                  }
                }}
              >
                <MenuItem value=''>{dictionary.filters.allStatuses}</MenuItem>
                <MenuItem value='ACTIVE'>{dictionary.status.ACTIVE}</MenuItem>
                <MenuItem value='INACTIVE'>{dictionary.status.INACTIVE}</MenuItem>
              </CustomTextField>
              <CustomTextField
                select
                label={dictionary.filters.dateRange}
                value={dateRange}
                onChange={event => {
                  setDateRange(event.target.value)
                  setPage(0)
                }}
                className='is-full'
              >
                <MenuItem value='TODAY'>{dictionary.ranges.TODAY}</MenuItem>
                <MenuItem value='LAST_7_DAYS'>{dictionary.ranges.LAST_7_DAYS}</MenuItem>
                <MenuItem value='LAST_30_DAYS'>{dictionary.ranges.LAST_30_DAYS}</MenuItem>
                <MenuItem value='ALL'>{dictionary.ranges.ALL}</MenuItem>
                <MenuItem value='CUSTOM'>{dictionary.ranges.CUSTOM}</MenuItem>
              </CustomTextField>
              {dateRange === 'CUSTOM' && (
                <div className='grid grid-cols-2 gap-3'>
                  <CustomDatePicker
                    label={dictionary.filters.fromDate}
                    value={fromDate}
                    onChange={value => {
                      setFromDate(value)
                      setPage(0)
                    }}
                    className='is-full'
                  />
                  <CustomDatePicker
                    label={dictionary.filters.toDate}
                    value={toDate}
                    onChange={value => {
                      setToDate(value)
                      setPage(0)
                    }}
                    className='is-full'
                    minDate={fromDate || undefined}
                  />
                </div>
              )}
            </TableFiltersPopover>
            <Button
              variant='outlined'
              startIcon={<i className='tabler-printer' />}
              onClick={openPrintPreview}
              disabled={printLoading}
            >
              {dictionary.actions.print}
            </Button>
            {canCreate && (
              <Button
                data-tour='primary-action-btn'
                variant='contained'
                startIcon={<i className='tabler-plus' />}
                onClick={() => {
                  setPage(0)
                  setEditingClient(null)
                  setFormOpen(true)
                }}
              >
                {dictionary.actions.add}
              </Button>
            )}
          </div>
        </CardContent>
        <ClientTableView
          data={data}
          loading={loading}
          page={page}
          rowsPerPage={rowsPerPage}
          locale={locale}
          currencyCode={currencyCode}
          dictionary={dictionary}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canLogActivity={canLogActivity}
          canDelete={canDelete}
          statusUpdating={statusUpdating}
          onPageChange={(_, next) => setPage(next)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
          onView={client => setDetailId(client.id)}
          onActivity={setActivityClient}
          onEdit={edit}
          onDelete={setDeleteTarget}
          onInactivate={client => {
            setStatusTarget(client)
            setStatusReason('')
          }}
          onReactivate={client => {
            setStatusTarget(client)
            setStatusReason('')
          }}
          onAdd={() => {
            setPage(0)
            setEditingClient(null)
            setFormOpen(true)
          }}
        />
      </Card>
      <ClientFormDrawer
        open={formOpen}
        client={editingClient}
        staff={data.options.staff}
        countries={data.options.countries}
        serviceTypes={data.options.serviceTypes}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setFormOpen(false)}
        onSaved={refresh}
      />
      <ClientProfileModal
        key={`${detailId}-${detailVersion}`}
        open={Boolean(detailId)}
        clientId={detailId}
        locale={locale}
        currencyCode={currencyCode}
        dictionary={dictionary}
        canUpdate={canUpdate}
        canLogActivity={canLogActivity}
        detailPermissions={detailPermissions}
        onClose={() => setDetailId(null)}
        onEdit={edit}
        onActivity={setActivityClient}
      />
      <ClientActivityDialog
        open={Boolean(activityClient)}
        client={activityClient}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setActivityClient(null)}
        onSaved={refresh}
      />
      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={dictionary.delete.title}
        description={dictionary.delete.description}
        itemName={deleteTarget?.company_name}
        confirmText={dictionary.actions.delete}
        cancelText={dictionary.actions.cancel}
        locale={locale}
        loading={deleting}
        onConfirm={remove}
        onClose={() => setDeleteTarget(null)}
      />
      <ConfirmationDeleteModal
        open={Boolean(statusTarget)}
        title={
          statusTarget?.status === 'ACTIVE' ? dictionary.confirmInactivate.title : dictionary.confirmReactivate.title
        }
        message={
          statusTarget?.status === 'ACTIVE'
            ? dictionary.confirmInactivate.message
            : dictionary.confirmReactivate.message
        }
        itemName={statusTarget?.company_name}
        confirmText={
          statusTarget?.status === 'ACTIVE'
            ? dictionary.confirmInactivate.confirm
            : dictionary.confirmReactivate.confirm
        }
        cancelText={dictionary.actions.cancel}
        locale={locale}
        color={statusTarget?.status === 'ACTIVE' ? 'warning' : 'success'}
        confirmDisabled={!statusReason.trim()}
        onConfirm={changeStatus}
        onClose={() => {
          setStatusTarget(null)
          setStatusReason('')
        }}
      >
        <CustomTextField
          required
          fullWidth
          multiline
          minRows={3}
          label={dictionary.fields.statusReason}
          value={statusReason}
          onChange={event => setStatusReason(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 2000 } }}
        />
      </ConfirmationDeleteModal>
      <ClientReportPrintModal
        open={printOpen}
        loading={printLoading}
        rows={printData.clients}
        totalCount={printData.totalCount}
        setup={printSetup}
        locale={locale}
        dictionary={dictionary}
        currencyCode={currencyCode}
        dateRange={dateRange}
        fromDate={fromDate}
        toDate={toDate}
        search={search}
        manager={data.options.staff.find(item => item.id === managerId)?.full_name}
        status={status ? dictionary.status[status] : ''}
        generatedAt={printGeneratedAt}
        onClose={() => setPrintOpen(false)}
      />
    </div>
  )
}

export default CrmClientsView
