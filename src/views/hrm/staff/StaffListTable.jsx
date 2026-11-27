'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { createColumnHelper, getCoreRowModel, useReactTable } from '@tanstack/react-table'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import QuickContact from '@/components/common/QuickContact'
import UserAvatar from '@/components/common/UserAvatar'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatCurrency } from '@/utils/formatCurrency'
import { formatStatusLabel } from '@/utils/formatStatusLabel'
import { deleteStaffAction, getStaffList, getStaffStats, updateStaffStatus } from '@/actions/hrm/staff'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import ContractFormDrawer from '@/views/contracts/ContractFormDrawer'

import StaffDetailModal from './StaffDetailModal'
import StaffDocumentsDialog from './StaffDocumentsDialog'
import StaffDrawer from './StaffDrawer'
import StaffStatsCards from './StaffStatsCards'

const columnHelper = createColumnHelper()
const STATUS_COLORS = { ACTIVE: 'success', INACTIVE: 'secondary', TERMINATED: 'error' }

const StaffListTable = ({
  initialResult,
  initialStats,
  initialError,
  canCreate,
  canUpdate,
  canChangeStatus,
  canDelete,
  canManageDocuments,
  canAssignContract,
  contractFormOptions,
  detailPermissions,
  baseCurrency,
  locale,
  dictionary,
  contractDictionary,
  contractFormDictionary
}) => {
  const [staff, setStaff] = useState(initialResult.staff)
  const [stats, setStats] = useState(initialStats)
  const [positions, setPositions] = useState(initialResult.positions || [])
  const [totalCount, setTotalCount] = useState(initialResult.totalCount)
  const [page, setPage] = useState(Math.max(0, initialResult.page - 1))
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [position, setPosition] = useState('')
  const [loading, setLoading] = useState(false)
  const [busyStaffId, setBusyStaffId] = useState(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editingStaff, setEditingStaff] = useState(null)
  const [detailStaffId, setDetailStaffId] = useState(null)
  const [pendingContractStaff, setPendingContractStaff] = useState(null)
  const [contractStaff, setContractStaff] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [documentStaff, setDocumentStaff] = useState(null)

  const activeContractStatusId = useMemo(
    () => contractFormOptions.options.CONTRACT_STATUS?.find(option => option.value === 'ACTIVE')?.id || '',
    [contractFormOptions.options.CONTRACT_STATUS]
  )

  const selectedStaffContractOptions = useMemo(() => {
    if (!contractStaff?.staff) return contractFormOptions

    return {
      ...contractFormOptions,
      staff: [
        ...(contractFormOptions.staff || []).filter(item => item.id !== contractStaff.staff.id),
        contractStaff.staff
      ]
    }
  }, [contractFormOptions, contractStaff])

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  useEffect(() => {
    let active = true

    const loadStaff = async () => {
      setLoading(true)

      try {
        const result = await getStaffList({
          page: page + 1,
          limit: rowsPerPage,
          search,
          status,
          position,
          locale
        })

        if (!active) return

        if (!result.success) {
          toast.error(result.error)

          return
        }

        setStaff(result.data.staff)
        setTotalCount(result.data.totalCount)
        setPositions(result.data.positions)
      } catch {
        if (active) toast.error(dictionary.messages.loadFailed)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadStaff()

    return () => {
      active = false
    }
  }, [dictionary.messages.loadFailed, locale, page, position, rowsPerPage, search, status])

  const refreshData = useCallback(async () => {
    setLoading(true)

    try {
      const [listResult, statsResult] = await Promise.all([
        getStaffList({ page: page + 1, limit: rowsPerPage, search, status, position, locale }),
        getStaffStats({ locale })
      ])

      if (listResult.success) {
        setStaff(listResult.data.staff)
        setTotalCount(listResult.data.totalCount)
        setPositions(listResult.data.positions)
      } else {
        toast.error(listResult.error)
      }

      if (statsResult.success) setStats(statsResult.data)
    } catch {
      toast.error(dictionary.messages.operationFailed)
    } finally {
      setLoading(false)
    }
  }, [dictionary.messages.operationFailed, locale, page, position, rowsPerPage, search, status])

  const openCreateDrawer = () => {
    setPage(0)
    setEditingStaff(null)
    setDrawerOpen(true)
  }

  const openEditDrawer = useCallback(selectedStaff => {
    setEditingStaff(selectedStaff)
    setDrawerOpen(true)
  }, [])

  const handleStatusChange = useCallback(
    async (staffId, nextStatus) => {
      setBusyStaffId(staffId)

      try {
        const result = await updateStaffStatus(staffId, nextStatus, { locale })

        if (!result.success) {
          toast.error(result.error)

          return result
        }

        toast.success(result.message)
        await refreshData()

        return result
      } catch {
        toast.error(dictionary.messages.operationFailed)

        return { success: false, error: dictionary.messages.operationFailed }
      } finally {
        setBusyStaffId(null)
      }
    },
    [dictionary.messages.operationFailed, locale, refreshData]
  )

  const deleteStaff = async () => {
    if (!deleteTarget) return { success: false }

    setDeleteLoading(true)

    try {
      const result = await deleteStaffAction(deleteTarget.id, { locale })

      if (!result.success) {
        toast.error(result.error || dictionary.messages.operationFailed)

        return result
      }

      toast.success(result.message)
      if (detailStaffId === deleteTarget.id) setDetailStaffId(null)
      setDeleteTarget(null)
      await refreshData()

      return result
    } catch {
      const error = dictionary.messages.operationFailed

      toast.error(error)

      return { success: false, error }
    } finally {
      setDeleteLoading(false)
    }
  }

  const columns = useMemo(
    () =>
      [
        columnHelper.accessor(row => row.full_name, {
          id: 'staff',
          header: dictionary.table.staff,
          cell: ({ row }) => {
            const employee = row.original

            return (
              <div className='flex min-is-0 items-center gap-3'>
                <UserAvatar user={{ ...employee, image: employee.user?.image }} size={40} />
                <div className='flex min-is-0 flex-col'>
                  <Typography color='text.primary' className='truncate font-medium'>
                    {employee.full_name}
                  </Typography>
                  <Typography variant='body2' color='text.secondary' className='truncate'>
                    <QuickContact table email={employee.email}>
                      {employee.email}
                    </QuickContact>
                  </Typography>
                </div>
              </div>
            )
          }
        }),
        columnHelper.accessor('position', { header: dictionary.table.position }),
        columnHelper.accessor('phone', {
          header: dictionary.table.phone,
          cell: info => (
            <QuickContact table phone={info.getValue()}>
              {info.getValue()}
            </QuickContact>
          )
        }),
        (detailPermissions.salary || detailPermissions.compensation) &&
          columnHelper.accessor('salary', {
            header: dictionary.table.salary,
            cell: info => {
              const staff = info.row.original

              if (detailPermissions.compensation && staff.compensation_type === 'PROJECT_ONLY') {
                return (
                  <div>
                    {staff.project_pay_type === 'PERCENTAGE' ? (
                      <Typography className='font-medium'>{staff.project_pay_value}%</Typography>
                    ) : (
                      <DualCurrencyAmount
                        amount={staff.project_pay_value}
                        currency={staff.salary_currency || baseCurrency}
                        exchangeRate={staff.salary_exchange_rate}
                        locale={locale}
                      />
                    )}
                    <Typography variant='caption' color='text.secondary'>
                      {dictionary.fields.perProject}
                    </Typography>
                  </div>
                )
              }

              return detailPermissions.salary ? (
                <DualCurrencyAmount
                  amount={info.getValue()}
                  amountBase={staff.amount_base}
                  currency={staff.salary_currency || baseCurrency}
                  exchangeRate={staff.salary_exchange_rate}
                  locale={locale}
                />
              ) : null
            }
          }),
        columnHelper.accessor('status', {
          header: dictionary.table.status,
          cell: info => (
            <Chip
              size='small'
              variant='tonal'
              color={STATUS_COLORS[info.getValue()] || 'default'}
              label={formatStatusLabel(info.getValue(), dictionary.status[info.getValue()])}
            />
          )
        }),
        columnHelper.display({
          id: 'actions',
          header: dictionary.table.actions,
          cell: ({ row }) => {
            const employee = row.original

            return (
              <EntityActionsMenu
                locale={locale}
                actions={[
                  { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => setDetailStaffId(employee.id) },
                  canUpdate && {
                    label: dictionary.actions.edit,
                    icon: 'tabler-edit',
                    onClick: () => openEditDrawer(employee)
                  },
                  canManageDocuments && {
                    label: dictionary.documents.action,
                    icon: 'tabler-paperclip',
                    onClick: () => setDocumentStaff(employee)
                  },
                  canDelete &&
                    employee.can_delete && {
                      label: dictionary.actions.delete || 'Delete',
                      icon: 'tabler-trash',
                      color: 'error',
                      onClick: () => setDeleteTarget(employee)
                    }
                ]}
                statusOptions={
                  canChangeStatus
                    ? ['ACTIVE', 'INACTIVE', 'TERMINATED'].map(statusValue => ({
                        id: statusValue,
                        label: dictionary.status[statusValue]
                      }))
                    : []
                }
                currentStatus={employee.status}
                statusDisabled={busyStaffId === employee.id}
                changeStatusLabel={dictionary.actions.changeStatus}
                moreActionsLabel={dictionary.table.actions}
                onStatusChange={statusValue => handleStatusChange(employee.id, statusValue)}
              />
            )
          }
        })
      ].filter(Boolean),
    [
      baseCurrency,
      busyStaffId,
      canChangeStatus,
      canDelete,
      canManageDocuments,
      canUpdate,
      detailPermissions,
      dictionary,
      handleStatusChange,
      locale,
      openEditDrawer
    ]
  )

  const table = useReactTable({
    data: staff,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    pageCount: Math.max(1, Math.ceil(totalCount / rowsPerPage))
  })

  return (
    <div className='flex flex-col md:gap-4 gap-2'>
      <StaffStatsCards stats={stats} dictionary={dictionary} />

      {initialError && <Alert severity='error'>{initialError}</Alert>}

      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <CardContent>
          <div className='flex flex-wrap items-center justify-between gap-4'>
            <CustomTextField
              value={searchInput}
              onChange={event => setSearchInput(event.target.value)}
              label={dictionary.filters.search}
              placeholder={dictionary.filters.searchPlaceholder}
              className='is-full sm:is-[300px]'
              slotProps={{ input: { startAdornment: <i className='tabler-search text-textSecondary' /> } }}
            />
            <div className='grid is-full grid-cols-2 gap-2 sm:flex sm:is-auto sm:flex-wrap sm:gap-3 sm:justify-end'>
              <TableFiltersPopover
                activeCount={Number(Boolean(searchInput.trim())) + Number(Boolean(status)) + Number(Boolean(position))}
                locale={locale}
                onReset={() => {
                  setSearchInput('')
                  setSearch('')
                  setStatus('')
                  setPosition('')
                  setPage(0)
                }}
              >
                <CustomTextField
                  select
                  value={status}
                  onChange={event => {
                    setStatus(event.target.value)
                    setPage(0)
                  }}
                  label={dictionary.filters.status}
                  className='is-full'
                  slotProps={{
                    select: {
                      displayEmpty: true,
                      renderValue: selected => (selected ? dictionary.status[selected] : dictionary.filters.allStatuses)
                    }
                  }}
                >
                  <MenuItem value=''>{dictionary.filters.allStatuses}</MenuItem>
                  {['ACTIVE', 'INACTIVE', 'TERMINATED'].map(statusValue => (
                    <MenuItem key={statusValue} value={statusValue}>
                      {dictionary.status[statusValue]}
                    </MenuItem>
                  ))}
                </CustomTextField>
                <CustomTextField
                  select
                  value={position}
                  onChange={event => {
                    setPosition(event.target.value)
                    setPage(0)
                  }}
                  label={dictionary.filters.position}
                  className='is-full'
                  slotProps={{
                    select: {
                      displayEmpty: true,
                      renderValue: selected => selected || dictionary.filters.allPositions
                    }
                  }}
                >
                  <MenuItem value=''>{dictionary.filters.allPositions}</MenuItem>
                  {positions.map(positionValue => (
                    <MenuItem key={positionValue} value={positionValue}>
                      {positionValue}
                    </MenuItem>
                  ))}
                </CustomTextField>
              </TableFiltersPopover>
              {canCreate && (
                <Button
                  data-tour='primary-action-btn'
                  variant='contained'
                  startIcon={<i className='tabler-user-plus' />}
                  onClick={openCreateDrawer}
                  className='is-full sm:is-auto'
                >
                  {dictionary.actions.add}
                </Button>
              )}
            </div>
          </div>
        </CardContent>

        <ResponsiveDataTable
          mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
          table={table}
          loading={loading}
          onPrimaryClick={employee => setDetailStaffId(employee.id)}
          primaryColumnId='staff'
          statusColumnId='status'
          actionsColumnId='actions'
          emptyState={{
            icon: 'tabler-users-plus',
            title: dictionary.table.noResultsTitle,
            description: dictionary.table.noResultsDescription,
            actionLabel: canCreate ? dictionary.actions.addFirst : null,
            onAction: canCreate ? openCreateDrawer : null
          }}
        />

        <DashboardTablePagination
          count={totalCount}
          page={page}
          rowsPerPage={rowsPerPage}
          rowsPerPageOptions={[10, 25, 50]}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
          rowsPerPageLabel={dictionary.table.rowsPerPage}
          ofLabel={dictionary.table.of}
        />
      </Card>

      <StaffDrawer
        open={drawerOpen}
        staff={editingStaff}
        locale={locale}
        dictionary={dictionary}
        baseCurrency={baseCurrency}
        onClose={() => setDrawerOpen(false)}
        onSaved={refreshData}
      />

      <StaffDocumentsDialog
        open={Boolean(documentStaff)}
        staff={documentStaff}
        locale={locale}
        dictionary={dictionary.documents}
        canManage={canManageDocuments}
        onClose={() => setDocumentStaff(null)}
      />

      <StaffDetailModal
        open={Boolean(detailStaffId)}
        staffId={detailStaffId}
        locale={locale}
        dictionary={dictionary}
        contractDictionary={contractDictionary}
        detailPermissions={{
          ...detailPermissions,
          assignContracts: canAssignContract,
          manageDocuments: canManageDocuments
        }}
        canDelete={canDelete}
        onDelete={employee => setDeleteTarget(employee)}
        onAssignContract={employee => {
          setPendingContractStaff({ staff: employee, mode: 'create' })
          setDetailStaffId(null)
        }}
        onRehire={employee => {
          setPendingContractStaff({ staff: employee, mode: 'rehire' })
          setDetailStaffId(null)
        }}
        onExited={() => {
          if (!pendingContractStaff) return

          setContractStaff(pendingContractStaff)
          setPendingContractStaff(null)
        }}
        onClose={() => setDetailStaffId(null)}
      />
      <ContractFormDrawer
        open={Boolean(contractStaff)}
        contract={null}
        formOptions={selectedStaffContractOptions}
        locale={locale}
        dictionary={contractFormDictionary}
        contractContext='HRM'
        initialValues={{
          staff_id: contractStaff?.staff.id || '',
          ...(contractStaff?.mode === 'rehire' && { status_id: activeContractStatusId })
        }}
        drawerTitle={contractStaff?.mode === 'rehire' ? dictionary.details.rehire : null}
        onClose={() => setContractStaff(null)}
        onSaved={refreshData}
      />
      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={dictionary.delete.title}
        description={dictionary.delete.description}
        itemName={deleteTarget?.full_name}
        confirmText={dictionary.actions.delete || 'Delete'}
        cancelText={dictionary.actions.cancel}
        loading={deleteLoading}
        onConfirm={deleteStaff}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  )
}

export default StaffListTable
