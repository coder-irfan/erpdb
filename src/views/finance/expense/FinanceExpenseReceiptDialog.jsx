'use client'

import { useEffect, useRef, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useDropzone } from 'react-dropzone'
import { toast } from 'sonner'

import { uploadFileAction } from '@/app/actions/uploadActions'
import { updateFinanceExpenseReceipt } from '@/actions/financeExpense'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import { isImageUpload, resolveUploadUrl } from '@/utils/uploadUrl'

const ACCEPTED_RECEIPTS = {
  'image/*': ['.avif', '.bmp', '.gif', '.jpg', '.jpeg', '.png', '.svg', '.webp'],
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'text/plain': ['.txt']
}

const receiptName = value =>
  decodeURIComponent(
    String(value || '')
      .split('/')
      .pop() || 'Receipt attachment'
  )

const receiptIcon = value => {
  if (isImageUpload(value)) return 'tabler-photo'
  if (/\.pdf(?:$|[?#])/i.test(value || '')) return 'tabler-file-type-pdf'
  if (/\.docx(?:$|[?#])/i.test(value || '')) return 'tabler-file-type-docx'
  if (/\.txt(?:$|[?#])/i.test(value || '')) return 'tabler-file-text'

  return 'tabler-file'
}

const FinanceExpenseReceiptDialog = ({ open, expense, locale, dictionary, canManage, onClose, onChanged }) => {
  const [receiptUrl, setReceiptUrl] = useState('')
  const [working, setWorking] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const replacementInputRef = useRef(null)

  useEffect(() => {
    if (!open) return

    setReceiptUrl(expense?.receipt_url || '')
    setPreviewOpen(false)
    setConfirmDelete(false)
  }, [expense?.id, expense?.receipt_url, open])

  const saveReceipt = async nextUrl => {
    if (!expense?.id) return false

    setWorking(true)

    try {
      const result = await updateFinanceExpenseReceipt(expense.id, { receipt_url: nextUrl, locale })

      if (!result.success) {
        toast.error(result.error || dictionary.messages.operationFailed)
        
return false
      }

      setReceiptUrl(result.data.receipt_url || '')
      toast.success(result.message || dictionary.messages.receiptUpdated)
      await onChanged?.()
      
return true
    } catch {
      toast.error(dictionary.messages.operationFailed)
      
return false
    } finally {
      setWorking(false)
    }
  }

  const persistUpload = async file => {
    if (!file || !canManage) return

    setWorking(true)

    try {
      const formData = new FormData()

      formData.set('file', file)
      formData.set('uploadType', 'expenseReceipt')

      const upload = await uploadFileAction(formData)

      if (!upload.success) {
        toast.error(upload.error || dictionary.upload.uploadFailed)
        
return
      }

      // Keep the busy state during the second server action, so the receipt
      // cannot be replaced twice before its immutable accounting record reloads.
      const result = await updateFinanceExpenseReceipt(expense.id, { receipt_url: upload.url, locale })

      if (!result.success) {
        toast.error(result.error || dictionary.messages.operationFailed)
        
return
      }

      setReceiptUrl(result.data.receipt_url || upload.url)
      toast.success(result.message || dictionary.messages.receiptUpdated)
      await onChanged?.()
    } catch {
      toast.error(dictionary.upload.uploadFailed)
    } finally {
      setWorking(false)
    }
  }

  const {
    getRootProps,
    getInputProps,
    isDragActive,
    open: browse
  } = useDropzone({
    accept: ACCEPTED_RECEIPTS,
    disabled: !canManage || working,
    maxSize: 8 * 1024 * 1024,
    multiple: false,
    noClick: true,
    onDropAccepted: files => persistUpload(files[0]),
    onDropRejected: () => toast.error(dictionary.upload.invalidFile)
  })

  const resolvedUrl = resolveUploadUrl(receiptUrl)
  const name = receiptName(receiptUrl)

  const deleteReceipt = async () => {
    const success = await saveReceipt('')

    if (success) setConfirmDelete(false)

    return { success }
  }

  return (
    <>
      <Dialog
        open={open}
        onClose={working ? undefined : onClose}
        fullWidth
        maxWidth='md'
        PaperProps={{ className: 'overflow-hidden rounded-2xl', sx: { maxWidth: 760 } }}
      >
        <DialogTitle className='flex items-start justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5'>
          <div className='min-is-0'>
            <Typography variant='h6' className='font-semibold'>
              {dictionary.actions.receiptAttachment}
            </Typography>
            <Typography variant='body2' color='text.secondary' className='mt-0.5'>
              {expense?.vendor_payee || expense?.details} · {dictionary.fields.receipt}
            </Typography>
          </div>
          <IconButton onClick={onClose} disabled={working} aria-label={dictionary.actions.close}>
            <i className='tabler-x' />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers className='bg-backgroundDefault/40 px-3 py-4 sm:px-6 sm:py-5'>
          {canManage && (
            <div
              {...getRootProps()}
              className={`mb-5 rounded-2xl border-2 border-dashed p-5 text-center transition-colors sm:p-6 ${
                isDragActive ? 'border-primary bg-primaryLighter' : 'border-divider bg-backgroundPaper'
              }`}
            >
              <input {...getInputProps()} />
              <div className='mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-primaryLighter text-primary'>
                <i className='tabler-cloud-upload text-2xl' />
              </div>
              <Typography className='font-medium'>{dictionary.upload.drop}</Typography>
              <Typography variant='caption' color='text.secondary' className='mt-1 block'>
                {dictionary.upload.fileHint.replace('{maxSizeMB}', '8')}
              </Typography>
              <Button size='small' variant='contained' className='mt-3' disabled={working} onClick={browse}>
                {working
                  ? dictionary.upload.uploading
                  : receiptUrl
                    ? dictionary.upload.replace
                    : dictionary.upload.upload}
              </Button>
            </div>
          )}

          <input
            ref={replacementInputRef}
            hidden
            type='file'
            accept='.avif,.bmp,.gif,.jpg,.jpeg,.png,.svg,.webp,.pdf,.docx,.txt'
            onChange={event => {
              const file = event.target.files?.[0]

              event.target.value = ''
              if (file) persistUpload(file)
            }}
          />

          {receiptUrl ? (
            <div className='group rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm'>
              <div className='flex min-is-0 items-start gap-3'>
                <div className='flex size-11 shrink-0 items-center justify-center rounded-xl bg-primaryLighter text-primary'>
                  <i className={`${receiptIcon(receiptUrl)} text-xl`} />
                </div>
                <div className='min-is-0 grow'>
                  <Typography className='truncate text-sm font-semibold' title={name}>
                    {name}
                  </Typography>
                  <Typography variant='caption' color='text.secondary' className='mt-0.5 block'>
                    {dictionary.fields.receipt}
                  </Typography>
                </div>
              </div>
              <div className='mt-3 flex justify-end gap-1 border-t border-divider pt-2'>
                <Tooltip title={dictionary.actions.view}>
                  <IconButton size='small' aria-label={dictionary.actions.view} onClick={() => setPreviewOpen(true)}>
                    <i className='tabler-eye' />
                  </IconButton>
                </Tooltip>
                {canManage && (
                  <>
                    <Tooltip title={dictionary.upload.replace}>
                      <IconButton
                        size='small'
                        aria-label={dictionary.upload.replace}
                        disabled={working}
                        onClick={() => replacementInputRef.current?.click()}
                      >
                        <i className='tabler-replace' />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={dictionary.upload.remove}>
                      <IconButton
                        size='small'
                        color='error'
                        aria-label={dictionary.upload.remove}
                        disabled={working}
                        onClick={() => setConfirmDelete(true)}
                      >
                        <i className='tabler-trash' />
                      </IconButton>
                    </Tooltip>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className='flex flex-col items-center rounded-2xl border border-dashed border-divider bg-backgroundPaper px-5 py-10 text-center'>
              <div className='mb-3 flex size-12 items-center justify-center rounded-2xl bg-actionHover text-textSecondary'>
                <i className='tabler-file-off text-2xl' />
              </div>
              <Typography className='font-semibold'>{dictionary.upload.emptyTitle}</Typography>
              <Typography variant='body2' color='text.secondary' className='mt-1 max-is-md'>
                {dictionary.upload.emptyDescription}
              </Typography>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        fullWidth
        maxWidth='lg'
        PaperProps={{ className: 'overflow-hidden rounded-2xl' }}
      >
        <DialogTitle className='flex items-center justify-between gap-3 px-4 py-3 sm:px-5'>
          <Typography className='truncate font-semibold'>{name}</Typography>
          <IconButton onClick={() => setPreviewOpen(false)} aria-label={dictionary.actions.close}>
            <i className='tabler-x' />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers className='bg-black/5 p-0'>
          {isImageUpload(resolvedUrl) ? (
            <img src={resolvedUrl} alt={name} className='max-h-[72dvh] w-full object-contain' />
          ) : (
            <iframe title={name} src={resolvedUrl} className='h-[72dvh] w-full border-0 bg-backgroundPaper' />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmationDeleteModal
        open={confirmDelete}
        title={dictionary.upload.remove}
        description={dictionary.upload.removeDescription}
        itemName={name}
        confirmText={dictionary.upload.remove}
        cancelText={dictionary.actions.close}
        locale={locale}
        loading={working}
        onConfirm={deleteReceipt}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  )
}

export default FinanceExpenseReceiptDialog
