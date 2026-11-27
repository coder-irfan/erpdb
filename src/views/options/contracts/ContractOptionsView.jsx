'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Switch from '@mui/material/Switch'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import {
  createOption,
  deleteOption,
  getOptionsListPaginated,
  toggleOptionStatus,
  updateOption
} from '@/actions/options'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import OptionDeactivationConfirmationModal from '@/components/options/OptionDeactivationConfirmationModal'
import { isSystemStatusCategory } from '@/data/systemStatuses'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatContractDuration } from '@/utils/contractDuration'

import tableStyles from '@core/styles/table.module.css'

const ClauseEditorButton = ({ label, icon, active = false, disabled = false, onClick }) => (
  <Tooltip title={label}>
    <span>
      <IconButton
        type='button'
        size='small'
        color={active ? 'primary' : 'default'}
        disabled={disabled}
        aria-label={label}
        onClick={onClick}
      >
        <i className={icon} />
      </IconButton>
    </span>
  </Tooltip>
)

const LegalClauseEditor = ({ value, disabled, labels, onChange }) => {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, codeBlock: false })],
    content: value || '',
    editable: !disabled,
    editorProps: {
      attributes: {
        class:
          'min-bs-[180px] px-4 py-3 text-textPrimary outline-none [&_p]:my-2 [&_blockquote]:my-3 [&_blockquote]:border-is-4 [&_blockquote]:border-divider [&_blockquote]:pis-3 [&_ol]:list-decimal [&_ol]:pis-6 [&_ul]:list-disc [&_ul]:pis-6'
      }
    },
    onUpdate: ({ editor: activeEditor }) => onChange(activeEditor.isEmpty ? '' : activeEditor.getHTML())
  })

  useEffect(() => {
    editor?.setEditable(!disabled)
  }, [disabled, editor])

  useEffect(() => {
    if (!editor) return

    const currentValue = editor.isEmpty ? '' : editor.getHTML()

    if (currentValue !== (value || '')) editor.commands.setContent(value || '', { emitUpdate: false })
  }, [editor, value])

  const editorDisabled = disabled || !editor

  return (
    <div className='overflow-hidden rounded border border-divider transition-colors focus-within:border-primary'>
      <div className='flex items-center gap-1 border-be border-divider bg-actionHover p-2'>
        <ClauseEditorButton
          label={labels.bold}
          icon='tabler-bold'
          active={editor?.isActive('bold')}
          disabled={editorDisabled}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        />
        <ClauseEditorButton
          label={labels.italic}
          icon='tabler-italic'
          active={editor?.isActive('italic')}
          disabled={editorDisabled}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        />
        <ClauseEditorButton
          label={labels.bulletList}
          icon='tabler-list'
          active={editor?.isActive('bulletList')}
          disabled={editorDisabled}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        />
        <ClauseEditorButton
          label={labels.orderedList}
          icon='tabler-list-numbers'
          active={editor?.isActive('orderedList')}
          disabled={editorDisabled}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        />
        <ClauseEditorButton
          label={labels.blockquote}
          icon='tabler-blockquote'
          active={editor?.isActive('blockquote')}
          disabled={editorDisabled}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        />
        <ClauseEditorButton
          label={labels.undo}
          icon='tabler-arrow-back-up'
          disabled={editorDisabled || !editor?.can().chain().focus().undo().run()}
          onClick={() => editor?.chain().focus().undo().run()}
        />
        <ClauseEditorButton
          label={labels.redo}
          icon='tabler-arrow-forward-up'
          disabled={editorDisabled || !editor?.can().chain().focus().redo().run()}
          onClick={() => editor?.chain().focus().redo().run()}
        />
      </div>
      <EditorContent editor={editor} />
    </div>
  )
}

const OptionDescription = ({ option, mobile = false }) => {
  if (!option.description) return <span>-</span>
  if (option.category !== 'CONTRACT_CLAUSE') return <span>{option.description}</span>

  return (
    <div
      className={`${mobile ? 'line-clamp-2' : 'max-is-[420px] line-clamp-2'} text-sm text-textSecondary [&_ol]:list-decimal [&_ol]:pis-5 [&_ul]:list-disc [&_ul]:pis-5`}
      dangerouslySetInnerHTML={{ __html: option.description }}
    />
  )
}

const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

const durationFormLabels = locale => {
  if (locale === 'fa') {
    return {
      amount: 'مقدار',
      unit: 'واحد',
      day: 'روز',
      month: 'ماه',
      year: 'سال',
      notes: 'یادداشت (اختیاری)',
      help: 'مدت قرارداد را تعیین کنید.',
      invalid: 'یک عدد صحیح وارد کنید و روز، ماه یا سال را انتخاب کنید.'
    }
  }

  if (locale === 'ps') {
    return {
      amount: 'شمېر',
      unit: 'واحد',
      day: 'ورځ',
      month: 'میاشت',
      year: 'کال',
      notes: 'یادونه (اختیاري)',
      help: 'د قرارداد موده وټاکئ.',
      invalid: 'یوه بشپړه شمېره دننه کړئ او ورځ، میاشت یا کال وټاکئ.'
    }
  }

  return {
    amount: 'Amount',
    unit: 'Unit',
    day: 'Day',
    month: 'Month',
    year: 'Year',
    notes: 'Notes (optional)',
    help: 'Choose how long the contract lasts.',
    invalid: 'Enter a whole number and choose Day, Month, or Year.'
  }
}

const formatDate = (value, locale) =>
  new Intl.DateTimeFormat(localeMap[locale] || 'en-US', { dateStyle: 'medium' }).format(new Date(value))

export const CONTRACT_OPTION_SECTIONS = [
  { category: 'CONTRACT_DURATION', key: 'durations', icon: 'tabler-calendar-time' },
  { category: 'CONTRACT_CLAUSE', key: 'clauses', icon: 'tabler-file-text' }
]

export const INVOICE_OPTION_SECTIONS = [
  { category: 'PAYMENT_METHOD', key: 'paymentMethods', icon: 'tabler-credit-card' }
]

const ContractOptionsView = ({
  initialData,
  canWrite,
  canDelete,
  locale,
  dictionary,
  managementDictionary,
  sections = CONTRACT_OPTION_SECTIONS
}) => {
  const [data, setData] = useState(initialData)
  const [formCategory, setFormCategory] = useState(null)
  const [editingOption, setEditingOption] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deactivationTarget, setDeactivationTarget] = useState(null)
  const [viewingClause, setViewingClause] = useState(null)
  const [name, setName] = useState('')
  const [durationAmount, setDurationAmount] = useState('')
  const [durationUnit, setDurationUnit] = useState('')
  const [description, setDescription] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [nameError, setNameError] = useState('')
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const refreshCategory = async category => {
    const result = await getOptionsListPaginated({ category, page: 1, limit: 100, locale })

    if (!result.success) return toast.error(result.error)
    setData(current => ({ ...current, [category]: result.data.options }))
  }

  const resetForm = () => {
    setFormCategory(null)
    setEditingOption(null)
    setName('')
    setDurationAmount('')
    setDurationUnit('')
    setDescription('')
    setIsActive(true)
    setNameError('')
  }

  const openCreate = category => {
    resetForm()
    setFormCategory(category)
  }

  const openEdit = option => {
    setFormCategory(option.category)
    setEditingOption(option)
    setName(option.name || '')
    setDurationAmount(option.duration_amount ? String(option.duration_amount) : '')
    setDurationUnit(option.duration_unit || '')
    setDescription(option.description || '')
    setIsActive(option.is_active ?? true)
    setNameError('')
  }

  const submit = async () => {
    const isDuration = formCategory === 'CONTRACT_DURATION'
    const labels = durationFormLabels(locale)

    if (isDuration && (!/^[1-9]\d*$/.test(durationAmount) || !durationUnit)) {
      setNameError(labels.invalid)

      return
    }

    if (!isDuration && !name.trim()) return setNameError(managementDictionary.validation.required)

    setLoading(true)

    try {
      const payload = {
        name,
        description,
        category: formCategory,
        is_active: isActive,
        duration_amount: isDuration ? durationAmount : '',
        duration_unit: isDuration ? durationUnit : '',
        locale
      }

      const result = editingOption ? await updateOption(editingOption.id, payload) : await createOption(payload)

      if (!result.success) {
        if (result.code === 'INVALID_CONTRACT_DURATION') setNameError(result.error || labels.invalid)
        else toast.error(result.error)

        return
      }

      toast.success(result.message)
      await refreshCategory(formCategory)
      resetForm()
    } catch {
      toast.error(managementDictionary.messages.operationFailed)
    } finally {
      setLoading(false)
    }
  }

  const toggle = async (option, confirmInUse = false) => {
    setBusyId(option.id)

    try {
      const result = await toggleOptionStatus(option.id, !option.is_active, { locale, confirmInUse })

      if (!result.success) {
        if (result.code === 'OPTION_IN_USE_CONFIRMATION_REQUIRED') {
          setDeactivationTarget({ ...option, usageCount: result.usageCount || result.data?.usageCount || 0 })

          return result
        }

        toast.error(result.error)

        return result
      }

      toast.success(result.message)
      if (confirmInUse) setDeactivationTarget(null)
      await refreshCategory(option.category)

      return result
    } catch {
      toast.error(managementDictionary.messages.operationFailed)

      return { success: false, error: managementDictionary.messages.operationFailed }
    } finally {
      setBusyId(null)
    }
  }

  const remove = async () => {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)

    try {
      const result = await deleteOption(deleteTarget.id, { locale })

      if (!result.success) return toast.error(result.error)
      toast.success(result.message)
      await refreshCategory(deleteTarget.category)
      setDeleteTarget(null)
    } finally {
      setBusyId(null)
    }
  }

  const renderActions = option => (
    <EntityActionsMenu
      actions={[
        option.category === 'CONTRACT_CLAUSE' && {
          label: dictionary.common.viewDetails || 'View Details',
          icon: 'tabler-eye',
          onClick: () => setViewingClause(option)
        },
        canWrite &&
          !isSystemStatusCategory(option.category) && {
            label: managementDictionary.common.edit,
            icon: 'tabler-edit',
            disabled: busyId === option.id,
            onClick: () => openEdit(option)
          },
        canWrite &&
          !isSystemStatusCategory(option.category) && {
            label: option.is_active ? dictionary.common.deactivate : dictionary.common.activate,
            icon: option.is_active ? 'tabler-toggle-right' : 'tabler-toggle-left',
            disabled: busyId === option.id,
            onClick: () => toggle(option)
          },
        canDelete &&
          !isSystemStatusCategory(option.category) && {
            label: managementDictionary.common.delete,
            icon: 'tabler-trash',
            color: 'error',
            disabled: busyId === option.id,
            onClick: () => setDeleteTarget(option)
          }
      ]}
      moreActionsLabel={dictionary.common.actions}
    />
  )

  const displayName = option =>
    option.category === 'CONTRACT_DURATION' ? formatContractDuration(option, option.name, locale) : option.name

  return (
    <div className='grid grid-cols-1 gap-6'>
      {sections.map(section => (
        <Card key={section.category} className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
          <div className='flex items-center justify-between gap-4 p-5'>
            <div className='flex items-center gap-3'>
              <span className='flex size-10 items-center justify-center rounded bg-primaryLighter text-primary'>
                <i className={`${section.icon} text-2xl`} />
              </span>
              <div>
                <Typography variant='h6'>{dictionary[section.key].title}</Typography>
                <Typography variant='caption' color='text.secondary'>
                  {dictionary[section.key].description}
                </Typography>
              </div>
            </div>
            {canWrite && !isSystemStatusCategory(section.category) && (
              <Button
                variant='contained'
                className='options-primary-action'
                startIcon={<i className='tabler-plus' />}
                onClick={() => openCreate(section.category)}
              >
                {dictionary.common.create}
              </Button>
            )}
          </div>
          <ResponsiveDataTable
            mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
            mobileRows={data[section.category]}
            getMobileRowId={option => option.id}
            renderMobilePrimary={option => (
              <div className='min-is-0'>
                <Typography className='truncate font-medium' color='text.primary'>
                  {displayName(option)}
                </Typography>
                <OptionDescription option={option} mobile />
              </div>
            )}
            renderMobileStatus={option => (
              <Chip
                size='small'
                variant='tonal'
                color={option.is_active ? 'success' : 'secondary'}
                label={option.is_active ? dictionary.common.active : dictionary.common.inactive}
              />
            )}
            renderMobileActions={renderActions}
            mobileMetadata={[
              {
                id: 'created',
                label: managementDictionary.common.createdDate,
                render: option => formatDate(option.created_at, locale)
              }
            ]}
            emptyState={{
              icon: section.icon,
              title: dictionary.common.empty,
              actionLabel: canWrite ? dictionary.common.create : undefined,
              onAction: canWrite ? () => openCreate(section.category) : undefined
            }}
          >
            <div className='no-scrollbar overflow-x-auto'>
              <table className={tableStyles.table}>
                <thead>
                  <tr>
                    <th>{dictionary.common.name}</th>
                    <th>{dictionary.common.description}</th>
                    <th>{dictionary.common.status}</th>
                    <th title={managementDictionary.common.createdDate}>{managementDictionary.common.createdDate}</th>
                    <th className='text-end'>{dictionary.common.actions}</th>
                  </tr>
                </thead>
                <tbody>
                  {data[section.category].length === 0 ? (
                    <TableEmptyStateRow
                      colSpan={5}
                      icon={section.icon}
                      title={dictionary.common.empty}
                      actionLabel={canWrite ? dictionary.common.create : null}
                      onAction={canWrite ? () => openCreate(section.category) : null}
                    />
                  ) : (
                    data[section.category].map(option => (
                      <tr key={option.id}>
                        <td>
                          <Typography className='font-medium' color='text.primary'>
                            {displayName(option)}
                          </Typography>
                        </td>
                        <td>
                          <OptionDescription option={option} />
                        </td>
                        <td>
                          <Chip
                            size='small'
                            variant='tonal'
                            color={option.is_active ? 'success' : 'secondary'}
                            label={option.is_active ? dictionary.common.active : dictionary.common.inactive}
                          />
                        </td>
                        <td>{formatDate(option.created_at, locale)}</td>
                        <td className='text-end'>{renderActions(option)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </ResponsiveDataTable>
        </Card>
      ))}

      <Dialog
        open={Boolean(formCategory)}
        onClose={loading ? undefined : resetForm}
        fullWidth
        maxWidth={formCategory === 'CONTRACT_CLAUSE' ? 'md' : 'sm'}
        PaperProps={{
          className:
            formCategory === 'CONTRACT_CLAUSE'
              ? 'form-dialog-paper options-form-surface'
              : 'form-dialog-paper options-compact-form'
        }}
      >
        <DialogTitle className='flex items-center justify-between gap-4'>
          <span>{editingOption ? dictionary.common.edit : dictionary.common.add}</span>
          <IconButton onClick={resetForm} disabled={loading} aria-label={managementDictionary.common.close}>
            <i className='tabler-x' />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers className='form-dialog-grid grid grid-cols-12 gap-4'>
          {formCategory === 'CONTRACT_DURATION' ? (
            <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
              <CustomTextField
                autoFocus
                fullWidth
                required
                type='number'
                label={durationFormLabels(locale).amount}
                value={durationAmount}
                onChange={event => {
                  setDurationAmount(event.target.value)
                  if (event.target.value.trim() && durationUnit) setNameError('')
                }}
                error={Boolean(nameError)}
                helperText={nameError || durationFormLabels(locale).help}
                disabled={loading}
                inputProps={{ min: 1, step: 1 }}
              />
              <CustomTextField
                select
                fullWidth
                required
                label={durationFormLabels(locale).unit}
                value={durationUnit}
                onChange={event => {
                  setDurationUnit(event.target.value)
                  if (durationAmount && event.target.value) setNameError('')
                }}
                disabled={loading}
              >
                <MenuItem value='DAY'>{durationFormLabels(locale).day}</MenuItem>
                <MenuItem value='MONTH'>{durationFormLabels(locale).month}</MenuItem>
                <MenuItem value='YEAR'>{durationFormLabels(locale).year}</MenuItem>
              </CustomTextField>
            </div>
          ) : (
            <CustomTextField
              fullWidth
              label={dictionary.common.name}
              value={name}
              onChange={event => {
                setName(event.target.value)
                if (event.target.value.trim()) setNameError('')
              }}
              error={Boolean(nameError)}
              helperText={nameError}
              disabled={loading}
            />
          )}
          {formCategory === 'CONTRACT_CLAUSE' ? (
            <div>
              <Typography variant='body2' className='mb-2 font-medium'>
                {dictionary.common.description}
              </Typography>
              <LegalClauseEditor
                value={description}
                disabled={loading}
                labels={managementDictionary.editor}
                onChange={setDescription}
              />
            </div>
          ) : (
            <CustomTextField
              fullWidth
              multiline
              minRows={3}
              label={
                formCategory === 'CONTRACT_DURATION' ? durationFormLabels(locale).notes : dictionary.common.description
              }
              value={description}
              onChange={event => setDescription(event.target.value)}
              disabled={loading}
              helperText={undefined}
            />
          )}
          <FormControlLabel
            control={
              <Switch
                color={isActive ? 'primary' : 'secondary'}
                checked={isActive}
                onChange={event => setIsActive(event.target.checked)}
              />
            }
            label={isActive ? dictionary.common.active : dictionary.common.inactive}
            disabled={loading || Boolean(editingOption)}
          />
        </DialogContent>
        <DialogActions className='p-5'>
          <Button variant='tonal' color='secondary' disabled={loading} onClick={resetForm}>
            {dictionary.common.cancel}
          </Button>
          <Button variant='contained' disabled={loading} onClick={submit}>
            <LoadingButtonContent loading={loading} loadingLabel={dictionary.common.saving}>
              {editingOption ? dictionary.common.save : dictionary.common.create}
            </LoadingButtonContent>
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(viewingClause)}
        onClose={() => setViewingClause(null)}
        fullWidth
        maxWidth='md'
        PaperProps={{ className: 'overflow-hidden rounded-xl' }}
      >
        <DialogTitle className='border-be border-divider bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-0'>
          <div className='flex items-start justify-between gap-4 p-6'>
            <div className='flex min-w-0 items-start gap-4'>
              <span className='flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm'>
                <i className='tabler-scale text-2xl' />
              </span>
              <div className='min-w-0'>
                <Typography variant='overline' color='primary'>
                  Legal clause
                </Typography>
                <Typography variant='h5' className='break-words'>
                  {viewingClause?.name}
                </Typography>
                <div className='mt-2 flex flex-wrap gap-2'>
                  <Chip
                    size='small'
                    variant='tonal'
                    color={viewingClause?.is_active ? 'success' : 'secondary'}
                    label={viewingClause?.is_active ? dictionary.common.active : dictionary.common.inactive}
                  />
                  {viewingClause?.created_at && (
                    <Chip
                      size='small'
                      variant='outlined'
                      icon={<i className='tabler-calendar' />}
                      label={formatDate(viewingClause.created_at, locale)}
                    />
                  )}
                </div>
              </div>
            </div>
            <IconButton
              onClick={() => setViewingClause(null)}
              aria-label={managementDictionary.common.close || 'Close'}
            >
              <i className='tabler-x' />
            </IconButton>
          </div>
        </DialogTitle>
        <DialogContent className='bg-actionHover p-4 sm:p-7'>
          {viewingClause?.description ? (
            <article
              className='policy-document-preview min-bs-[280px] rounded-xl border border-divider bg-backgroundPaper p-6 shadow-sm sm:p-8'
              dangerouslySetInnerHTML={{ __html: viewingClause.description }}
            />
          ) : (
            <div className='flex min-bs-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-divider bg-backgroundPaper text-center'>
              <i className='tabler-file-off mb-3 text-4xl text-textDisabled' />
              <Typography color='text.secondary'>{dictionary.common.noClauseText}</Typography>
            </div>
          )}
        </DialogContent>
        <DialogActions className='border-bs border-divider px-6 py-4'>
          <Button variant='tonal' color='secondary' onClick={() => setViewingClause(null)}>
            {managementDictionary.common.close || 'Close'}
          </Button>
        </DialogActions>
      </Dialog>

      <OptionDeactivationConfirmationModal
        open={Boolean(deactivationTarget)}
        target={deactivationTarget}
        loading={busyId === deactivationTarget?.id}
        locale={locale}
        dictionary={managementDictionary}
        onConfirm={() => toggle(deactivationTarget, true)}
        onClose={() => setDeactivationTarget(null)}
      />

      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={managementDictionary.common.delete}
        description={dictionary.deleteDescription}
        itemName={deleteTarget?.name}
        confirmText={managementDictionary.common.delete}
        cancelText={managementDictionary.common.cancel}
        loading={busyId === deleteTarget?.id}
        onConfirm={remove}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  )
}

export default ContractOptionsView
