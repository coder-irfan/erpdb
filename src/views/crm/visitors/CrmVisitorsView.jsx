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

import VisitorConvertDialog from './VisitorConvertDialog'
import VisitorCheckoutReviewDialog from './VisitorCheckoutReviewDialog'
import VisitorEmailDialog from './VisitorEmailDialog'
import VisitorFormDrawer from './VisitorFormDrawer'
import VisitorDetailDialog from './VisitorDetailDialog'
import VisitorReportPrintModal from './VisitorReportPrintModal'
import VisitorStatsCards from './VisitorStatsCards'
import VisitorTableView from './VisitorTableView'
import { isVisitorCheckoutOverdue } from '@/utils/visitorCheckout'

const EMPTY = {
  visitors: [],
  totalCount: 0,
  summary: { totalToday: 0, activeGuests: 0, completedToday: 0, convertedCount: 0 },
  options: { staff: [], purposes: [] }
}

const hasValidEmail = email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email?.trim() || '')

const visitorQueryParams = ({
  page,
  limit,
  dateRange,
  fromDate,
  toDate,
  locale,
  search,
  hostId,
  status,
  report = false
}) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    date_range: dateRange,
    locale
  })

  if (dateRange === 'CUSTOM') {
    if (fromDate) params.set('start_date', fromDate)
    if (toDate) params.set('end_date', toDate)
  }

  if (search) params.set('search', search)
  if (hostId) params.set('host_staff_id', hostId)
  if (status) params.set('status', status)
  if (report) params.set('report', 'true')
  else params.set('include_summary', 'true')

  return params
}

const CrmVisitorsView = ({ locale, dictionary, setup, canCreate, canUpdate, canCheckout, canConvert, canDelete }) => {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [hostId, setHostId] = useState('')
  const [status, setStatus] = useState('')
  const [dateRange, setDateRange] = useState('TODAY')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [data, setData] = useState(EMPTY)
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editingVisitor, setEditingVisitor] = useState(null)
  const [viewingVisitor, setViewingVisitor] = useState(null)
  const [convertTarget, setConvertTarget] = useState(null)
  const [emailTarget, setEmailTarget] = useState(null)
  const [checkoutTarget, setCheckoutTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [busyId, setBusyId] = useState(null)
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
      const params = visitorQueryParams({
        page: page + 1,
        limit: rowsPerPage,
        dateRange,
        fromDate,
        toDate,
        locale,
        search,
        hostId,
        status
      })

      const response = await fetch(`/api/crm/visitors?${params.toString()}`, { cache: 'no-store' })
      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.loadFailed)
      setData(result.data)
    } catch {
      toast.error(dictionary.messages.loadFailed)
    } finally {
      setLoading(false)
    }
  }, [dateRange, dictionary.messages.loadFailed, fromDate, hostId, locale, page, rowsPerPage, search, status, toDate])

  useEffect(() => {
    loadData()
  }, [loadData])

  const completeCheckout = async (visitor, checkOutTime) => {
    setBusyId(visitor.id)

    try {
      const response = await fetch(`/api/crm/visitors/${visitor.id}/checkout?locale=${locale}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ check_out_time: checkOutTime })
      })

      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.operationFailed)
      toast.success(result.message)
      setCheckoutTarget(null)
      await loadData()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    } finally {
      setBusyId(null)
    }
  }

  const checkout = visitor => {
    if (isVisitorCheckoutOverdue(visitor)) {
      setCheckoutTarget(visitor)

      return
    }

    completeCheckout(visitor, new Date().toISOString())
  }

  const convert = async () => {
    if (!convertTarget) return
    setBusyId(convertTarget.id)

    try {
      const response = await fetch(`/api/crm/visitors/${convertTarget.id}/convert-lead?locale=${locale}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(convertTarget.email ? { email: convertTarget.email } : {})
      })

      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.operationFailed)
      toast.success(result.message)
      setConvertTarget(null)
      await loadData()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    } finally {
      setBusyId(null)
    }
  }

  const startConversion = visitor => {
    if (hasValidEmail(visitor.email)) {
      setConvertTarget(visitor)

      return
    }

    setEmailTarget(visitor)
  }

  const continueWithEmail = email => {
    setEmailTarget(null)
    setConvertTarget(current => ({ ...(current || emailTarget), email }))
  }

  const openPrintPreview = async () => {
    setPrintOpen(true)
    setPrintLoading(true)
    setPrintGeneratedAt(new Date().toISOString())

    try {
      const params = visitorQueryParams({
        page: 1,
        limit: rowsPerPage,
        dateRange,
        fromDate,
        toDate,
        locale,
        search,
        hostId,
        status,
        report: true
      })

      const [response, setupResponse] = await Promise.all([
        fetch(`/api/crm/visitors?${params.toString()}`, { cache: 'no-store' }),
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
    setBusyId(deleteTarget.id)

    try {
      const response = await fetch(`/api/crm/visitors/${deleteTarget.id}?locale=${locale}`, { method: 'DELETE' })
      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.operationFailed)
      toast.success(result.message)
      setDeleteTarget(null)
      await loadData()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className='flex flex-col gap-4'>
      <VisitorStatsCards summary={data.summary} dictionary={dictionary} />
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <CardContent className='flex flex-wrap items-center justify-between gap-4'>
          <CustomTextField
            label={dictionary.filters.search}
            placeholder={dictionary.filters.searchPlaceholder}
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            className='is-full sm:is-[340px]'
            slotProps={{ input: { startAdornment: <i className='tabler-search' /> } }}
          />
          <div className='grid is-full grid-cols-2 gap-2 sm:flex sm:is-auto sm:flex-wrap sm:gap-3 sm:justify-end'>
            <TableFiltersPopover
              activeCount={
                Number(Boolean(searchInput.trim())) +
                Number(Boolean(hostId)) +
                Number(Boolean(status)) +
                Number(dateRange !== 'TODAY')
              }
              locale={locale}
              paperStyle={{ width: '380px', maxWidth: 'calc(100vw - 2rem)' }}
              onReset={() => {
                setSearchInput('')
                setSearch('')
                setHostId('')
                setStatus('')
                setDateRange('TODAY')
                setFromDate('')
                setToDate('')
                setPage(0)
              }}
            >
              <CustomTextField
                select
                label={dictionary.filters.host}
                value={hostId || ''}
                onChange={event => {
                  setHostId(event.target.value)
                  setPage(0)
                }}
                className='is-full'
                slotProps={{
                  select: {
                    displayEmpty: true,
                    renderValue: selected =>
                      data.options.staff.find(item => item.id === selected)?.full_name || dictionary.filters.allHosts
                  }
                }}
              >
                <MenuItem value=''>{dictionary.filters.allHosts}</MenuItem>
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
                <MenuItem value='CHECKED_IN'>{dictionary.status.CHECKED_IN}</MenuItem>
                <MenuItem value='COMPLETED'>{dictionary.status.COMPLETED}</MenuItem>
              </CustomTextField>
              <CustomTextField
                select
                label={dictionary.filters.dateRange}
                value={dateRange || 'TODAY'}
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
                startIcon={<i className='tabler-user-plus' />}
                aria-label={dictionary.actions.add}
                title={dictionary.actions.add}
                onClick={() => {
                  setPage(0)
                  setEditingVisitor(null)
                  setFormOpen(true)
                }}
              >
                <span>{dictionary.actions.add}</span>
              </Button>
            )}
          </div>
        </CardContent>
        <VisitorTableView
          data={data}
          loading={loading}
          page={page}
          rowsPerPage={rowsPerPage}
          locale={locale}
          dictionary={dictionary}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canCheckout={canCheckout}
          canConvert={canConvert}
          canDelete={canDelete}
          busyId={busyId}
          onPageChange={(_, next) => setPage(next)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
          onCheckout={checkout}
          onConvert={startConversion}
          onEdit={visitor => {
            setEditingVisitor(visitor)
            setFormOpen(true)
          }}
          onDelete={setDeleteTarget}
          onView={setViewingVisitor}
          onAdd={() => {
            setPage(0)
            setEditingVisitor(null)
            setFormOpen(true)
          }}
        />
      </Card>
      <VisitorFormDrawer
        open={formOpen}
        visitor={editingVisitor}
        staff={data.options.staff}
        serviceTypes={data.options.serviceTypes}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setFormOpen(false)}
        onSaved={loadData}
      />
      <VisitorDetailDialog
        open={Boolean(viewingVisitor)}
        visitor={viewingVisitor}
        locale={locale}
        dictionary={dictionary}
        purposeLabel={visitor =>
          data.options.purposes?.find(option => option.value === visitor.purpose)?.label ||
          dictionary.purposes[visitor.purpose] ||
          visitor.purpose
        }
        onClose={() => setViewingVisitor(null)}
      />
      <VisitorConvertDialog
        open={Boolean(convertTarget)}
        visitor={convertTarget}
        loading={Boolean(convertTarget && busyId === convertTarget.id)}
        dictionary={dictionary}
        onClose={() => setConvertTarget(null)}
        onConfirm={convert}
      />
      <VisitorCheckoutReviewDialog
        open={Boolean(checkoutTarget)}
        visitor={checkoutTarget}
        locale={locale}
        dictionary={dictionary}
        loading={Boolean(checkoutTarget && busyId === checkoutTarget.id)}
        onClose={() => setCheckoutTarget(null)}
        onConfirm={checkOutTime => completeCheckout(checkoutTarget, checkOutTime)}
      />
      <VisitorEmailDialog
        open={Boolean(emailTarget)}
        visitor={emailTarget}
        dictionary={dictionary}
        onClose={() => setEmailTarget(null)}
        onConfirm={continueWithEmail}
      />
      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={dictionary.delete.title}
        description={dictionary.delete.description}
        itemName={deleteTarget?.full_name}
        confirmText={dictionary.actions.delete}
        cancelText={dictionary.actions.cancel}
        loading={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={remove}
        onClose={() => setDeleteTarget(null)}
      />
      <VisitorReportPrintModal
        open={printOpen}
        loading={printLoading}
        rows={printData.visitors}
        totalCount={printData.totalCount}
        setup={printSetup}
        locale={locale}
        dictionary={dictionary}
        dateRange={dateRange}
        fromDate={fromDate}
        toDate={toDate}
        search={search}
        host={data.options.staff.find(item => item.id === hostId)?.full_name}
        status={status ? dictionary.status[status] : ''}
        generatedAt={printGeneratedAt}
        onClose={() => setPrintOpen(false)}
      />
    </div>
  )
}

export default CrmVisitorsView
