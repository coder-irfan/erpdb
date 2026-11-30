'use client'

import { useCallback, useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import MenuItem from '@mui/material/MenuItem'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'
import { canTransitionLead } from '@/data/crmLeadPipeline'

import LeadActivityDrawer from './LeadActivityDrawer'
import LeadDrawer from './LeadDrawer'
import LeadDetailDialog from './LeadDetailDialog'
import LeadKanbanBoard from './LeadKanbanBoard'
import LeadReportPrintModal from './LeadReportPrintModal'
import LeadStatsCards from './LeadStatsCards'
import LeadTableView from './LeadTableView'

const EMPTY = {
  leads: [],
  totalCount: 0,
  summary: { totalActive: 0, pipelineValue: 0, followUpsToday: 0, conversionRate: 0 },
  options: { statuses: [], sources: [], staff: [], countries: [] }
}

const leadQueryParams = ({
  view,
  page,
  limit,
  dateRange,
  fromDate,
  toDate,
  locale,
  search,
  statusId,
  sourceId,
  assignedId,
  report = false
}) => {
  const params = new URLSearchParams({
    view,
    page: String(page),
    limit: String(limit),
    date_range: dateRange,
    locale
  })

  if (search) params.set('search', search)
  if (statusId) params.set('status_id', statusId)
  if (sourceId) params.set('source_id', sourceId)
  if (assignedId) params.set('assigned_to_id', assignedId)

  if (dateRange === 'CUSTOM') {
    if (fromDate) params.set('start_date', fromDate)
    if (toDate) params.set('end_date', toDate)
  }

  if (report) params.set('report', 'true')
  else params.set('include_summary', 'true')

  return params
}

const CrmLeadsView = ({
  locale,
  dictionary,
  currencyCode,
  setup,
  canCreate,
  canUpdate,
  canChangeStatus,
  canConvert,
  canReadActivities,
  canLogActivity,
  canDelete
}) => {
  const [view, setView] = useState('table')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusId, setStatusId] = useState('')
  const [sourceId, setSourceId] = useState('')
  const [assignedId, setAssignedId] = useState('')
  const [dateRange, setDateRange] = useState('ALL')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [data, setData] = useState(EMPTY)
  const [loading, setLoading] = useState(true)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editingLead, setEditingLead] = useState(null)
  const [viewingLead, setViewingLead] = useState(null)
  const [activityLeadId, setActivityLeadId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [convertTarget, setConvertTarget] = useState(null)
  const [statusTarget, setStatusTarget] = useState(null)
  const [nextStatusId, setNextStatusId] = useState('')
  const [reopenTarget, setReopenTarget] = useState(null)
  const [reopenReason, setReopenReason] = useState('')
  const [busy, setBusy] = useState(false)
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
      const params = leadQueryParams({
        view,
        page: page + 1,
        limit: rowsPerPage,
        dateRange,
        fromDate,
        toDate,
        locale,
        search,
        statusId,
        sourceId,
        assignedId
      })

      const response = await fetch(`/api/crm/leads?${params.toString()}`, { cache: 'no-store' })
      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.loadFailed)
      setData(result.data)
    } catch {
      toast.error(dictionary.messages.loadFailed)
    } finally {
      setLoading(false)
    }
  }, [
    assignedId,
    dateRange,
    dictionary.messages.loadFailed,
    fromDate,
    locale,
    page,
    rowsPerPage,
    search,
    sourceId,
    statusId,
    toDate,
    view
  ])

  useEffect(() => {
    loadData()
  }, [loadData])

  const activityLead = data.leads.find(lead => lead.id === activityLeadId) || null

  const statusChange = async (lead, nextStatusId) => {
    try {
      const response = await fetch(`/api/crm/leads/${lead.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status_id: nextStatusId, locale })
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        toast.error(result.error || dictionary.messages.operationFailed)

        return { success: false, error: result.error || dictionary.messages.operationFailed }
      }

      toast.success(result.message)
      await loadData()

      return result
    } catch {
      toast.error(dictionary.messages.operationFailed)

      return { success: false, error: dictionary.messages.operationFailed }
    }
  }

  const openStatusChange = lead => {
    setStatusTarget(lead)
    setNextStatusId('')
  }

  const confirmStatusChange = async () => {
    if (!statusTarget || !nextStatusId) return false

    const result = await statusChange(statusTarget, nextStatusId)

    if (result?.success !== false) {
      setStatusTarget(null)
      setNextStatusId('')
    }

    return result
  }

  const reopen = async () => {
    if (!reopenTarget || !reopenReason.trim()) return false

    try {
      const response = await fetch(`/api/crm/leads/${reopenTarget.id}/reopen`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale, reason: reopenReason })
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        toast.error(result.error || dictionary.messages.operationFailed)

        return { success: false, error: result.error || dictionary.messages.operationFailed }
      }

      toast.success(result.message)
      setReopenTarget(null)
      setReopenReason('')
      await loadData()

      return result
    } catch {
      toast.error(dictionary.messages.operationFailed)

      return { success: false, error: dictionary.messages.operationFailed }
    }
  }

  const availableNextStatuses = statusTarget
    ? data.options.statuses.filter(status => canTransitionLead(statusTarget.status?.value, status.value))
    : []

  const convertConfirmation = dictionary.confirmConvert || {
    title: dictionary.actions.convert,
    description: 'Convert {name} to an active client? The lead will be locked after conversion.',
    confirm: dictionary.actions.convert,
    cancel: dictionary.actions.cancel
  }

  const convert = async () => {
    if (!convertTarget) return false

    setBusy(true)

    try {
      const response = await fetch(`/api/crm/leads/${convertTarget.id}/convert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale })
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        const error = result.error || dictionary.messages.operationFailed

        toast.error(error)

        return { success: false, error }
      }

      toast.success(result.message)
      setConvertTarget(null)
      await loadData()

      return result
    } catch {
      const error = dictionary.messages.operationFailed

      toast.error(error)

      return { success: false, error }
    } finally {
      setBusy(false)
    }
  }

  const openPrintPreview = async () => {
    setPrintOpen(true)
    setPrintLoading(true)
    setPrintGeneratedAt(new Date().toISOString())

    try {
      const params = leadQueryParams({
        view,
        page: 1,
        limit: rowsPerPage,
        dateRange,
        fromDate,
        toDate,
        locale,
        search,
        statusId,
        sourceId,
        assignedId,
        report: true
      })

      const [response, setupResponse] = await Promise.all([
        fetch(`/api/crm/leads?${params.toString()}`, { cache: 'no-store' }),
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
    setBusy(true)

    try {
      const response = await fetch(`/api/crm/leads/${deleteTarget.id}?locale=${locale}`, { method: 'DELETE' })
      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.operationFailed)
      toast.success(result.message)
      setDeleteTarget(null)
      await loadData()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className='flex flex-col gap-4'>
      <LeadStatsCards
        summary={data.summary}
        locale={locale}
        currencyCode={currencyCode}
        dictionary={dictionary}
      />
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <CardContent className='flex flex-wrap items-center justify-between gap-4'>
          <div className='flex is-full flex-wrap items-center gap-3 md:is-auto'>
            <CustomTextField
              label={dictionary.filters.search}
              placeholder={dictionary.filters.searchPlaceholder}
              value={searchInput}
              onChange={event => setSearchInput(event.target.value)}
              className='is-full sm:is-[320px]'
              slotProps={{ input: { startAdornment: <i className='tabler-search' /> } }}
            />
          </div>
          <div className='flex is-full flex-col gap-2 sm:is-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end'>
            <ToggleButtonGroup
              exclusive
              size='small'
              value={view}
              onChange={(_, value) => {
                if (value) {
                  setView(value)
                  setPage(0)
                }
              }}
              className='shrink-0 self-start'
            >
              <ToggleButton value='table'>
                <i className='tabler-table me-2' />
                {dictionary.views.table}
              </ToggleButton>
              <ToggleButton value='kanban'>
                <i className='tabler-layout-kanban me-2' />
                {dictionary.views.kanban}
              </ToggleButton>
            </ToggleButtonGroup>
            <div className='flex flex-nowrap items-center gap-2 sm:contents'>
              <Button
                className='shrink-0'
                variant='outlined'
                startIcon={<i className='tabler-printer' />}
                onClick={openPrintPreview}
                disabled={printLoading}
              >
                {dictionary.actions.print}
              </Button>
              <TableFiltersPopover
                activeCount={
                  Number(Boolean(searchInput.trim())) +
                  Number(Boolean(sourceId)) +
                  Number(Boolean(statusId)) +
                  Number(Boolean(assignedId)) +
                  Number(dateRange !== 'ALL')
                }
                locale={locale}
                paperStyle={{ width: '380px', maxWidth: 'calc(100vw - 2rem)' }}
                onReset={() => {
                  setSearchInput('')
                  setSearch('')
                  setSourceId('')
                  setStatusId('')
                  setAssignedId('')
                  setDateRange('ALL')
                  setFromDate('')
                  setToDate('')
                  setPage(0)
                }}
              >
                <CustomTextField
                  select
                  label={dictionary.filters.source}
                  value={sourceId || ''}
                  onChange={event => {
                    setSourceId(event.target.value)
                    setPage(0)
                  }}
                  className='is-full'
                >
                  <MenuItem value=''>{dictionary.filters.allSources}</MenuItem>
                  {data.options.sources.map(item => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.label}
                    </MenuItem>
                  ))}
                </CustomTextField>
                <CustomTextField
                  select
                  label={dictionary.filters.status}
                  value={statusId || ''}
                  onChange={event => {
                    setStatusId(event.target.value)
                    setPage(0)
                  }}
                  className='is-full'
                >
                  <MenuItem value=''>{dictionary.filters.allStatuses}</MenuItem>
                  {data.options.statuses.map(item => (
                    <MenuItem key={item.id} value={item.id}>
                      {dictionary.statuses?.[item.value] || item.label}
                    </MenuItem>
                  ))}
                </CustomTextField>
                <CustomTextField
                  select
                  label={dictionary.filters.assigned}
                  value={assignedId || ''}
                  onChange={event => {
                    setAssignedId(event.target.value)
                    setPage(0)
                  }}
                  className='is-full'
                >
                  <MenuItem value=''>{dictionary.filters.allStaff}</MenuItem>
                  {data.options.staff.map(item => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.full_name}
                    </MenuItem>
                  ))}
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
              {canCreate && (
                <Button
                  className='shrink-0'
                  data-tour='primary-action-btn'
                  variant='contained'
                  startIcon={<i className='tabler-plus' />}
                  aria-label={dictionary.actions.newLead}
                  title={dictionary.actions.newLead}
                  onClick={() => {
                    setPage(0)
                    setEditingLead(null)
                    setDrawerOpen(true)
                  }}
                >
                  <span>{dictionary.actions.newLead}</span>
                </Button>
              )}
            </div>
          </div>
        </CardContent>
        {view === 'table' ? (
          <LeadTableView
            data={data}
            loading={loading}
            page={page}
            rowsPerPage={rowsPerPage}
            locale={locale}
            currencyCode={currencyCode}
            dictionary={dictionary}
            canCreate={canCreate}
            canUpdate={canUpdate}
            canChangeStatus={canChangeStatus}
            canConvert={canConvert}
            canLogActivity={canLogActivity}
            canDelete={canDelete}
            onPageChange={(_, next) => setPage(next)}
            onRowsPerPageChange={event => {
              setRowsPerPage(Number(event.target.value))
              setPage(0)
            }}
            onActivity={lead => setActivityLeadId(lead.id)}
            onConvert={setConvertTarget}
            onStatusChange={openStatusChange}
            onReopen={lead => {
              setReopenTarget(lead)
              setReopenReason('')
            }}
            onEdit={lead => {
              setEditingLead(lead)
              setDrawerOpen(true)
            }}
            onDelete={setDeleteTarget}
            onView={setViewingLead}
            onAdd={() => {
              setPage(0)
              setEditingLead(null)
              setDrawerOpen(true)
            }}
          />
        ) : (
          <CardContent>
            <LeadKanbanBoard
              leads={data.leads}
              statuses={data.options.statuses}
              locale={locale}
              currencyCode={currencyCode}
              dictionary={dictionary}
              loading={loading}
              canChangeStatus={canChangeStatus}
              canLogActivity={canLogActivity}
              onStatusChange={statusChange}
              onReopen={lead => {
                setReopenTarget(lead)
                setReopenReason('')
              }}
              onActivity={lead => setActivityLeadId(lead.id)}
            />
          </CardContent>
        )}
      </Card>
      <LeadDrawer
        open={drawerOpen}
        lead={editingLead}
        options={data.options}
        baseCurrency={currencyCode}
        exchangeRate={setup?.usd_afn_exchange_rate}
        locale={locale}
        dictionary={dictionary}
        canReadActivities={canReadActivities}
        onClose={() => setDrawerOpen(false)}
        onSaved={loadData}
      />
      <LeadDetailDialog
        open={Boolean(viewingLead)}
        lead={viewingLead}
        locale={locale}
        currencyCode={currencyCode}
        dictionary={dictionary}
        canReadActivities={canReadActivities}
        onClose={() => setViewingLead(null)}
      />
      <LeadActivityDrawer
        open={Boolean(activityLead)}
        lead={activityLead}
        locale={locale}
        dictionary={dictionary}
        canComplete={canLogActivity}
        onClose={() => setActivityLeadId(null)}
        onSaved={loadData}
      />
      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={dictionary.delete.title}
        description={dictionary.delete.description}
        itemName={deleteTarget?.title}
        confirmText={dictionary.actions.delete}
        cancelText={dictionary.actions.cancel}
        locale={locale}
        loading={busy}
        onConfirm={remove}
        onClose={() => setDeleteTarget(null)}
      />
      <ConfirmationDeleteModal
        open={Boolean(convertTarget)}
        title={convertConfirmation.title}
        description={convertConfirmation.description}
        itemName={convertTarget?.title}
        confirmText={convertConfirmation.confirm}
        cancelText={convertConfirmation.cancel}
        locale={locale}
        color='success'
        loading={busy}
        onConfirm={convert}
        onClose={() => setConvertTarget(null)}
      />
      <ConfirmationDeleteModal
        open={Boolean(statusTarget)}
        title={dictionary.confirmStatusChange.title}
        message={dictionary.confirmStatusChange.message.replace(
          '{status}',
          data.options.statuses.find(status => status.id === nextStatusId)?.label || ''
        )}
        confirmText={dictionary.confirmStatusChange.confirm}
        cancelText={dictionary.confirmStatusChange.cancel}
        locale={locale}
        color='primary'
        confirmDisabled={!nextStatusId}
        onConfirm={confirmStatusChange}
        onClose={() => {
          setStatusTarget(null)
          setNextStatusId('')
        }}
      >
        <CustomTextField
          select
          fullWidth
          label={dictionary.actions.changeStatus}
          value={nextStatusId}
          onChange={event => setNextStatusId(event.target.value)}
        >
          {availableNextStatuses.map(status => (
            <MenuItem key={status.id} value={status.id}>
              {dictionary.statuses?.[status.value] || status.label}
            </MenuItem>
          ))}
        </CustomTextField>
      </ConfirmationDeleteModal>
      <ConfirmationDeleteModal
        open={Boolean(reopenTarget)}
        title={dictionary.confirmReopen.title}
        message={dictionary.confirmReopen.message}
        itemName={reopenTarget?.title}
        confirmText={dictionary.confirmReopen.confirm}
        cancelText={dictionary.confirmReopen.cancel}
        locale={locale}
        color='warning'
        confirmDisabled={!reopenReason.trim()}
        onConfirm={reopen}
        onClose={() => {
          setReopenTarget(null)
          setReopenReason('')
        }}
      >
        <CustomTextField
          required
          fullWidth
          multiline
          minRows={3}
          label={dictionary.fields.reopenReason}
          value={reopenReason}
          onChange={event => setReopenReason(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 2000 } }}
        />
      </ConfirmationDeleteModal>
      <LeadReportPrintModal
        open={printOpen}
        loading={printLoading}
        rows={printData.leads}
        totalCount={printData.totalCount}
        setup={printSetup}
        locale={locale}
        dictionary={dictionary}
        currencyCode={currencyCode}
        dateRange={dateRange}
        fromDate={fromDate}
        toDate={toDate}
        search={search}
        source={data.options.sources.find(item => item.id === sourceId)?.label}
        status={data.options.statuses.find(item => item.id === statusId)?.label}
        assigned={data.options.staff.find(item => item.id === assignedId)?.full_name}
        generatedAt={printGeneratedAt}
        onClose={() => setPrintOpen(false)}
      />
    </div>
  )
}

export default CrmLeadsView
