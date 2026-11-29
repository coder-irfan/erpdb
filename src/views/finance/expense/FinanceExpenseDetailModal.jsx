'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import { getFinanceExpenseDetail, updateFinanceExpenseReceipt } from '@/actions/financeExpense'
import UserAvatar from '@/components/common/UserAvatar'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import DetailSkeleton from '@/components/dialogs/DetailSkeleton'
import ResponsiveDetailTabs from '@/components/tabs/ResponsiveDetailTabs'
import { formatDisplayDate } from '@/utils/afghanDate'
import { formatCurrency } from '@/utils/formatCurrency'
import { isImageUpload, resolveUploadUrl } from '@/utils/uploadUrl'

const InfoItem = ({ label, value, accent = '' }) => (
  <div className='min-is-0 rounded-xl border border-divider/70 bg-actionHover/60 p-3'>
    <Typography variant='caption' color='text.secondary' className='block font-medium'>
      {label}
    </Typography>
    <Typography className={`mt-1 break-words font-medium ${accent}`}>{value || '—'}</Typography>
  </div>
)

const STATUS_COLORS = {
  DRAFT: 'secondary',
  PENDING_APPROVAL: 'warning',
  APPROVED: 'info',
  PAID: 'success',
  REJECTED: 'error',
  REVERSED: 'error'
}

const receiptName = value =>
  decodeURIComponent(
    String(value || '')
      .split('/')
      .pop() || 'Receipt attachment'
  )

const FinanceExpenseDetailModal = ({
  open,
  expenseId,
  locale,
  baseCurrency,
  dictionary,
  canUpdate,
  canApprove,
  canReject,
  canPay,
  canReverse,
  canDownloadAttachment,
  refreshKey,
  onClose,
  onEdit,
  onApprove,
  onReject,
  onPay,
  onRefund,
  onManageReceipt,
  onReceiptChanged
}) => {
  const [expense, setExpense] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [receiptPreviewOpen, setReceiptPreviewOpen] = useState(false)
  const [receiptDeleteOpen, setReceiptDeleteOpen] = useState(false)
  const [deletingReceipt, setDeletingReceipt] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')
  const receiptUrl = resolveUploadUrl(expense?.receipt_url)

  const voucherYear =
    expense?.expense_date || expense?.created_at
      ? String(new Date(expense.expense_date || expense.created_at).getUTCFullYear())
          .slice(-2)
          .padStart(2, '0')
      : ''

  const voucherNumber =
    expense?.voucher_number ||
    (expense?.id ? `EXP-${voucherYear}-${expense.id.replaceAll('-', '').slice(-8).toUpperCase()}` : '')

  useEffect(() => {
    if (!open || !expenseId) return

    setActiveTab('overview')

    let active = true

    setLoading(true)
    setError('')

    getFinanceExpenseDetail(expenseId, { locale }).then(result => {
      if (!active) return
      if (result.success) setExpense(result.data)
      else setError(result.error || dictionary.messages.detailLoadFailed)
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [dictionary.messages.detailLoadFailed, expenseId, locale, open, refreshKey])

  const removeReceipt = async () => {
    if (!expense?.id) return { success: false }

    setDeletingReceipt(true)

    try {
      const result = await updateFinanceExpenseReceipt(expense.id, { receipt_url: '', locale })

      if (!result.success) {
        toast.error(result.error || dictionary.messages.operationFailed)

        return { success: false }
      }

      setExpense(current => (current ? { ...current, receipt_url: null } : current))
      setReceiptPreviewOpen(false)
      setReceiptDeleteOpen(false)
      toast.success(result.message || dictionary.messages.receiptUpdated)
      await onReceiptChanged?.()

      return { success: true }
    } catch {
      toast.error(dictionary.messages.operationFailed)

      return { success: false }
    } finally {
      setDeletingReceipt(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth='md'
      slotProps={{ paper: { className: 'flex max-h-[calc(100dvh-1.5rem)] flex-col sm:max-h-[calc(100dvh-3rem)]' } }}
    >
      <DialogTitle className='flex items-start justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5'>
        <div className='min-is-0'>
          <Typography variant='h6' className='font-semibold'>
            {dictionary.detail.title}
          </Typography>
          <Typography variant='body2' color='text.secondary' className='mt-0.5'>
            {dictionary.form.description}
          </Typography>
        </div>
        <IconButton onClick={onClose} aria-label={dictionary.actions.close}>
          <i className='tabler-x' />
        </IconButton>
      </DialogTitle>
      <DialogContent
        dividers
        className='min-h-0 flex-1 overflow-y-auto overscroll-contain bg-backgroundDefault/40 px-3 py-4 sm:px-6 sm:py-5'
      >
        {loading ? (
          <DetailSkeleton />
        ) : error ? (
          <Alert severity='error'>{error}</Alert>
        ) : expense ? (
          <div className='flex flex-col gap-4 sm:gap-5'>
            <div className='flex items-start justify-between gap-3 rounded-2xl border border-divider/70 bg-backgroundPaper p-4 shadow-sm sm:p-5'>
              <div className='flex min-is-0 flex-1 items-center gap-3'>
                <span className='flex size-14 shrink-0 items-center justify-center rounded-2xl bg-errorLighter text-error sm:size-16'>
                  <i className='tabler-receipt-tax text-3xl' />
                </span>
                <div className='min-is-0'>
                  <Typography variant='h5' className='truncate font-semibold sm:text-2xl'>
                    {expense.vendor_payee}
                  </Typography>
                  <Typography variant='body2' color='text.secondary' className='mt-0.5 truncate'>
                    {expense.expense_type?.label}
                  </Typography>
                  <div className='mt-2 flex flex-wrap gap-2'>
                    <Chip
                      size='small'
                      variant='tonal'
                      color={STATUS_COLORS[expense.approval_status]}
                      label={dictionary.status[expense.approval_status]}
                    />
                    {voucherNumber && <Chip size='small' variant='tonal' color='primary' label={voucherNumber} />}
                  </div>
                </div>
              </div>
              <div className='flex shrink-0 items-start gap-1'>
                {canUpdate && ['DRAFT', 'PENDING_APPROVAL', 'REJECTED'].includes(expense.approval_status) && (
                  <Button
                    className='detail-dialog-action !min-w-8 !px-2 [&_.MuiButton-startIcon]:!m-0 sm:!px-3 sm:[&_.MuiButton-startIcon]:mie-2'
                    size='small'
                    variant='tonal'
                    aria-label={dictionary.actions.edit}
                    startIcon={<i className='tabler-edit' />}
                    onClick={() => onEdit(expense)}
                  >
                    <span className='hidden sm:inline'>{dictionary.actions.edit}</span>
                  </Button>
                )}
                {canUpdate && (
                  <Button
                    className='detail-dialog-action !min-w-8 !px-2 sm:!px-3'
                    size='small'
                    variant='tonal'
                    aria-label={dictionary.actions.receiptAttachment}
                    startIcon={<i className='tabler-paperclip' />}
                    onClick={() => onManageReceipt(expense)}
                  >
                    <span className='hidden sm:inline'>{dictionary.actions.receiptAttachment}</span>
                  </Button>
                )}
                {canApprove && expense.approval_status === 'PENDING_APPROVAL' && (
                  <Button
                    className='detail-dialog-action !min-w-8 !px-2 sm:!px-3'
                    size='small'
                    color='success'
                    variant='tonal'
                    onClick={() => onApprove(expense)}
                  >
                    <span className='hidden sm:inline'>{dictionary.actions.approve}</span>
                    <i className='tabler-check sm:hidden' />
                  </Button>
                )}
                {canReject && expense.approval_status === 'PENDING_APPROVAL' && (
                  <Button
                    className='detail-dialog-action !min-w-8 !px-2 sm:!px-3'
                    size='small'
                    color='error'
                    variant='tonal'
                    onClick={() => onReject(expense)}
                  >
                    <span className='hidden sm:inline'>{dictionary.actions.reject}</span>
                    <i className='tabler-x sm:hidden' />
                  </Button>
                )}
                {canPay && expense.approval_status === 'APPROVED' && (
                  <Button
                    className='detail-dialog-action !min-w-8 !px-2 sm:!px-3'
                    size='small'
                    color='success'
                    variant='contained'
                    onClick={() => onPay(expense)}
                  >
                    <span className='hidden sm:inline'>{dictionary.actions.markPaid}</span>
                    <i className='tabler-cash sm:hidden' />
                  </Button>
                )}
                {canReverse && expense.approval_status === 'PAID' && (
                  <Button
                    className='detail-dialog-action !min-w-8 !px-2 sm:!px-3'
                    size='small'
                    color='warning'
                    variant='tonal'
                    startIcon={<i className='tabler-receipt-refund' />}
                    onClick={() => onRefund(expense)}
                  >
                    {dictionary.actions.refund}
                  </Button>
                )}
              </div>
            </div>
            <ResponsiveDetailTabs
              value={activeTab}
              onChange={setActiveTab}
              tabs={[
                {
                  value: 'overview',
                  icon: <i className='tabler-layout-dashboard' />,
                  label: dictionary.detail.overviewTab
                },
                { value: 'audit', icon: <i className='tabler-shield-check' />, label: dictionary.detail.auditTab },
                { value: 'documents', icon: <i className='tabler-folder' />, label: dictionary.detail.documentsTab }
              ]}
            />
            <div>
              {activeTab === 'overview' ? (
                <div className='flex flex-col gap-5'>
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='p-3.5 sm:p-5'>
                      <Typography variant='h6' className='mb-4'>
                        {dictionary.detail.context}
                      </Typography>
                      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                        <div className='rounded-xl border border-divider/70 bg-actionHover/60 p-3 sm:col-span-2'>
                          <Typography variant='caption' color='text.secondary'>
                            {dictionary.fields.details}
                          </Typography>
                          <Typography className='mt-1 whitespace-pre-wrap'>{expense.details}</Typography>
                        </div>
                        {expense.notes && (
                          <div className='rounded-xl border border-divider/70 bg-actionHover/60 p-3 sm:col-span-2'>
                            <Typography variant='caption' color='text.secondary'>
                              {dictionary.detail.notes}
                            </Typography>
                            <Typography className='mt-1 whitespace-pre-wrap'>{expense.notes}</Typography>
                          </div>
                        )}
                        <div className='flex items-center gap-3 rounded-xl border border-divider/70 bg-actionHover/60 p-3'>
                          <span className='flex size-11 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
                            <i className='tabler-briefcase text-xl' />
                          </span>
                          <div className='min-is-0'>
                            <Typography variant='caption' color='text.secondary'>
                              {dictionary.detail.project}
                            </Typography>
                            <Typography className='truncate font-medium'>
                              {expense.project?.title || dictionary.common.generalOverhead}
                            </Typography>
                            <Typography variant='caption' color='text.secondary'>
                              {expense.project?.project_code || dictionary.common.notAvailable}
                            </Typography>
                          </div>
                        </div>
                        <div className='flex items-center gap-3 rounded-xl border border-divider/70 bg-actionHover/60 p-3'>
                          <UserAvatar user={expense.spent_by || { name: dictionary.common.unassigned }} size={48} />
                          <div className='min-is-0'>
                            <Typography variant='caption' color='text.secondary'>
                              {dictionary.detail.staff}
                            </Typography>
                            <Typography className='truncate font-medium'>
                              {expense.spent_by?.full_name || dictionary.common.unassigned}
                            </Typography>
                            <Typography variant='caption' color='text.secondary'>
                              {expense.spent_by?.position || dictionary.common.notAvailable}
                            </Typography>
                          </div>
                        </div>
                        <InfoItem label={dictionary.fields.vendorPayee} value={expense.vendor_payee} />
                        <InfoItem
                          label={dictionary.fields.expenseDate}
                          value={formatDisplayDate(expense.expense_date, locale)}
                        />
                      </div>
                    </CardContent>
                  </Card>

                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='p-3.5 sm:p-5'>
                      <Typography variant='h6' className='mb-4'>
                        {dictionary.detail.financial}
                      </Typography>
                      <div className='mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2'>
                        <div className='rounded-xl border border-error/25 bg-errorLighter p-4'>
                          <Typography variant='caption' color='text.secondary'>
                            {dictionary.fields.subtotal}
                          </Typography>
                          <Typography variant='h5' className='mt-1 font-semibold text-error'>
                            <DualCurrencyAmount
                              showConversion
                              amount={expense.sub_total}
                              currency={expense.currency}
                              exchangeRate={expense.exchange_rate}
                              locale={locale}
                            />
                          </Typography>
                        </div>
                        <div className='rounded-xl border border-primary/25 bg-primaryLighter p-4'>
                          <Typography variant='caption' color='text.secondary'>
                            {dictionary.fields.baseAmount}
                          </Typography>
                          <Typography variant='h5' className='mt-1 font-semibold text-primary'>
                            {formatCurrency(expense.amount_base, locale, baseCurrency)}
                          </Typography>
                        </div>
                      </div>
                      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                        <InfoItem label={dictionary.fields.quantity} value={String(expense.quantity)} />
                        <InfoItem
                          label={dictionary.fields.unitPrice}
                          value={
                            <DualCurrencyAmount
                              showConversion
                              amount={expense.unit_price}
                              currency={expense.currency}
                              exchangeRate={expense.exchange_rate}
                              locale={locale}
                            />
                          }
                        />
                        <InfoItem label={dictionary.fields.currency} value={expense.currency} />
                        <InfoItem label={dictionary.detail.exchangeRate} value={expense.exchange_rate} />
                        <InfoItem
                          label={dictionary.fields.totalUsd}
                          value={formatCurrency(expense.total_usd, locale, 'USD')}
                        />
                      </div>
                    </CardContent>
                  </Card>

                </div>
              ) : activeTab === 'audit' ? (
                <div className='flex flex-col gap-5'>
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='p-3.5 sm:p-5'>
                      <Typography variant='h6' className='mb-4'>
                        {dictionary.detail.approval}
                      </Typography>
                      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                        <InfoItem label={dictionary.fields.approvedBy} value={expense.approved_by?.full_name} />
                        <InfoItem label={dictionary.fields.processedBy} value={expense.processed_by?.full_name} />
                        <InfoItem
                          label={dictionary.fields.systemReference}
                          value={expense.id ? `#${expense.id.slice(-6).toUpperCase()}` : null}
                        />
                        <InfoItem label={dictionary.fields.paidAt} value={formatDisplayDate(expense.paid_at, locale)} />
                        <InfoItem
                          label={dictionary.fields.paymentMethod}
                          value={expense.payment_method?.label || dictionary.common.notAvailable}
                        />
                      </div>
                      {expense.rejection_reason && (
                        <Typography color='error' className='mt-4 whitespace-pre-wrap'>
                          {expense.rejection_reason}
                        </Typography>
                      )}
                      {expense.reversal_reason && (
                        <InfoItem label={dictionary.fields.refundReason} value={expense.reversal_reason} />
                      )}
                      {expense.reversal && (
                        <>
                          <InfoItem label={dictionary.detail.refundVoucher} value={expense.reversal.voucher_number} />
                          <InfoItem
                            label={dictionary.fields.refundDate}
                            value={formatDisplayDate(expense.reversal.expense_date, locale)}
                          />
                          <InfoItem label={dictionary.fields.refundReason} value={expense.reversal.reversal_reason} />
                        </>
                      )}
                      {expense.reversal_of && (
                        <InfoItem
                          label={dictionary.detail.originalVoucher}
                          value={expense.reversal_of.voucher_number}
                        />
                      )}
                    </CardContent>
                  </Card>
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='p-3.5 sm:p-5'>
                      <Typography variant='h6' className='mb-4'>
                        {dictionary.detail.systemTimestamps}
                      </Typography>
                      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                        <InfoItem
                          label={dictionary.detail.createdAt}
                          value={formatDisplayDate(expense.created_at, locale)}
                        />
                        <InfoItem
                          label={dictionary.detail.updatedAt}
                          value={formatDisplayDate(expense.updated_at, locale)}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                  <CardContent className='p-3.5 sm:p-5'>
                    {expense.receipt_url && canDownloadAttachment ? (
                      <div className='rounded-2xl border border-divider/70 bg-actionHover/60 p-3.5'>
                        <div className='flex min-is-0 items-start gap-3'>
                          <div className='flex size-11 shrink-0 items-center justify-center rounded-xl bg-primaryLighter text-primary'>
                            <i className={`${isImageUpload(receiptUrl) ? 'tabler-photo' : 'tabler-file'} text-xl`} />
                          </div>
                          <div className='min-is-0 grow'>
                            <Typography className='truncate text-sm font-semibold' title={receiptName(expense.receipt_url)}>
                              {receiptName(expense.receipt_url)}
                            </Typography>
                            <Typography variant='caption' color='text.secondary' className='mt-0.5 block'>
                              {dictionary.fields.receipt}
                            </Typography>
                          </div>
                        </div>
                        <div className='mt-3 flex justify-end gap-1 border-t border-divider pt-2'>
                          <Tooltip title={dictionary.actions.view}>
                            <IconButton size='small' aria-label={dictionary.actions.view} onClick={() => setReceiptPreviewOpen(true)}>
                              <i className='tabler-eye' />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={dictionary.actions.download}>
                            <IconButton
                              size='small'
                              component='a'
                              href={receiptUrl}
                              target='_blank'
                              rel='noopener noreferrer'
                              aria-label={dictionary.actions.download}
                            >
                              <i className='tabler-download' />
                            </IconButton>
                          </Tooltip>
                          {canUpdate && (
                            <Tooltip title={dictionary.upload.remove}>
                              <IconButton
                                size='small'
                                color='error'
                                aria-label={dictionary.upload.remove}
                                onClick={() => setReceiptDeleteOpen(true)}
                              >
                                <i className='tabler-trash' />
                              </IconButton>
                            </Tooltip>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className='flex flex-col items-center rounded-xl border border-dashed border-divider bg-actionHover/60 px-5 py-10 text-center'>
                        <i className='tabler-file-off mb-3 text-3xl text-textSecondary' />
                        <Typography className='font-medium'>{dictionary.upload.emptyTitle}</Typography>
                        <Typography variant='body2' color='text.secondary' className='mt-1'>
                          {dictionary.upload.emptyDescription}
                        </Typography>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
      <Dialog open={receiptPreviewOpen} onClose={() => setReceiptPreviewOpen(false)} fullWidth maxWidth='lg'>
        <DialogTitle className='flex items-center justify-between gap-3'>
          <Typography variant='h5'>{dictionary.detail.receipt}</Typography>
          <IconButton onClick={() => setReceiptPreviewOpen(false)} aria-label={dictionary.actions.close}>
            <i className='tabler-x' />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers className='flex min-bs-[70vh] items-center justify-center bg-actionHover p-3'>
          {isImageUpload(receiptUrl) ? (
            <img src={receiptUrl} alt={dictionary.upload.previewAlt} className='max-h-[78vh] max-w-full object-contain' />
          ) : (
            <iframe
              title={receiptName(expense?.receipt_url)}
              src={receiptUrl}
              className='h-[78vh] w-full border-0 bg-backgroundPaper'
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmationDeleteModal
        open={receiptDeleteOpen}
        title={dictionary.upload.remove}
        description={dictionary.upload.removeDescription}
        itemName={receiptName(expense?.receipt_url)}
        confirmText={dictionary.upload.remove}
        cancelText={dictionary.actions.close}
        locale={locale}
        loading={deletingReceipt}
        onConfirm={removeReceipt}
        onClose={() => setReceiptDeleteOpen(false)}
      />
    </Dialog>
  )
}

export default FinanceExpenseDetailModal
