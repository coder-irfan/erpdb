'use client'

import { useEffect, useRef, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Skeleton from '@mui/material/Skeleton'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useDropzone } from 'react-dropzone'
import { toast } from 'sonner'

import { uploadFileAction } from '@/app/actions/uploadActions'
import { addStaffDocument, deleteStaffDocument, getStaffDocuments } from '@/actions/hrm/staff'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'

const ACCEPTED_DOCUMENTS = {
  'image/*': ['.avif', '.bmp', '.gif', '.jpg', '.jpeg', '.png', '.webp'],
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'text/plain': ['.txt']
}

const formatFileSize = (bytes, locale) => {
  if (!Number.isFinite(Number(bytes))) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString(locale, { maximumFractionDigits: 1 })} KB`

  return `${(bytes / (1024 * 1024)).toLocaleString(locale, { maximumFractionDigits: 1 })} MB`
}

const documentIcon = document => {
  if (document.mime_type?.startsWith('image/')) return 'tabler-photo'
  if (document.mime_type === 'application/pdf') return 'tabler-file-type-pdf'
  if (document.mime_type?.includes('wordprocessingml')) return 'tabler-file-type-docx'
  if (document.mime_type === 'text/plain') return 'tabler-file-text'

  return 'tabler-file'
}

const DocumentSkeleton = () => (
  <div className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 sm:p-4'>
    <div className='flex gap-3'>
      <Skeleton animation='wave' variant='rounded' width={48} height={48} />
      <div className='min-is-0 grow'>
        <Skeleton animation='wave' width='76%' height={22} />
        <Skeleton animation='wave' width='48%' height={18} />
      </div>
    </div>
  </div>
)

const StaffDocumentsDialog = ({ open, staff, locale, dictionary, canManage, onClose, onDocumentsChanged }) => {
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(false)
  const [working, setWorking] = useState(false)
  const [documentToReplace, setDocumentToReplace] = useState(null)
  const [documentToDelete, setDocumentToDelete] = useState(null)
  const [previewDocument, setPreviewDocument] = useState(null)
  const replacementInputRef = useRef(null)

  useEffect(() => {
    if (!open) return

    let active = true

    setDocumentToReplace(null)
    setDocumentToDelete(null)
    setPreviewDocument(null)

    const loadDocuments = async () => {
      if (!staff?.id) return

      setLoading(true)

      try {
        const result = await getStaffDocuments(staff.id, { locale })

        if (!active) return
        if (result.success) setDocuments(result.data)
        else toast.error(result.error || dictionary.operationFailed)
      } catch {
        if (active) toast.error(dictionary.operationFailed)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadDocuments()

    return () => {
      active = false
    }
  }, [dictionary.operationFailed, locale, open, staff?.id])

  const loadDocuments = async () => {
    if (!staff?.id) return

    setLoading(true)

    try {
      const result = await getStaffDocuments(staff.id, { locale })

      if (result.success) setDocuments(result.data)
      else toast.error(result.error || dictionary.operationFailed)
    } catch {
      toast.error(dictionary.operationFailed)
    } finally {
      setLoading(false)
    }
  }

  const persistUpload = async (file, replacing = null) => {
    if (!staff?.id || !file) return

    setWorking(true)

    try {
      const formData = new FormData()

      formData.set('file', file)
      formData.set('uploadType', 'staffDocument')

      const upload = await uploadFileAction(formData)

      if (!upload.success) {
        toast.error(upload.error || dictionary.uploadFailed)

        return
      }

      const saved = await addStaffDocument(staff.id, {
        name: file.name,
        original_name: upload.data?.originalName || file.name,
        url: upload.url,
        mime_type: upload.data?.mimeType || file.type,
        file_size: upload.data?.size || file.size,
        locale
      })

      if (!saved.success) {
        toast.error(saved.error || dictionary.operationFailed)

        return
      }

      if (replacing) {
        const removed = await deleteStaffDocument(staff.id, replacing.id, { locale })

        if (!removed.success) toast.error(removed.error || dictionary.operationFailed)
      }

      toast.success(saved.message || dictionary.uploaded)
      await loadDocuments()
      onDocumentsChanged?.()
    } catch {
      toast.error(dictionary.uploadFailed)
    } finally {
      setWorking(false)
      setDocumentToReplace(null)
    }
  }

  const deleteDocument = async () => {
    if (!staff?.id || !documentToDelete) return { success: false }

    const result = await deleteStaffDocument(staff.id, documentToDelete.id, { locale })

    if (result.success) {
      toast.success(result.message || dictionary.deleted)
      setDocuments(current => current.filter(document => document.id !== documentToDelete.id))
      setDocumentToDelete(null)
      onDocumentsChanged?.()
    }

    return result
  }

  const {
    getRootProps,
    getInputProps,
    isDragActive,
    open: browse
  } = useDropzone({
    accept: ACCEPTED_DOCUMENTS,
    disabled: !canManage || working,
    maxSize: 8 * 1024 * 1024,
    multiple: false,
    noClick: true,
    onDropAccepted: files => persistUpload(files[0]),
    onDropRejected: () => toast.error(dictionary.uploadInvalid)
  })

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
              {dictionary.title}
            </Typography>
            <Typography variant='body2' color='text.secondary' className='mt-0.5'>
              {staff?.full_name} · {dictionary.description}
            </Typography>
          </div>
          <IconButton onClick={onClose} disabled={working} aria-label={dictionary.close}>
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
              <Typography className='font-medium'>{dictionary.drop}</Typography>
              <Typography variant='caption' color='text.secondary' className='mt-1 block'>
                {dictionary.fileHint}
              </Typography>
              <Button size='small' variant='contained' className='mt-3' disabled={working} onClick={browse}>
                {working ? dictionary.uploading : dictionary.add}
              </Button>
            </div>
          )}

          <input
            ref={replacementInputRef}
            hidden
            type='file'
            accept='.avif,.bmp,.gif,.jpg,.jpeg,.png,.webp,.pdf,.docx,.txt'
            onChange={event => {
              const file = event.target.files?.[0]

              event.target.value = ''
              if (file && documentToReplace) persistUpload(file, documentToReplace)
            }}
          />

          {loading ? (
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              <DocumentSkeleton />
              <DocumentSkeleton />
              <DocumentSkeleton />
              <DocumentSkeleton />
            </div>
          ) : documents.length ? (
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              {documents.map(document => (
                <div
                  key={document.id}
                  className='group rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm'
                >
                  <div className='flex min-is-0 items-start gap-3'>
                    <div className='flex size-11 shrink-0 items-center justify-center rounded-xl bg-primaryLighter text-primary'>
                      <i className={`${documentIcon(document)} text-xl`} />
                    </div>
                    <div className='min-is-0 grow'>
                      <Typography className='truncate text-sm font-semibold' title={document.name}>
                        {document.name}
                      </Typography>
                      <Typography variant='caption' color='text.secondary' className='mt-0.5 block'>
                        {formatFileSize(document.file_size, locale)} ·{' '}
                        {dictionary.uploadedOn.replace(
                          '{date}',
                          new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(document.created_at))
                        )}
                      </Typography>
                    </div>
                  </div>
                  <div className='mt-3 flex justify-end gap-1 border-t border-divider pt-2'>
                    <Tooltip title={dictionary.preview}>
                      <IconButton
                        size='small'
                        aria-label={dictionary.preview}
                        onClick={() => setPreviewDocument(document)}
                      >
                        <i className='tabler-eye' />
                      </IconButton>
                    </Tooltip>
                    {canManage && (
                      <>
                        <Tooltip title={dictionary.replace}>
                          <IconButton
                            size='small'
                            aria-label={dictionary.replace}
                            disabled={working}
                            onClick={() => {
                              setDocumentToReplace(document)
                              replacementInputRef.current?.click()
                            }}
                          >
                            <i className='tabler-replace' />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title={dictionary.delete}>
                          <IconButton
                            size='small'
                            color='error'
                            aria-label={dictionary.delete}
                            disabled={working}
                            onClick={() => setDocumentToDelete(document)}
                          >
                            <i className='tabler-trash' />
                          </IconButton>
                        </Tooltip>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className='flex flex-col items-center rounded-2xl border border-dashed border-divider bg-backgroundPaper px-5 py-10 text-center'>
              <div className='mb-3 flex size-12 items-center justify-center rounded-2xl bg-actionHover text-textSecondary'>
                <i className='tabler-files text-2xl' />
              </div>
              <Typography className='font-semibold'>{dictionary.emptyTitle}</Typography>
              <Typography variant='body2' color='text.secondary' className='mt-1 max-is-md'>
                {dictionary.emptyDescription}
              </Typography>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(previewDocument)}
        onClose={() => setPreviewDocument(null)}
        fullWidth
        maxWidth='lg'
        PaperProps={{ className: 'overflow-hidden rounded-2xl' }}
      >
        <DialogTitle className='flex items-center justify-between gap-3 px-4 py-3 sm:px-5'>
          <Typography className='truncate font-semibold'>{previewDocument?.name}</Typography>
          <IconButton onClick={() => setPreviewDocument(null)} aria-label={dictionary.close}>
            <i className='tabler-x' />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers className='bg-black/5 p-0'>
          {previewDocument?.mime_type?.startsWith('image/') ? (
            <img src={previewDocument.url} alt={previewDocument.name} className='max-h-[72dvh] w-full object-contain' />
          ) : (
            <iframe
              title={previewDocument?.name}
              src={previewDocument?.url}
              className='h-[72dvh] w-full border-0 bg-backgroundPaper'
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmationDeleteModal
        open={Boolean(documentToDelete)}
        title={dictionary.deleteTitle}
        description={dictionary.deleteDescription}
        itemName={documentToDelete?.name}
        confirmText={dictionary.delete}
        cancelText={dictionary.close}
        locale={locale}
        onConfirm={deleteDocument}
        onClose={() => setDocumentToDelete(null)}
      />
    </>
  )
}

export default StaffDocumentsDialog
