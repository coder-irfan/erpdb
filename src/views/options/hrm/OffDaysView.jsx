'use client'

import { useCallback, useEffect, useState } from 'react'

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
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { createOffDay, deleteOffDay, getOffDays, updateOffDay } from '@/actions/offDaysActions'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'

import tableStyles from '@core/styles/table.module.css'

const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

const EMPTY_FORM = {
  name_en: '',
  name_fa: '',
  name_ps: '',
  start_date: '',
  end_date: '',
  type: 'PAID',
  description: '',
  is_active: true
}

const formatDate = (value, locale) =>
  new Intl.DateTimeFormat(localeMap[locale] || 'en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(`${value}T00:00:00.000Z`)
  )

const durationDays = record => {
  const start = new Date(`${record.start_date}T00:00:00.000Z`)
  const end = new Date(`${record.end_date}T00:00:00.000Z`)

  return Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1
}

const OffDaysView = ({ initialResult, initialError, canManage, locale, dictionary }) => {
  const [records, setRecords] = useState(initialResult.records)
  const [totalCount, setTotalCount] = useState(initialResult.totalCount)
  const [activeCount, setActiveCount] = useState(initialResult.activeCount || 0)
  const [page, setPage] = useState(Math.max(0, initialResult.page - 1))
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [deactivateTarget, setDeactivateTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const refresh = useCallback(async () => {
    setLoading(true)

    try {
      const result = await getOffDays({ page: page + 1, limit: rowsPerPage, search, status, locale })

      if (!result.success) {
        toast.error(result.error)

        return
      }

      setRecords(result.data.records)
      setTotalCount(result.data.totalCount)
      setActiveCount(result.data.activeCount)
    } catch {
      toast.error(dictionary.messages.loadFailed)
    } finally {
      setLoading(false)
    }
  }, [dictionary.messages.loadFailed, locale, page, rowsPerPage, search, status])

  useEffect(() => {
    refresh()
  }, [page, refresh, rowsPerPage, search, status])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setErrors({})
    setFormOpen(true)
  }

  const openEdit = record => {
    setEditing(record)
    setForm({
      name_en: record.name_en,
      name_fa: record.name_fa,
      name_ps: record.name_ps,
      start_date: record.start_date,
      end_date: record.end_date,
      type: record.type,
      description: record.description,
      is_active: record.is_active
    })
    setErrors({})
    setFormOpen(true)
  }

  const closeForm = () => {
    if (!saving) setFormOpen(false)
  }

  const updateField = (field, value) => {
    setForm(current => {
      const next = { ...current, [field]: value }

      if (field === 'start_date' && value && (!next.end_date || next.end_date < value)) next.end_date = value

      return next
    })
    setErrors(current => ({ ...current, [field]: '' }))
  }

  const validate = () => {
    const next = {}

    if (!form.name_en.trim()) next.name_en = dictionary.validation.required
    if (!form.name_fa.trim()) next.name_fa = dictionary.validation.required
    if (!form.name_ps.trim()) next.name_ps = dictionary.validation.required
    if (!form.start_date) next.start_date = dictionary.validation.dateInvalid
    if (!form.end_date) next.end_date = dictionary.validation.dateInvalid

    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      next.end_date = dictionary.validation.endBeforeStart
    }

    setErrors(next)

    return Object.keys(next).length === 0
  }

  const submit = async () => {
    if (!validate()) return

    setSaving(true)

    try {
      const payload = { ...form, locale }
      const result = editing ? await updateOffDay(editing.id, payload) : await createOffDay(payload)

      if (!result.success) {
        toast.error(result.error)

        return
      }

      toast.success(result.message)
      setFormOpen(false)
      await refresh()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    } finally {
      setSaving(false)
    }
  }

  const changeStatus = async record => {
    setBusyId(record.id)

    try {
      const result = await updateOffDay(record.id, { ...record, is_active: !record.is_active, locale })

      if (!result.success) {
        toast.error(result.error)

        return result
      }

      toast.success(result.message)
      setDeactivateTarget(null)
      await refresh()

      return result
    } catch {
      toast.error(dictionary.messages.operationFailed)

      return { success: false, error: dictionary.messages.operationFailed }
    } finally {
      setBusyId(null)
    }
  }

  const remove = async () => {
    if (!deleteTarget) return false

    setBusyId(deleteTarget.id)

    try {
      const result = await deleteOffDay(deleteTarget.id, { locale })

      if (!result.success) return result

      toast.success(result.message)
      setDeleteTarget(null)
      await refresh()

      return result
    } finally {
      setBusyId(null)
    }
  }

  const rangeLabel = record =>
    record.start_date === record.end_date
      ? formatDate(record.start_date, locale)
      : `${formatDate(record.start_date, locale)} – ${formatDate(record.end_date, locale)}`

  const renderActions = record => (
    <EntityActionsMenu
      actions={[
        canManage && {
          label: dictionary.actions.edit,
          icon: 'tabler-edit',
          disabled: busyId === record.id,
          onClick: () => openEdit(record)
        },
        canManage && {
          label: record.is_active ? dictionary.actions.deactivate : dictionary.actions.activate,
          icon: record.is_active ? 'tabler-toggle-right' : 'tabler-toggle-left',
          disabled: busyId === record.id,
          onClick: () => (record.is_active ? setDeactivateTarget(record) : changeStatus(record))
        },
        canManage && {
          label: dictionary.actions.delete,
          icon: 'tabler-trash',
          color: 'error',
          disabled: busyId === record.id,
          onClick: () => setDeleteTarget(record)
        }
      ]}
      moreActionsLabel={dictionary.table.actions}
    />
  )

  return (
    <div className='grid grid-cols-1 gap-6'>
      {initialError && <Alert severity='error'>{initialError}</Alert>}

      <Card className='border border-divider/70 shadow-sm'>
        <CardContent className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
          <div className='flex items-center gap-4'>
            <span className='flex size-12 shrink-0 items-center justify-center rounded-lg bg-primaryLighter text-primary'>
              <i className='tabler-calendar-week text-2xl' />
            </span>
            <div>
              <Typography variant='h5'>{dictionary.weekly.title}</Typography>
              <Typography color='text.secondary'>{dictionary.weekly.description}</Typography>
            </div>
          </div>
          <Chip
            variant='tonal'
            color='primary'
            icon={<i className='tabler-calendar-off' />}
            label={dictionary.weekly.friday}
          />
        </CardContent>
      </Card>

      <Card className='border border-divider/70 shadow-sm'>
        <CardContent className='flex flex-col gap-4 border-be border-divider sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <div className='flex items-center gap-2'>
              <Typography variant='h5'>{dictionary.title}</Typography>
              <Chip
                size='small'
                variant='tonal'
                color='info'
                label={dictionary.activeCount.replace('{count}', activeCount)}
              />
            </div>
            <Typography color='text.secondary'>{dictionary.description}</Typography>
          </div>
          {canManage && (
            <Button variant='contained' startIcon={<i className='tabler-plus' />} onClick={openCreate}>
              {dictionary.actions.add}
            </Button>
          )}
        </CardContent>

        <CardContent className='flex flex-wrap items-center justify-between gap-3 border-be border-divider'>
          <CustomTextField
            className='is-full sm:max-is-[320px]'
            label={dictionary.filters.search}
            placeholder={dictionary.filters.searchPlaceholder}
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            slotProps={{ input: { startAdornment: <i className='tabler-search text-textSecondary' /> } }}
          />
          <TableFiltersPopover
            activeCount={Number(Boolean(status))}
            locale={locale}
            onReset={() => {
              setStatus('')
              setPage(0)
            }}
          >
            <CustomTextField
              select
              fullWidth
              label={dictionary.filters.status}
              value={status}
              onChange={event => {
                setStatus(event.target.value)
                setPage(0)
              }}
            >
              <MenuItem value=''>{dictionary.filters.all}</MenuItem>
              <MenuItem value='active'>{dictionary.status.active}</MenuItem>
              <MenuItem value='inactive'>{dictionary.status.inactive}</MenuItem>
            </CustomTextField>
          </TableFiltersPopover>
        </CardContent>

        <ResponsiveDataTable
          mobileRows={records}
          loading={loading}
          getMobileRowId={record => record.id}
          renderMobilePrimary={record => (
            <div className='min-is-0'>
              <Typography className='truncate font-medium' color='text.primary'>
                {record.name}
              </Typography>
              <Typography variant='body2' color='text.secondary'>
                {rangeLabel(record)}
              </Typography>
            </div>
          )}
          renderMobileStatus={record => (
            <Chip
              size='small'
              variant='tonal'
              color={record.is_active ? 'success' : 'secondary'}
              label={record.is_active ? dictionary.status.active : dictionary.status.inactive}
            />
          )}
          renderMobileActions={renderActions}
          mobileMetadata={[
            {
              id: 'duration',
              label: dictionary.table.duration,
              render: record => dictionary.duration.replace('{count}', durationDays(record))
            },
            { id: 'type', label: dictionary.table.type, render: record => dictionary.type[record.type] }
          ]}
          emptyState={{
            icon: 'tabler-calendar-off',
            title: dictionary.empty.title,
            description: dictionary.empty.description,
            actionLabel: canManage ? dictionary.actions.add : undefined,
            onAction: canManage ? openCreate : undefined
          }}
        >
          <div className='overflow-x-auto'>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th>{dictionary.table.name}</th>
                  <th>{dictionary.table.dateRange}</th>
                  <th>{dictionary.table.duration}</th>
                  <th>{dictionary.table.type}</th>
                  <th>{dictionary.table.status}</th>
                  <th className='text-end'>{dictionary.table.actions}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableSkeletonRows columns={6} />
                ) : records.length === 0 ? (
                  <TableEmptyStateRow
                    colSpan={6}
                    icon='tabler-calendar-off'
                    title={dictionary.empty.title}
                    description={dictionary.empty.description}
                    actionLabel={canManage ? dictionary.actions.add : undefined}
                    onAction={canManage ? openCreate : undefined}
                  />
                ) : (
                  records.map(record => (
                    <tr key={record.id}>
                      <td>
                        <Typography className='font-medium' color='text.primary'>
                          {record.name}
                        </Typography>
                        {record.description && (
                          <Typography variant='body2' color='text.secondary' className='max-is-[280px] truncate'>
                            {record.description}
                          </Typography>
                        )}
                      </td>
                      <td>{rangeLabel(record)}</td>
                      <td>{dictionary.duration.replace('{count}', durationDays(record))}</td>
                      <td>
                        <Chip
                          size='small'
                          variant='tonal'
                          color={record.type === 'PAID' ? 'primary' : 'warning'}
                          label={dictionary.type[record.type]}
                        />
                      </td>
                      <td>
                        <Chip
                          size='small'
                          variant='tonal'
                          color={record.is_active ? 'success' : 'secondary'}
                          label={record.is_active ? dictionary.status.active : dictionary.status.inactive}
                        />
                      </td>
                      <td className='text-end'>{renderActions(record)}</td>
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
          onPageChange={(_, nextPage) => setPage(nextPage)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
        />
      </Card>

      <Dialog
        open={formOpen}
        onClose={closeForm}
        fullWidth
        maxWidth='md'
        PaperProps={{ className: 'form-dialog-paper' }}
      >
        <DialogTitle>{editing ? dictionary.form.editTitle : dictionary.form.addTitle}</DialogTitle>
        <DialogContent dividers className='form-dialog-grid grid grid-cols-1 gap-4 sm:grid-cols-2'>
          <CustomTextField
            fullWidth
            required
            label={dictionary.form.nameEn}
            value={form.name_en}
            error={Boolean(errors.name_en)}
            helperText={errors.name_en}
            disabled={saving}
            onChange={event => updateField('name_en', event.target.value)}
          />
          <CustomTextField
            fullWidth
            required
            label={dictionary.form.nameFa}
            value={form.name_fa}
            error={Boolean(errors.name_fa)}
            helperText={errors.name_fa}
            disabled={saving}
            onChange={event => updateField('name_fa', event.target.value)}
          />
          <CustomTextField
            fullWidth
            required
            label={dictionary.form.namePs}
            value={form.name_ps}
            error={Boolean(errors.name_ps)}
            helperText={errors.name_ps}
            disabled={saving}
            onChange={event => updateField('name_ps', event.target.value)}
          />
          <CustomTextField
            select
            fullWidth
            label={dictionary.form.type}
            value={form.type}
            disabled={saving}
            onChange={event => updateField('type', event.target.value)}
          >
            <MenuItem value='PAID'>{dictionary.type.PAID}</MenuItem>
            <MenuItem value='UNPAID'>{dictionary.type.UNPAID}</MenuItem>
          </CustomTextField>
          <CustomDatePicker
            required
            locale={locale}
            label={dictionary.form.startDate}
            value={form.start_date}
            error={Boolean(errors.start_date)}
            helperText={errors.start_date}
            disabled={saving}
            onChange={value => updateField('start_date', value)}
          />
          <CustomDatePicker
            required
            locale={locale}
            label={dictionary.form.endDate}
            value={form.end_date}
            minDate={form.start_date || undefined}
            error={Boolean(errors.end_date)}
            helperText={errors.end_date}
            disabled={saving}
            onChange={value => updateField('end_date', value)}
          />
          <CustomTextField
            className='sm:col-span-2'
            fullWidth
            multiline
            minRows={3}
            label={dictionary.form.description}
            value={form.description}
            disabled={saving}
            onChange={event => updateField('description', event.target.value)}
          />
          <Alert severity='info' className='sm:col-span-2'>
            {dictionary.form.payrollNotice}
          </Alert>
        </DialogContent>
        <DialogActions className='p-5'>
          <Button variant='tonal' color='secondary' disabled={saving} onClick={closeForm}>
            {dictionary.actions.cancel}
          </Button>
          <Button variant='contained' disabled={saving} onClick={submit}>
            <LoadingButtonContent loading={saving} loadingLabel={dictionary.actions.saving}>
              {editing ? dictionary.actions.save : dictionary.actions.create}
            </LoadingButtonContent>
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmationDeleteModal
        open={Boolean(deactivateTarget)}
        color='warning'
        title={dictionary.confirm.deactivateTitle}
        description={dictionary.confirm.deactivateDescription}
        itemName={deactivateTarget?.name}
        confirmText={dictionary.actions.deactivate}
        cancelText={dictionary.actions.cancel}
        locale={locale}
        loading={busyId === deactivateTarget?.id}
        onConfirm={() => changeStatus(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
      />

      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={dictionary.confirm.deleteTitle}
        description={dictionary.confirm.deleteDescription}
        itemName={deleteTarget?.name}
        confirmText={dictionary.actions.delete}
        cancelText={dictionary.actions.cancel}
        locale={locale}
        loading={busyId === deleteTarget?.id}
        onConfirm={remove}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  )
}

export default OffDaysView
