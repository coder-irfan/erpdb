'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { useSearchParams } from 'next/navigation'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import MenuItem from '@mui/material/MenuItem'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'

import InventoryAdjustmentDialog from './InventoryAdjustmentDialog'
import InventoryStockCountDialog from './InventoryStockCountDialog'
import InventoryFormDrawer from './InventoryFormDrawer'
import InventoryDetailDialog from './InventoryDetailDialog'
import InventoryStatsCards from './InventoryStatsCards'
import InventoryTable from './InventoryTable'
import AssetHandoverDetailDialog from './AssetHandoverDetailDialog'
import AssetHandoverDialog from './AssetHandoverDialog'
import AssetHandoverPrintModal from './AssetHandoverPrintModal'
import AssetHandoverReturnDialog from './AssetHandoverReturnDialog'
import AssetHandoversView from './AssetHandoversView'

const EMPTY_DATA = {
  items: [],
  totalCount: 0,
  summary: { totalItems: 0, totalInventoryValue: 0, totalValue: 0, lowStock: 0, outOfStock: 0 },
  options: { categories: [], statuses: [], staff: [], expenseTypes: [], baseCurrency: 'AFN', exchangeRate: '65.0000' }
}

const InventoryManagementView = ({
  locale,
  dictionary,
  canCreate,
  canUpdate,
  canCreateMovement,
  canViewMovements,
  canAllocateExpense,
  canDelete,
  canPrint,
  setup
}) => {
  const searchParams = useSearchParams()
  const notificationHandoverId = searchParams.get('handover')
  const openedNotificationHandover = useRef(null)
  const [workspaceTab, setWorkspaceTab] = useState('items')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [statusId, setStatusId] = useState('')
  const [stockState, setStockState] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [data, setData] = useState(EMPTY_DATA)
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [viewingItem, setViewingItem] = useState(null)
  const [adjustTarget, setAdjustTarget] = useState(null)
  const [stockCountTarget, setStockCountTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [handoverOpen, setHandoverOpen] = useState(false)
  const [editingHandover, setEditingHandover] = useState(null)
  const [handoverRefreshKey, setHandoverRefreshKey] = useState(0)
  const [viewingHandover, setViewingHandover] = useState(null)
  const [printTarget, setPrintTarget] = useState(null)
  const [returnTarget, setReturnTarget] = useState(null)

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const loadData = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ locale, page: String(page + 1), limit: String(rowsPerPage) })

    if (search) params.set('search', search)
    if (categoryId) params.set('category_id', categoryId)
    if (statusId) params.set('status_id', statusId)
    if (stockState) params.set('stock_state', stockState)

    try {
      const response = await fetch(`/api/finance/inventory?${params}`, { cache: 'no-store' })
      const result = await response.json()

      if (response.ok && result.success) setData(result.data)
      else toast.error(result.error || dictionary.messages.loadFailed)
    } finally {
      setLoading(false)
    }
  }, [categoryId, dictionary.messages.loadFailed, locale, page, rowsPerPage, search, statusId, stockState])

  useEffect(() => {
    loadData()
  }, [loadData])

  const remove = async () => {
    if (!deleteTarget) return

    setDeleting(true)

    try {
      const response = await fetch(`/api/finance/inventory/${deleteTarget.id}?locale=${locale}`, { method: 'DELETE' })
      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.operationFailed)

      toast.success(result.message)
      setDeleteTarget(null)
      await loadData()
    } finally {
      setDeleting(false)
    }
  }

  const activeFilters = [searchInput.trim(), categoryId, statusId, stockState].filter(Boolean).length

  const openCreate = () => {
    setPage(0)
    setEditingItem(null)
    setFormOpen(true)
  }

  const getHandover = useCallback(async id => {
    try {
      const response = await fetch(`/api/finance/inventory/handovers/${id}?locale=${locale}`, { cache: 'no-store' })
      const result = await response.json()

      if (!response.ok || !result.success) {
        toast.error(result.error || dictionary.handover.messages.notFound)

        return null
      }

      return result.data
    } catch {
      toast.error(dictionary.handover.messages.loadFailed)

      return null
    }
  }, [dictionary.handover.messages.loadFailed, dictionary.handover.messages.notFound, locale])

  const viewHandover = useCallback(async id => {
    const handover = await getHandover(id)

    if (handover) setViewingHandover(handover)
  }, [getHandover])

  useEffect(() => {
    if (!notificationHandoverId || openedNotificationHandover.current === notificationHandoverId) return

    openedNotificationHandover.current = notificationHandoverId
    setWorkspaceTab('handovers')
    void viewHandover(notificationHandoverId)
  }, [notificationHandoverId, viewHandover])

  const printHandover = async id => {
    const handover = await getHandover(id)

    if (handover) setPrintTarget(handover)
  }

  const editHandover = async id => {
    const handover = await getHandover(id)

    if (handover) {
      setEditingHandover(handover)
      setHandoverOpen(true)
    }
  }

  const returnHandover = async id => {
    const handover = await getHandover(id)

    if (handover) setReturnTarget(handover)
  }

  const mutateHandover = async (id, method, body) => {
    const response = await fetch(
      `/api/finance/inventory/handovers/${id}${method === 'DELETE' ? `?locale=${locale}` : ''}`,
      {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined
      }
    )

    const result = await response.json()

    if (!response.ok || !result.success)
      return toast.error(result.error || dictionary.handover.messages.operationFailed)
    toast.success(result.message)
    setHandoverRefreshKey(value => value + 1)
    await loadData()
  }

  const workspaceTabs = (
    <Tabs
      value={workspaceTab}
      onChange={(_, value) => setWorkspaceTab(value)}
      variant='scrollable'
      className='border-be border-divider px-2 sm:px-4'
    >
      <Tab
        value='items'
        icon={<i className='tabler-package text-lg' />}
        iconPosition='start'
        label={dictionary.tabs.inventoryItems}
      />
      <Tab
        value='handovers'
        icon={<i className='tabler-file-certificate text-lg' />}
        iconPosition='start'
        label={dictionary.actions.assetHandovers}
      />
    </Tabs>
  )

  return (
    <div className='flex flex-col gap-4'>
      {workspaceTab === 'items' && (
        <>
          <InventoryStatsCards summary={data.summary} locale={locale} dictionary={dictionary} />
          <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
            {workspaceTabs}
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
                <TableFiltersPopover activeCount={activeFilters} locale={locale}>
                  <CustomTextField
                    select
                    label={dictionary.filters.category}
                    value={categoryId}
                    onChange={event => {
                      setCategoryId(event.target.value)
                      setPage(0)
                    }}
                  >
                    <MenuItem value=''>{dictionary.filters.allCategories}</MenuItem>
                    {data.options.categories.map(option => (
                      <MenuItem key={option.id} value={option.id}>
                        {option.label}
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
                  >
                    <MenuItem value=''>{dictionary.filters.allStatuses}</MenuItem>
                    {data.options.statuses.map(option => (
                      <MenuItem key={option.id} value={option.id}>
                        {dictionary.stockStatus[option.value] || option.label}
                      </MenuItem>
                    ))}
                  </CustomTextField>
                  <CustomTextField
                    select
                    label={dictionary.filters.stock}
                    value={stockState}
                    onChange={event => {
                      setStockState(event.target.value)
                      setPage(0)
                    }}
                  >
                    <MenuItem value=''>{dictionary.filters.allStock}</MenuItem>
                    {Object.entries(dictionary.stockStatus).map(([value, label]) => (
                      <MenuItem key={value} value={value}>
                        {label}
                      </MenuItem>
                    ))}
                  </CustomTextField>
                  {activeFilters > 0 && (
                    <Button
                      variant='tonal'
                      color='secondary'
                      onClick={() => {
                        setSearchInput('')
                        setSearch('')
                        setCategoryId('')
                        setStatusId('')
                        setStockState('')
                        setPage(0)
                      }}
                    >
                      {dictionary.filters.clear}
                    </Button>
                  )}
                </TableFiltersPopover>
                {canCreateMovement && (
                  <Button
                    variant='tonal'
                    color='primary'
                    disabled={loading}
                    startIcon={<i className='tabler-file-certificate' />}
                    onClick={() => setHandoverOpen(true)}
                  >
                    {dictionary.actions.assignAssets}
                  </Button>
                )}
                {canCreate && (
                  <Button
                    data-tour='primary-action-btn'
                    variant='contained'
                    disabled={loading}
                    startIcon={<i className='tabler-plus' />}
                    onClick={openCreate}
                  >
                    {dictionary.actions.add}
                  </Button>
                )}
              </div>
            </CardContent>
            <InventoryTable
              data={data}
              loading={loading}
              page={page}
              rowsPerPage={rowsPerPage}
              locale={locale}
              dictionary={dictionary}
              canCreate={canCreate}
              canUpdate={canUpdate}
              canCreateMovement={canCreateMovement}
              canDelete={canDelete}
              onPageChange={(_, value) => setPage(value)}
              onRowsPerPageChange={event => {
                setRowsPerPage(Number(event.target.value))
                setPage(0)
              }}
              onView={setViewingItem}
              onEdit={item => {
                setEditingItem(item)
                setFormOpen(true)
              }}
              onAdjust={setAdjustTarget}
              onStockCount={setStockCountTarget}
              onDelete={setDeleteTarget}
              onCreate={openCreate}
            />
          </Card>
        </>
      )}
      {workspaceTab === 'handovers' && (
        <AssetHandoversView
          locale={locale}
          dictionary={dictionary}
          canCreate={canCreateMovement}
          canPrint={canPrint}
          refreshKey={handoverRefreshKey}
          onCreate={() => setHandoverOpen(true)}
          onView={viewHandover}
          onPrint={printHandover}
          onEdit={editHandover}
          onDelete={id => mutateHandover(id, 'DELETE')}
          onApprove={id => mutateHandover(id, 'PATCH', { locale, action: 'approve' })}
          onReturn={returnHandover}
          tabs={workspaceTabs}
        />
      )}
      <InventoryFormDrawer
        open={formOpen}
        item={editingItem}
        options={data.options}
        locale={locale}
        dictionary={dictionary}
        onClose={() => {
          setFormOpen(false)
          setEditingItem(null)
        }}
        onSaved={loadData}
      />
      <InventoryDetailDialog
        open={Boolean(viewingItem)}
        item={viewingItem}
        locale={locale}
        dictionary={dictionary}
        canViewMovements={canViewMovements}
        canUpdate={canUpdate}
        onClose={() => setViewingItem(null)}
        onEdit={item => {
          setViewingItem(null)
          setEditingItem(item)
          setFormOpen(true)
        }}
      />
      <InventoryAdjustmentDialog
        open={Boolean(adjustTarget)}
        item={adjustTarget}
        options={data.options}
        locale={locale}
        dictionary={dictionary}
        canAllocateExpense={canAllocateExpense}
        onClose={() => setAdjustTarget(null)}
        onSaved={loadData}
      />
      <InventoryStockCountDialog
        open={Boolean(stockCountTarget)}
        item={stockCountTarget}
        options={data.options}
        locale={locale}
        dictionary={dictionary}
        canAllocateExpense={canAllocateExpense}
        onClose={() => setStockCountTarget(null)}
        onSaved={loadData}
      />
      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={dictionary.delete.title}
        description={dictionary.delete.description}
        itemName={deleteTarget?.name}
        confirmText={dictionary.actions.delete}
        cancelText={dictionary.actions.cancel}
        loading={deleting}
        onConfirm={remove}
        onClose={() => setDeleteTarget(null)}
      />
      <AssetHandoverDialog
        open={handoverOpen}
        handover={editingHandover}
        locale={locale}
        dictionary={dictionary}
        onClose={() => {
          setHandoverOpen(false)
          setEditingHandover(null)
        }}
        onCreated={async handover => {
          setHandoverOpen(false)
          setEditingHandover(null)
          setWorkspaceTab('handovers')
          setHandoverRefreshKey(value => value + 1)
          setPrintTarget(handover)
          await loadData()
        }}
      />
      <AssetHandoverDetailDialog
        open={Boolean(viewingHandover)}
        handover={viewingHandover}
        locale={locale}
        dictionary={dictionary}
        canPrint={canPrint}
        canManage={canCreateMovement}
        onClose={() => setViewingHandover(null)}
        onPrint={() => {
          setPrintTarget(viewingHandover)
          setViewingHandover(null)
        }}
        onReturn={() => {
          setReturnTarget(viewingHandover)
          setViewingHandover(null)
        }}
      />
      <AssetHandoverPrintModal
        open={Boolean(printTarget)}
        handover={printTarget}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setPrintTarget(null)}
      />
      <AssetHandoverReturnDialog
        open={Boolean(returnTarget)}
        handover={returnTarget}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setReturnTarget(null)}
        onReturned={async handover => {
          setReturnTarget(null)
          setHandoverRefreshKey(value => value + 1)
          await loadData()
          setViewingHandover(handover)
        }}
      />
    </div>
  )
}

export default InventoryManagementView
