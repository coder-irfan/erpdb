'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import SearchableSelect from '@/components/ui/SearchableSelect'

const STOCK_OUT_REASONS = ['ASSIGNED_TO_STAFF', 'CLIENT_PROJECT', 'INTERNAL_OFFICE_USE', 'DAMAGED_LOST_WRITTEN_OFF']

const interpolate = (message, values) =>
  Object.entries(values).reduce((result, [key, value]) => result.replace(`{${key}}`, String(value)), message)

const InventoryAdjustmentDialog = ({ open, item, options, locale, dictionary, canAllocateExpense, onClose, onSaved }) => {
  const [direction, setDirection] = useState('IN')
  const [quantity, setQuantity] = useState('1')
  const [sourceVendor, setSourceVendor] = useState('')
  const [reason, setReason] = useState('ASSIGNED_TO_STAFF')
  const [assignedStaffId, setAssignedStaffId] = useState('')
  const [projectId, setProjectId] = useState('')
  const [projects, setProjects] = useState([])
  const [loadingProjects, setLoadingProjects] = useState(false)
  const [notes, setNotes] = useState('')
  const [createExpenseAllocation, setCreateExpenseAllocation] = useState(false)
  const [expenseTypeId, setExpenseTypeId] = useState('')
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return

    setDirection('IN')
    setQuantity('1')
    setSourceVendor('')
    setReason('ASSIGNED_TO_STAFF')
    setAssignedStaffId('')
    setProjectId('')
    setProjects([])
    setNotes('')
    setCreateExpenseAllocation(false)
    setExpenseTypeId(options.expenseTypes?.find(option => option.is_default)?.id || options.expenseTypes?.[0]?.id || '')
    setError(null)
  }, [open, options.expenseTypes])

  const canAllocateForReason =
    direction === 'OUT' && ['CLIENT_PROJECT', 'INTERNAL_OFFICE_USE', 'DAMAGED_LOST_WRITTEN_OFF'].includes(reason)

  const canAllocate = Boolean(canAllocateExpense && canAllocateForReason)

  useEffect(() => {
    if (!open || direction !== 'OUT' || reason !== 'CLIENT_PROJECT' || projects.length) return

    const controller = new AbortController()

    const loadProjects = async () => {
      setLoadingProjects(true)

      try {
        const response = await fetch(`/api/finance/inventory/client-project-options?locale=${locale}`, {
          cache: 'no-store',
          signal: controller.signal
        })

        const result = await response.json()

        if (!response.ok || !result.success) {
          setError({ field: 'project', message: result.error || dictionary.adjust.projectLoadFailed })

          return
        }

        setProjects(result.data.projects || [])
      } catch (fetchError) {
        if (fetchError.name !== 'AbortError') {
          setError({ field: 'project', message: dictionary.adjust.projectLoadFailed })
        }
      } finally {
        if (!controller.signal.aborted) setLoadingProjects(false)
      }
    }

    loadProjects()

    return () => controller.abort()
  }, [dictionary.adjust.projectLoadFailed, direction, locale, open, projects.length, reason])

  const submit = async () => {
    const numericQuantity = Number(quantity)
    const currentStock = Number(item?.quantity_in_stock || 0)

    if (!/^[1-9]\d*$/.test(quantity) || !Number.isSafeInteger(numericQuantity)) {
      return setError({ field: 'quantity', message: dictionary.validation.adjustmentInvalid })
    }

    if (direction === 'OUT' && numericQuantity > currentStock) {
      return setError({
        field: 'quantity',
        message: interpolate(dictionary.messages.insufficientStock, { quantity: numericQuantity, currentStock })
      })
    }

    if (direction === 'OUT' && reason === 'ASSIGNED_TO_STAFF' && !assignedStaffId) {
      return setError({ field: 'staff', message: dictionary.adjust.staffRequired })
    }

    if (direction === 'OUT' && reason === 'CLIENT_PROJECT' && !projectId) {
      return setError({ field: 'project', message: dictionary.adjust.projectRequired })
    }

    if (createExpenseAllocation && !expenseTypeId) {
      return setError({ field: 'expenseType', message: dictionary.validation.expenseAllocationInvalid })
    }

    setSaving(true)

    try {
      const response = await fetch(`/api/finance/inventory/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          direction,
          quantity_delta: numericQuantity,
          source_vendor: direction === 'IN' ? sourceVendor : '',
          reason: direction === 'OUT' ? reason : '',
          assigned_staff_id: direction === 'OUT' && reason === 'ASSIGNED_TO_STAFF' ? assignedStaffId : '',
          project_id: direction === 'OUT' && reason === 'CLIENT_PROJECT' ? projectId : '',
          create_expense_allocation: createExpenseAllocation,
          expense_type_id: createExpenseAllocation ? expenseTypeId : '',
          notes,
          locale
        })
      })

      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.operationFailed)

      toast.success(result.message)
      onClose()
      await onSaved()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={saving ? undefined : onClose}
      fullWidth
      maxWidth='sm'
      PaperProps={{ className: 'form-dialog-paper w-[calc(100%-32px)] max-w-[500px]' }}
    >
      <DialogTitle>{dictionary.adjust.title}</DialogTitle>
      <DialogContent dividers className='form-dialog-grid grid grid-cols-12 gap-4 [&>*]:col-span-12'>
        <Typography color='text.secondary'>
          {interpolate(dictionary.adjust.description, { item: item?.name || '' })}
        </Typography>
        <div className='grid grid-cols-12 gap-3 rounded bg-actionHover p-3 [&>*]:col-span-12 sm:[&>*]:col-span-6'>
          <div>
            <Typography variant='caption' color='text.secondary'>
              {dictionary.fields.currentStock}
            </Typography>
            <Typography variant='h6'>{item?.quantity_in_stock || 0}</Typography>
          </div>
          <div>
            <Typography variant='caption' color='text.secondary'>
              {dictionary.adjust.resultingStock}
            </Typography>
            <Typography variant='h6'>
              {Math.max(
                0,
                Number(item?.quantity_in_stock || 0) + (direction === 'OUT' ? -1 : 1) * (Number(quantity) || 0)
              )}
            </Typography>
          </div>
        </div>
        <ToggleButtonGroup
          exclusive
          fullWidth
          value={direction}
          onChange={(_, value) => {
            if (value) {
              setDirection(value)
              if (value !== 'OUT') setCreateExpenseAllocation(false)
              setError(null)
            }
          }}
        >
          <ToggleButton value='IN'>
            <i className='tabler-package-import mie-2' />
            {dictionary.adjust.stockIn}
          </ToggleButton>
          <ToggleButton value='OUT'>
            <i className='tabler-package-export mie-2' />
            {dictionary.adjust.stockOut}
          </ToggleButton>
        </ToggleButtonGroup>
        <CustomTextField
          autoFocus
          type='text'
          label={dictionary.adjust.quantity}
          value={quantity}
          onChange={event => {
            if (event.target.value === '' || /^\d+$/.test(event.target.value)) {
              setQuantity(event.target.value)
              setError(null)
            }
          }}
          error={error?.field === 'quantity'}
          helperText={error?.field === 'quantity' ? error.message : ''}
          inputProps={{ inputMode: 'numeric', pattern: '[1-9][0-9]*' }}
        />
        {direction === 'IN' ? (
          <CustomTextField
            label={dictionary.adjust.vendor}
            value={sourceVendor}
            onChange={event => setSourceVendor(event.target.value)}
          />
        ) : (
          <>
            <CustomTextField
              select
              label={dictionary.adjust.reason}
              value={reason}
              onChange={event => {
                setReason(event.target.value)
                setAssignedStaffId('')
                setProjectId('')
                setCreateExpenseAllocation(false)
                setError(null)
              }}
            >
              {STOCK_OUT_REASONS.map(value => (
                <MenuItem key={value} value={value}>
                  {dictionary.adjust.reasons[value]}
                </MenuItem>
              ))}
            </CustomTextField>
            {reason === 'ASSIGNED_TO_STAFF' && (
              <SearchableSelect
                error={error?.field === 'staff'}
                getOptionLabel={staff => `${staff.full_name} · ${staff.position || dictionary.adjust.staff}`}
                helperText={error?.field === 'staff' ? error.message : ''}
                label={dictionary.adjust.assignedStaff}
                options={options.staff || []}
                value={assignedStaffId}
                onChange={value => {
                  setAssignedStaffId(value)
                  setError(null)
                }}
              />
            )}
            {reason === 'CLIENT_PROJECT' && (
              <SearchableSelect
                disabled={loadingProjects}
                error={error?.field === 'project'}
                getOptionLabel={project =>
                  `${project.client.company_name} · ${project.project_code} · ${project.title}`
                }
                helperText={error?.field === 'project' ? error.message : ''}
                label={dictionary.adjust.clientProject}
                loading={loadingProjects}
                loadingText={dictionary.adjust.loadingProjects}
                noOptionsText={dictionary.adjust.noProjects}
                options={projects}
                value={projectId}
                onChange={value => {
                  setProjectId(value)
                  setError(null)
                }}
              />
            )}
            {canAllocate && (
              <>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={createExpenseAllocation}
                      onChange={event => {
                        setCreateExpenseAllocation(event.target.checked)
                        setError(null)
                      }}
                    />
                  }
                  label={
                    reason === 'CLIENT_PROJECT'
                      ? dictionary.adjust.createProjectExpense
                      : dictionary.adjust.createCompanyExpense
                  }
                />
                {createExpenseAllocation && (
                  <SearchableSelect
                    error={error?.field === 'expenseType'}
                    getOptionLabel={option => option.label}
                    helperText={error?.field === 'expenseType' ? error.message : ''}
                    label={dictionary.adjust.expenseType}
                    options={options.expenseTypes || []}
                    required
                    value={expenseTypeId}
                    onChange={value => {
                      setExpenseTypeId(value)
                      setError(null)
                    }}
                  />
                )}
              </>
            )}
          </>
        )}
        <CustomTextField
          multiline
          minRows={3}
          label={direction === 'IN' ? dictionary.adjust.notesReference : dictionary.adjust.notes}
          value={notes}
          onChange={event => setNotes(event.target.value)}
        />
      </DialogContent>
      <DialogActions className='gap-2 p-5'>
        <Button variant='tonal' color='secondary' disabled={saving} onClick={onClose}>
          {dictionary.actions.cancel}
        </Button>
        <Button variant='contained' disabled={saving} onClick={submit}>
          <LoadingButtonContent loading={saving} loadingLabel={dictionary.actions.saving}>
            {dictionary.adjust.record}
          </LoadingButtonContent>
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default InventoryAdjustmentDialog
