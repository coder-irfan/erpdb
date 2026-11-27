'use client'

import { useCallback, useEffect, useState } from 'react'

import Autocomplete from '@mui/material/Autocomplete'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { deleteInvoice, getInvoiceFormOptions, getInvoices, updateInvoiceStatus } from '@/actions/invoices'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import FormModal from '@/components/dialogs/FormModal'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'
import NativeDateTimeInput from '@/components/inputs/NativeDateTimeInput'

import InvoiceFormDrawer from './InvoiceFormDrawer'
import InvoiceCancellationDialog from './InvoiceCancellationDialog'
import InvoiceDetailModal from './InvoiceDetailModal'
import InvoicePaymentDialog from './InvoicePaymentDialog'
import InvoicePrintModal from './InvoicePrintModal'
import PaymentReceiptModal from './PaymentReceiptModal'
import InvoiceStatsCards from './InvoiceStatsCards'
import InvoiceTableView from './InvoiceTableView'

const EMPTY_DATA = {
  invoices: [],
  totalCount: 0,
  statuses: [],
  baseCurrency: 'AFN',
  summary: { totalInvoiced: 0, paidRevenue: 0, overdueCount: 0, overdueAmount: 0, outstandingBalance: 0 }
}

const EMPTY_OPTIONS = {
  contracts: [],
  clients: [],
  statuses: [],
  paymentMethods: [],
  durationOptions: [],
  baseCurrency: 'AFN',
  exchangeRate: '65.0000'
}

const InvoicesView = ({
  locale,
  dictionary,
  setup,
  canCreate,
  canUpdate,
  canChangeStatus,
  canRecordPayment,
  canDelete,
  canPrint,
  canQuickAddClient,
  showStats = true
}) => {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusId, setStatusId] = useState('')
  const [clientId, setClientId] = useState('')
  const [contractId, setContractId] = useState('')
  const [invoiceType, setInvoiceType] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [data, setData] = useState(EMPTY_DATA)
  const [options, setOptions] = useState(EMPTY_OPTIONS)
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [typeSelectionOpen, setTypeSelectionOpen] = useState(false)
  const [selectedInvoiceType, setSelectedInvoiceType] = useState('CONTRACT')
  const [editingInvoice, setEditingInvoice] = useState(null)
  const [detailInvoiceId, setDetailInvoiceId] = useState(null)
  const [detailRefreshKey, setDetailRefreshKey] = useState(0)
  const [printInvoice, setPrintInvoice] = useState(null)
  const [receiptPaymentId, setReceiptPaymentId] = useState(null)
  const [paymentInvoice, setPaymentInvoice] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [statusUpdating, setStatusUpdating] = useState(null)
  const [cancellationTarget, setCancellationTarget] = useState(null)

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const loadData = useCallback(async () => {
    setLoading(true)

    const result = await getInvoices({
      page: page + 1,
      limit: rowsPerPage,
      search,
      statusId,
      clientId,
      contractId,
      invoiceType,
      fromDate,
      toDate,
      includeSummary: showStats,
      locale
    })

    if (!result.success) toast.error(result.error || dictionary.messages.loadFailed)
    else setData(result.data)
    setLoading(false)
  }, [
    clientId,
    contractId,
    dictionary.messages.loadFailed,
    fromDate,
    invoiceType,
    locale,
    page,
    rowsPerPage,
    search,
    showStats,
    statusId,
    toDate
  ])

  const loadOptions = useCallback(async () => {
    const result = await getInvoiceFormOptions({ locale })

    if (!result.success) toast.error(result.error || dictionary.messages.optionsLoadFailed)
    else setOptions(result.data)
  }, [dictionary.messages.optionsLoadFailed, locale])

  useEffect(() => {
    loadData()
  }, [loadData])
  useEffect(() => {
    loadOptions()
  }, [loadOptions])

  const refresh = async () => {
    await Promise.all([loadData(), loadOptions()])
    setDetailRefreshKey(value => value + 1)
  }

  const openCreate = () => {
    setPage(0)
    setEditingInvoice(null)
    setTypeSelectionOpen(true)
  }

  const selectCreateType = type => {
    setSelectedInvoiceType(type)
    setTypeSelectionOpen(false)
    setFormOpen(true)
  }

  const edit = invoice => {
    setSelectedInvoiceType(invoice.invoice_type || 'CONTRACT')
    setEditingInvoice(invoice)
    setFormOpen(true)
  }

  const remove = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const result = await deleteInvoice(deleteTarget.id, { locale })

    if (!result.success) toast.error(result.error || dictionary.messages.operationFailed)
    else {
      toast.success(result.message)
      setDeleteTarget(null)
      await refresh()
    }

    setDeleting(false)
  }

  const cancelInvoice = async reason => {
    if (!cancellationTarget) return { success: false, error: dictionary.messages.operationFailed }

    const invoice = cancellationTarget
    const cancelledStatusId = data.statuses.find(status => status.value === 'CANCELLED')?.id

    if (!cancelledStatusId) {
      return { success: false, error: dictionary.validation.invalidStatus || dictionary.messages.operationFailed }
    }

    setStatusUpdating(invoice.id)

    try {
      const result = await updateInvoiceStatus(invoice.id, cancelledStatusId, { locale, reason })

      if (!result.success) {
        toast.error(result.error || dictionary.messages.operationFailed)

        return result
      }

      toast.success(dictionary.messages.cancelled)
      setCancellationTarget(null)
      await loadData()

      return result
    } catch {
      toast.error(dictionary.messages.operationFailed)

      return { success: false, error: dictionary.messages.operationFailed }
    } finally {
      setStatusUpdating(null)
    }
  }

  const activeFilterCount =
    Number(Boolean(searchInput.trim())) +
    Number(Boolean(statusId)) +
    Number(Boolean(clientId)) +
    Number(Boolean(contractId)) +
    Number(Boolean(fromDate || toDate))

  return (
    <div className='flex flex-col gap-4'>
      {showStats && (
        <InvoiceStatsCards
          summary={data.summary}
          locale={locale}
          currency={data.baseCurrency}
          dictionary={dictionary}
        />
      )}
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <Tabs
          value={invoiceType}
          onChange={(_, value) => {
            setInvoiceType(value)
            if (value === 'DIRECT') setContractId('')
            setPage(0)
          }}
          variant='scrollable'
          className='border-be border-divider px-2 sm:px-4'
        >
          <Tab value='' label={dictionary.types.allInvoices} />
          <Tab value='CONTRACT' label={dictionary.types.contractInvoices} />
          <Tab value='DIRECT' label={dictionary.types.directInvoices} />
        </Tabs>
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
            <TableFiltersPopover activeCount={activeFilterCount} locale={locale}>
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
                    renderValue: selected =>
                      options.statuses.find(status => status.id === selected)?.label || dictionary.filters.allStatuses
                  }
                }}
              >
                <MenuItem value=''>{dictionary.filters.allStatuses}</MenuItem>
                {options.statuses.map(status => (
                  <MenuItem key={status.id} value={status.id}>
                    {status.label}
                  </MenuItem>
                ))}
              </CustomTextField>
              <Autocomplete
                options={options.clients}
                value={options.clients.find(client => client.id === clientId) || null}
                onChange={(_, value) => {
                  setClientId(value?.id || '')
                  setPage(0)
                }}
                getOptionLabel={option => option.company_name}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                renderInput={params => <CustomTextField {...params} label={dictionary.filters.client} />}
              />
              {invoiceType !== 'DIRECT' && (
                <Autocomplete
                  options={options.contracts}
                  value={options.contracts.find(contract => contract.id === contractId) || null}
                  onChange={(_, value) => {
                    setContractId(value?.id || '')
                    setPage(0)
                  }}
                  getOptionLabel={option => `${option.contract_number} - ${option.title}`}
                  isOptionEqualToValue={(option, value) => option.id === value.id}
                  renderInput={params => <CustomTextField {...params} label={dictionary.filters.contract} />}
                />
              )}
              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                <NativeDateTimeInput
                  locale={locale}
                  label={dictionary.filters.fromDate}
                  value={fromDate}
                  onChange={event => {
                    setFromDate(event.target.value)
                    setPage(0)
                  }}
                />
                <NativeDateTimeInput
                  locale={locale}
                  label={dictionary.filters.toDate}
                  value={toDate}
                  onChange={event => {
                    setToDate(event.target.value)
                    setPage(0)
                  }}
                />
              </div>
              {activeFilterCount > 0 && (
                <Button
                  variant='tonal'
                  color='secondary'
                  onClick={() => {
                    setSearchInput('')
                    setSearch('')
                    setStatusId('')
                    setClientId('')
                    setContractId('')
                    setFromDate('')
                    setToDate('')
                    setPage(0)
                  }}
                >
                  {dictionary.filters.clear}
                </Button>
              )}
            </TableFiltersPopover>
            {canCreate && (
              <Button variant='contained' startIcon={<i className='tabler-plus' />} onClick={openCreate}>
                {dictionary.actions.create}
              </Button>
            )}
          </div>
        </CardContent>
        <InvoiceTableView
          data={data}
          loading={loading}
          statusUpdating={statusUpdating}
          page={page}
          rowsPerPage={rowsPerPage}
          locale={locale}
          dictionary={dictionary}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canChangeStatus={canChangeStatus}
          canRecordPayment={canRecordPayment}
          canDelete={canDelete}
          canPrint={canPrint}
          onPageChange={(_, value) => setPage(value)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
          onView={setDetailInvoiceId}
          onPrint={setPrintInvoice}
          onPrintReceipt={setReceiptPaymentId}
          onPay={setPaymentInvoice}
          onEdit={edit}
          onDelete={setDeleteTarget}
          onCancel={setCancellationTarget}
          onAdd={openCreate}
        />
      </Card>
      <FormModal
        size='2xl'
        open={typeSelectionOpen}
        onClose={() => setTypeSelectionOpen(false)}
        slotProps={{
          paper: {
            sx: {
              width: 'min(500px, calc(100% - 32px)) !important',
              maxWidth: '500px !important',
              height: 'auto !important'
            }
          }
        }}
      >
        <div className='flex items-start justify-between gap-4 border-be border-divider p-5'>
          <div>
            <Typography variant='h5'>{dictionary.types.selectionTitle}</Typography>
            <Typography color='text.secondary'>{dictionary.types.selectionDescription}</Typography>
          </div>
          <IconButton onClick={() => setTypeSelectionOpen(false)} aria-label={dictionary.actions.close}>
            <i className='tabler-x' />
          </IconButton>
        </div>
        <div className='grid gap-3 p-5'>
          <Button
            variant='outlined'
            color='primary'
            className='justify-start rounded-lg border-primary/30 bg-primaryLighter/20 p-5 text-start shadow-sm transition-[border-color,box-shadow,background-color] hover:border-primary hover:bg-primaryLighter/50 hover:shadow-md'
            onClick={() => selectCreateType('CONTRACT')}
          >
            <span className='flex items-start gap-3 normal-case'>
              <span className='flex size-10 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
                <i className='tabler-file-description text-xl' />
              </span>
              <span>
                <Typography variant='subtitle1'>{dictionary.types.contractTitle}</Typography>
                <Typography variant='body2' color='text.secondary'>
                  {dictionary.types.contractDescription}
                </Typography>
              </span>
            </span>
          </Button>
          <Button
            variant='outlined'
            color='info'
            className='justify-start rounded-lg border-info/30 bg-infoLighter/20 p-5 text-start shadow-sm transition-[border-color,box-shadow,background-color] hover:border-info hover:bg-infoLighter/50 hover:shadow-md'
            onClick={() => selectCreateType('DIRECT')}
          >
            <span className='flex items-start gap-3 normal-case'>
              <span className='flex size-10 shrink-0 items-center justify-center rounded bg-infoLighter text-info'>
                <i className='tabler-bolt text-xl' />
              </span>
              <span>
                <Typography variant='subtitle1'>{dictionary.types.directTitle}</Typography>
                <Typography variant='body2' color='text.secondary'>
                  {dictionary.types.directDescription}
                </Typography>
              </span>
            </span>
          </Button>
        </div>
      </FormModal>
      <InvoiceFormDrawer
        open={formOpen}
        invoice={editingInvoice}
        invoiceType={selectedInvoiceType}
        options={options}
        locale={locale}
        dictionary={dictionary}
        canQuickAddClient={canQuickAddClient}
        onClose={() => setFormOpen(false)}
        onSaved={refresh}
      />
      <InvoicePaymentDialog
        open={Boolean(paymentInvoice)}
        invoice={paymentInvoice}
        paymentMethods={options.paymentMethods}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setPaymentInvoice(null)}
        onSaved={refresh}
      />
      <InvoiceCancellationDialog
        open={Boolean(cancellationTarget)}
        invoice={cancellationTarget}
        dictionary={dictionary}
        loading={Boolean(cancellationTarget && statusUpdating === cancellationTarget.id)}
        onClose={() => setCancellationTarget(null)}
        onConfirm={cancelInvoice}
      />
      <InvoiceDetailModal
        open={Boolean(detailInvoiceId)}
        invoiceId={detailInvoiceId}
        refreshKey={detailRefreshKey}
        locale={locale}
        dictionary={dictionary}
        canRecordPayment={canRecordPayment}
        canPrint={canPrint}
        onClose={() => setDetailInvoiceId(null)}
        onPrint={invoice => {
          setDetailInvoiceId(null)
          setPrintInvoice(invoice)
        }}
        onPay={setPaymentInvoice}
      />
      <InvoicePrintModal
        open={Boolean(printInvoice)}
        invoice={printInvoice}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setPrintInvoice(null)}
      />
      <PaymentReceiptModal
        open={Boolean(receiptPaymentId)}
        paymentId={receiptPaymentId}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setReceiptPaymentId(null)}
      />
      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={dictionary.delete.title}
        description={dictionary.delete.description}
        itemName={deleteTarget?.invoice_number}
        confirmText={dictionary.actions.delete}
        cancelText={dictionary.actions.cancel}
        loading={deleting}
        onConfirm={remove}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  )
}

export default InvoicesView
