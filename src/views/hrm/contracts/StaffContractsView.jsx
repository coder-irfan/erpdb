'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import dynamic from 'next/dynamic'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import Skeleton from '@mui/material/Skeleton'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import {
  deleteStaffContract,
  getStaffContractById,
  getStaffContracts,
  updateStaffContractStatus
} from '@/actions/hrm/contracts'
import UserAvatar from '@/components/common/UserAvatar'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableDateRange from '@/components/table/TableDateRange'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'
import NativeDateTimeInput from '@/components/inputs/NativeDateTimeInput'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatDisplayDate } from '@/utils/afghanDate'
import { formatCurrency } from '@/utils/formatCurrency'
import { formatStatusLabel } from '@/utils/formatStatusLabel'
import { EMPTY_TABLE_CELL, formatTableCellValue } from '@/libs/tableCell'
import { canTransitionStaffContractStatus } from '@/data/contracts'

import StaffContractDetailDialog from './StaffContractDetailDialog'
import ContractFormDrawer from '@/views/contracts/ContractFormDrawer'
import StaffContractStatsCards from './StaffContractStatsCards'

import tableStyles from '@core/styles/table.module.css'

const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

const ContractPrintModal = dynamic(() => import('./ContractPrintModal'), { ssr: false })

const STATUS_COLORS = {
  ACTIVE: 'success',
  DRAFT: 'secondary',
  EXPIRED: 'warning',
  TERMINATED: 'error',
  CANCELLED: 'secondary'
}

const formatDate = (value, locale) => (value ? formatDisplayDate(value, locale) : EMPTY_TABLE_CELL)

const getPeriodTooltip = (contract, labels) => {
  const duration = contract.duration_label || labels.openEnded

  if (contract.remaining_days === null || contract.remaining_days === undefined)
    return `${labels.durationLabel}: ${duration}`

  const remaining =
    contract.remaining_days < 0
      ? labels.daysExpired.replace('{count}', Math.abs(contract.remaining_days))
      : contract.remaining_days === 0
        ? labels.dueToday
        : labels.daysRemaining.replace('{count}', contract.remaining_days)

  return `${labels.durationLabel}: ${duration} · ${remaining}`
}

const StaffContractsView = ({
  initialResult,
  initialError,
  formOptions,
  canWrite,
  canDelete,
  locale,
  dictionary,
  contractDictionary
}) => {
  const [contracts, setContracts] = useState(initialResult.contracts)
  const [totalCount, setTotalCount] = useState(initialResult.totalCount)

  const [summary, setSummary] = useState(
    initialResult.summary || { current: 0, upcoming: 0, expired: 0, expiringSoon: 0 }
  )

  const [page, setPage] = useState(Math.max(0, initialResult.page - 1))
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusId, setStatusId] = useState('')
  const [contractTypeId, setContractTypeId] = useState('')
  const [period, setPeriod] = useState('current')
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editingContract, setEditingContract] = useState(null)
  const [rehireContract, setRehireContract] = useState(null)
  const [renewalContract, setRenewalContract] = useState(null)
  const [viewingContract, setViewingContract] = useState(null)
  const [printingContract, setPrintingContract] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [terminationTarget, setTerminationTarget] = useState(null)
  const [terminationDate, setTerminationDate] = useState(new Date().toISOString().slice(0, 10))
  const [terminationReason, setTerminationReason] = useState('')
  const [isHydrated, setIsHydrated] = useState(false)

  const currencyCode = formOptions.setup.currency_code || 'AFN'
  const filterContractTypes = useMemo(() => formOptions.contractTypes || [], [formOptions.contractTypes])

  const activeContractStatusId = useMemo(
    () => formOptions.statuses.find(status => status.value === 'ACTIVE')?.id || '',
    [formOptions.statuses]
  )

  const draftContractStatusId = useMemo(
    () => formOptions.statuses.find(status => status.value === 'DRAFT')?.id || activeContractStatusId,
    [activeContractStatusId, formOptions.statuses]
  )

  const drawerFormOptions = useMemo(() => {
    const sourceContract = rehireContract || renewalContract

    if (!sourceContract?.staff) return formOptions

    return {
      ...formOptions,
      staff: [...(formOptions.staff || []).filter(item => item.id !== sourceContract.staff.id), sourceContract.staff]
    }
  }, [formOptions, rehireContract, renewalContract])

  const newContractInitialValues = useMemo(() => {
    const sourceContract = rehireContract || renewalContract

    if (!sourceContract) return null

    const renewalStartDate = renewalContract ? new Date(renewalContract.end_date) : new Date()

    if (renewalContract) renewalStartDate.setUTCDate(renewalStartDate.getUTCDate() + 1)

    return {
      ...(renewalContract && { previous_contract_id: renewalContract.id }),
      staff_id: sourceContract.staff_id,
      contract_type_id: sourceContract.contract_type_id,
      template_id: sourceContract.template_id,
      contract_duration: sourceContract.duration_id,
      legal_clause_ids: sourceContract.legal_clause_ids || [],
      start_date: renewalStartDate.toISOString().slice(0, 10),
      end_date: '',
      status_id: renewalContract ? draftContractStatusId : activeContractStatusId,
      probation_days: sourceContract.probation_days,
      notice_period_days: sourceContract.notice_period_days,
      annual_leave_days: sourceContract.annual_leave_days,
      compensation_type: sourceContract.compensation_type,
      base_salary: sourceContract.base_salary,
      salary_currency: sourceContract.salary_currency,
      salary_exchange_rate: sourceContract.salary_exchange_rate,
      project_pay_type: sourceContract.project_pay_type,
      project_pay_value: sourceContract.project_pay_value,
      project_pay_trigger: sourceContract.project_pay_trigger
    }
  }, [activeContractStatusId, draftContractStatusId, rehireContract, renewalContract])

  const renderContractPeriod = contract => (
    <Tooltip title={getPeriodTooltip(contract, dictionary.table)} arrow placement='top'>
      <div className='inline-flex cursor-help flex-col items-start gap-2'>
        <TableDateRange
          start={formatDate(contract.start_date, locale)}
          end={formatDate(contract.end_date, locale)}
          className='text-sm'
        />
        {contract.remaining_days !== null && contract.remaining_days !== undefined && contract.remaining_days <= 31 && (
          <Chip
            size='small'
            variant='tonal'
            color={contract.remaining_days <= 7 ? 'error' : 'warning'}
            label={
              contract.remaining_days < 0
                ? dictionary.table.daysExpired.replace('{count}', Math.abs(contract.remaining_days))
                : contract.remaining_days === 0
                  ? dictionary.table.dueToday
                  : dictionary.table.daysRemaining.replace('{count}', contract.remaining_days)
            }
          />
        )}
      </div>
    </Tooltip>
  )

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const refreshData = useCallback(async () => {
    setLoading(true)

    try {
      const result = await getStaffContracts({
        page: page + 1,
        limit: rowsPerPage,
        search,
        statusId,
        contractTypeId,
        period,
        locale
      })

      if (!result.success) {
        toast.error(result.error)

        return result
      }

      setContracts(result.data.contracts)
      setTotalCount(result.data.totalCount)
      setSummary(result.data.summary)
    } catch {
      toast.error(dictionary.messages.loadFailed)
    } finally {
      setLoading(false)
    }
  }, [contractTypeId, dictionary.messages.loadFailed, locale, page, period, rowsPerPage, search, statusId])

  useEffect(() => {
    refreshData()
  }, [refreshData])

  useEffect(() => {
    setIsHydrated(true)
  }, [])

  const openCreate = () => {
    setPage(0)
    setEditingContract(null)
    setRehireContract(null)
    setRenewalContract(null)
    setDrawerOpen(true)
  }

  const openEdit = contract => {
    setViewingContract(null)
    setRehireContract(null)
    setRenewalContract(null)
    setEditingContract(contract)
    setDrawerOpen(true)
  }

  const openRehire = contract => {
    setViewingContract(null)
    setEditingContract(null)
    setRenewalContract(null)
    setRehireContract(contract)
    setDrawerOpen(true)
  }

  const openRenewal = contract => {
    setViewingContract(null)
    setEditingContract(null)
    setRehireContract(null)
    setRenewalContract(contract)
    setDrawerOpen(true)
  }

  const openRelatedContract = async contractId => {
    const loadedContract = contracts.find(contract => contract.id === contractId)

    if (loadedContract) {
      setViewingContract(loadedContract)

      return
    }

    try {
      const result = await getStaffContractById(contractId, { locale })

      if (result.success) setViewingContract(result.data.contract)
      else toast.error(result.error)
    } catch {
      toast.error(dictionary.messages.loadFailed)
    }
  }

  const closeDrawer = () => {
    setDrawerOpen(false)
    setEditingContract(null)
    setRehireContract(null)
    setRenewalContract(null)
  }

  const handleSaved = contract => {
    setContracts(current => {
      const exists = current.some(item => item.id === contract.id)

      return exists ? current.map(item => (item.id === contract.id ? contract : item)) : [contract, ...current]
    })

    if (!contracts.some(item => item.id === contract.id)) setTotalCount(current => current + 1)
    void refreshData()
  }

  const executeStatusChange = async (contract, nextStatusId, transitionPayload = {}) => {
    if (nextStatusId === contract.status_id) return

    setBusyId(contract.id)

    try {
      const result = await updateStaffContractStatus(contract.id, nextStatusId, { locale, ...transitionPayload })

      if (!result.success) {
        toast.error(result.error)

        return
      }

      setContracts(current => current.map(item => (item.id === contract.id ? result.data : item)))
      setTerminationTarget(null)
      setTerminationReason('')
      await refreshData()
      toast.success(result.message)

      return result
    } catch {
      toast.error(dictionary.messages.operationFailed)

      return { success: false, error: dictionary.messages.operationFailed }
    } finally {
      setBusyId(null)
    }
  }

  const handleStatusChange = (contract, nextStatusId) => {
    if (nextStatusId === contract.status_id) return

    const nextStatus = formOptions.statuses.find(status => status.id === nextStatusId)

    if (nextStatus?.value === 'TERMINATED') {
      setTerminationTarget({ contract, nextStatusId })
      setTerminationDate(new Date().toISOString().slice(0, 10))
      setTerminationReason('')

      return
    }

    return executeStatusChange(contract, nextStatusId)
  }

  const deleteDraftContract = async () => {
    if (!deleteTarget) return { success: false }

    setDeleteLoading(true)

    try {
      const result = await deleteStaffContract(deleteTarget.id, { locale })

      if (!result.success) {
        toast.error(result.error || dictionary.messages.operationFailed)

        return result
      }

      if (viewingContract?.id === deleteTarget.id) setViewingContract(null)

      setDeleteTarget(null)
      await refreshData()
      toast.success(result.message)

      return result
    } catch {
      const error = dictionary.messages.operationFailed

      toast.error(error)

      return { success: false, error }
    } finally {
      setDeleteLoading(false)
    }
  }

  const renderContractActions = contract => (
    <EntityActionsMenu
      locale={locale}
      actions={[
        { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => setViewingContract(contract) },
        {
          label: dictionary.actions.print,
          icon: 'tabler-printer',
          onClick: () => setPrintingContract(contract)
        },
        canWrite &&
          ['ACTIVE', 'EXPIRED'].includes(contract.status.value) &&
          contract.end_date && {
            label: dictionary.actions.renewContract,
            icon: 'tabler-refresh',
            onClick: () => openRenewal(contract)
          },
        canWrite &&
          contract.status.value === 'TERMINATED' && {
            label: dictionary.actions.rehire,
            icon: 'tabler-user-plus',
            onClick: () => openRehire(contract)
          },
        canWrite &&
          contract.status.value === 'DRAFT' && {
            label: dictionary.actions.edit,
            icon: 'tabler-edit',
            onClick: () => openEdit(contract)
          },
        canDelete &&
          contract.status.value === 'DRAFT' && {
            label: dictionary.actions.delete,
            icon: 'tabler-trash',
            color: 'error',
            onClick: () => setDeleteTarget(contract)
          }
      ]}
      statusOptions={
        canWrite
          ? formOptions.statuses
              .filter(status => canTransitionStaffContractStatus(contract.status.value, status.value))
              .map(status => ({
                ...status,
                skipConfirmation: status.value === 'TERMINATED',
                label: dictionary.status[status.value] || status.label
              }))
          : []
      }
      currentStatus={contract.status_id}
      statusDisabled={busyId === contract.id}
      changeStatusLabel={dictionary.actions.changeStatus}
      moreActionsLabel={dictionary.table.actions}
      onStatusChange={nextStatusId => handleStatusChange(contract, nextStatusId)}
    />
  )

  const tableEmptyState =
    period === 'upcoming'
      ? { title: dictionary.table.emptyUpcomingTitle, description: dictionary.table.emptyUpcomingDescription }
      : period === 'expired'
        ? { title: dictionary.table.emptyExpiredTitle, description: dictionary.table.emptyExpiredDescription }
        : { title: dictionary.table.emptyTitle, description: dictionary.table.emptyDescription }

  if (!isHydrated)
    return (
      <div className='flex flex-col gap-4'>
        <StaffContractStatsCards summary={summary} dictionary={dictionary.stats} />
        <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
          <CardContent className='flex flex-col gap-4 p-4 sm:p-6'>
            <div className='flex flex-wrap items-center justify-between gap-4'>
              <Skeleton animation='wave' variant='rounded' width={190} height={42} />
              <Skeleton animation='wave' variant='rounded' width={132} height={42} />
            </div>
            <Skeleton animation='wave' variant='rounded' height={42} />
            <div className='overflow-hidden rounded-xl border border-divider/70'>
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} animation='wave' className='m-3 block sm:m-4' variant='rounded' height={42} />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    )

  return (
    <div className='flex flex-col md:gap-4 gap-2'>
      <StaffContractStatsCards summary={summary} dictionary={dictionary.stats} />
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <Tabs
          value={period}
          onChange={(_, nextPeriod) => {
            setPeriod(nextPeriod)
            setPage(0)
          }}
          variant='scrollable'
          scrollButtons='auto'
          className='border-be border-divider'
        >
          <Tab value='current' label={dictionary.tabs.current} />
          <Tab value='upcoming' label={dictionary.tabs.upcoming} />
          <Tab value='expired' label={dictionary.tabs.expired} />
        </Tabs>
        <CardContent className='flex flex-wrap items-center justify-between gap-4'>
          <CustomTextField
            className='is-full sm:max-is-[320px]'
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            label={dictionary.filters.search}
            placeholder={dictionary.filters.searchPlaceholder}
            slotProps={{ input: { startAdornment: <i className='tabler-search text-textSecondary' /> } }}
          />
          <div className='grid is-full grid-cols-2 gap-2 sm:flex sm:is-auto sm:flex-wrap sm:gap-3 sm:justify-end'>
            <TableFiltersPopover
              activeCount={
                Number(Boolean(searchInput.trim())) + Number(Boolean(statusId)) + Number(Boolean(contractTypeId))
              }
              locale={locale}
              onReset={() => {
                setSearchInput('')
                setSearch('')
                setStatusId('')
                setContractTypeId('')
                setPage(0)
              }}
            >
              <CustomTextField
                select
                className='is-full'
                value={statusId}
                label={dictionary.filters.status}
                slotProps={{
                  select: {
                    displayEmpty: true,
                    renderValue: selectedId => {
                      const selected = formOptions.statuses.find(status => status.id === selectedId)

                      return selected
                        ? dictionary.status[selected.value] || selected.label
                        : dictionary.filters.allStatuses
                    }
                  }
                }}
                onChange={event => {
                  setStatusId(event.target.value)
                  setPage(0)
                }}
              >
                <MenuItem value=''>{dictionary.filters.allStatuses}</MenuItem>
                {formOptions.statuses.map(status => (
                  <MenuItem key={status.id} value={status.id}>
                    {formatStatusLabel(status.value, dictionary.status[status.value] || status.label)}
                  </MenuItem>
                ))}
              </CustomTextField>
              <CustomTextField
                select
                className='is-full'
                value={contractTypeId}
                label={dictionary.filters.contractType}
                slotProps={{
                  select: {
                    displayEmpty: true,
                    renderValue: selectedId =>
                      filterContractTypes.find(type => type.id === selectedId)?.label ||
                      dictionary.filters.allContractTypes
                  }
                }}
                onChange={event => {
                  setContractTypeId(event.target.value)
                  setPage(0)
                }}
              >
                <MenuItem value=''>{dictionary.filters.allContractTypes}</MenuItem>
                {filterContractTypes.map(type => (
                  <MenuItem key={type.id} value={type.id}>
                    {type.label}
                  </MenuItem>
                ))}
              </CustomTextField>
            </TableFiltersPopover>
            {canWrite && (
              <Button
                data-tour='primary-action-btn'
                variant='contained'
                startIcon={<i className='tabler-plus' />}
                onClick={openCreate}
              >
                {dictionary.actions.add}
              </Button>
            )}
          </div>
        </CardContent>
        {initialError && <Alert severity='error'>{initialError}</Alert>}
        <ResponsiveDataTable
          mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
          mobileRows={contracts}
          loading={loading}
          getMobileRowId={contract => contract.id}
          renderMobilePrimary={contract => (
            <div className='flex min-is-0 items-center gap-3'>
              <UserAvatar user={contract.staff} size={40} />
              <div className='min-is-0'>
                <Typography className='font-semibold' color='primary.main'>
                  {contract.contract_number}
                </Typography>
                <Typography variant='body2' color='text.secondary'>
                  {contract.staff.full_name}
                </Typography>
                <Typography variant='caption' color='text.secondary'>
                  {formatTableCellValue(contract.staff?.position)}
                </Typography>
              </div>
            </div>
          )}
          renderMobileStatus={contract => (
            <Chip
              size='small'
              variant='tonal'
              color={STATUS_COLORS[contract.status.value] || 'default'}
              label={formatStatusLabel(
                contract.status.value,
                dictionary.status[contract.status.value] || contract.status.label
              )}
            />
          )}
          renderMobileActions={renderContractActions}
          mobileMetadata={[
            { id: 'type', label: dictionary.table.contractType, render: contract => contract.contract_type.label },
            {
              id: 'salary',
              label: dictionary.table.salary,
              render: contract => (
                <DualCurrencyAmount
                  amount={contract.base_salary}
                  currency={contract.salary_currency || currencyCode}
                  exchangeRate={contract.salary_exchange_rate}
                  locale={locale}
                  className='font-bold'
                />
              )
            },
            {
              id: 'period',
              label: dictionary.table.period,
              render: renderContractPeriod
            }
          ]}
          emptyState={{
            icon: 'tabler-file-certificate',
            title: tableEmptyState.title,
            description: tableEmptyState.description,
            actionLabel: canWrite && period === 'current' ? dictionary.actions.addFirst : undefined,
            onAction: canWrite && period === 'current' ? openCreate : undefined
          }}
          onPrimaryClick={contract => setViewingContract(contract)}
        >
          <div className='no-scrollbar overflow-x-auto scroll-smooth'>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th>{dictionary.table.contractNumber}</th>
                  <th>{dictionary.table.staff}</th>
                  <th>{dictionary.table.contractType}</th>
                  <th>{dictionary.table.salary}</th>
                  <th>{dictionary.table.period}</th>
                  <th>{dictionary.table.status}</th>
                  <th className='text-end'>{dictionary.table.actions}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableSkeletonRows columns={7} />
                ) : contracts.length === 0 ? (
                  <TableEmptyStateRow
                    colSpan={7}
                    icon='tabler-file-certificate'
                    title={tableEmptyState.title}
                    description={tableEmptyState.description}
                    actionLabel={canWrite && period === 'current' ? dictionary.actions.addFirst : undefined}
                    onAction={canWrite && period === 'current' ? openCreate : undefined}
                  />
                ) : (
                  contracts.map(contract => (
                    <tr key={contract.id}>
                      <td className='cursor-pointer' onClick={() => setViewingContract(contract)}>
                        <div className='flex min-is-[170px] items-center gap-3'>
                          <span className='flex size-9 shrink-0 items-center justify-center rounded-full bg-primaryLighter text-primary'>
                            <i className='tabler-file-certificate text-xl' />
                          </span>
                          <Typography className='font-semibold' color='primary.main'>
                            {contract.contract_number}
                          </Typography>
                        </div>
                      </td>
                      <td>
                        <div className='flex min-is-[190px] items-center gap-3'>
                          <UserAvatar user={contract.staff} size={40} />
                          <div className='min-is-0'>
                            <Typography color='text.primary' className='truncate'>
                              {contract.staff.full_name}
                            </Typography>
                            <Typography variant='body2' color='text.secondary' className='truncate'>
                              {formatTableCellValue(contract.staff?.position)}
                            </Typography>
                          </div>
                        </div>
                      </td>
                      <td>{contract.contract_type.label}</td>
                      <td>
                        <DualCurrencyAmount
                          amount={contract.base_salary}
                          currency={contract.salary_currency || currencyCode}
                          exchangeRate={contract.salary_exchange_rate}
                          locale={locale}
                          className='font-bold'
                        />
                      </td>
                      <td className='whitespace-nowrap'>{renderContractPeriod(contract)}</td>
                      <td>
                        <Chip
                          size='small'
                          variant='tonal'
                          color={STATUS_COLORS[contract.status.value] || 'default'}
                          label={formatStatusLabel(
                            contract.status.value,
                            dictionary.status[contract.status.value] || contract.status.label
                          )}
                        />
                      </td>
                      <td className='text-end'>{renderContractActions(contract)}</td>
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
          rowsPerPageLabel={dictionary.table.rowsPerPage}
          ofLabel={dictionary.table.of}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
        />
      </Card>

      <ContractFormDrawer
        open={drawerOpen}
        contract={editingContract}
        formOptions={drawerFormOptions}
        locale={locale}
        dictionary={{
          ...contractDictionary,
          messages: {
            ...contractDictionary.messages,
            terminatedTermsLocked: dictionary.messages.terminatedTermsLocked
          }
        }}
        contractContext='HRM'
        initialValues={newContractInitialValues}
        drawerTitle={
          rehireContract ? dictionary.actions.rehire : renewalContract ? dictionary.actions.renewContract : null
        }
        onClose={closeDrawer}
        onSaved={handleSaved}
      />
      <StaffContractDetailDialog
        open={Boolean(viewingContract)}
        contract={viewingContract}
        locale={locale}
        dictionary={{ ...dictionary, currencyCode }}
        onClose={() => setViewingContract(null)}
        onEdit={canWrite && viewingContract?.status?.value === 'DRAFT' ? openEdit : undefined}
        onViewRelated={openRelatedContract}
      />
      <ContractPrintModal
        open={Boolean(printingContract)}
        contract={printingContract}
        setup={formOptions.setup}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setPrintingContract(null)}
      />
      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={dictionary.delete.title}
        description={dictionary.delete.description}
        itemName={deleteTarget?.contract_number}
        confirmText={dictionary.actions.delete}
        cancelText={dictionary.actions.cancel}
        locale={locale}
        loading={deleteLoading}
        onConfirm={deleteDraftContract}
        onClose={() => setDeleteTarget(null)}
      />
      <Dialog
        open={Boolean(terminationTarget)}
        onClose={busyId ? undefined : () => setTerminationTarget(null)}
        fullWidth
        maxWidth='xs'
        PaperProps={{ className: 'form-dialog-paper' }}
      >
        <DialogTitle>{dictionary.termination.title}</DialogTitle>
        <DialogContent className='form-dialog-grid grid grid-cols-12 gap-4 pt-2'>
          <Typography color='text.secondary'>{dictionary.termination.description}</Typography>
          <NativeDateTimeInput
            locale={locale}
            label={dictionary.fields.terminationDate}
            value={terminationDate}
            onChange={event => setTerminationDate(event.target.value)}
            className='form-field-pair'
          />
          <CustomTextField
            label={dictionary.fields.terminationReason}
            value={terminationReason}
            onChange={event => setTerminationReason(event.target.value)}
            className='form-field-full'
          />
        </DialogContent>
        <DialogActions>
          <Button
            color='secondary'
            variant='tonal'
            onClick={() => setTerminationTarget(null)}
            disabled={Boolean(busyId)}
          >
            {dictionary.actions.cancel}
          </Button>
          <Button
            color='error'
            variant='contained'
            disabled={!terminationDate || !terminationReason.trim() || Boolean(busyId)}
            onClick={() =>
              executeStatusChange(terminationTarget.contract, terminationTarget.nextStatusId, {
                termination_date: terminationDate,
                termination_reason: terminationReason
              })
            }
          >
            <LoadingButtonContent
              loading={busyId === terminationTarget?.contract.id}
              loadingLabel={dictionary.actions.saving}
            >
              {dictionary.termination.confirm}
            </LoadingButtonContent>
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

export default StaffContractsView
