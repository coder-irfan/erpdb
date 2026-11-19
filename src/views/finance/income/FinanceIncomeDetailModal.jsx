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
import Typography from '@mui/material/Typography'

import { getFinanceIncomeDetail } from '@/actions/financeIncome'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DetailSkeleton from '@/components/dialogs/DetailSkeleton'
import ResponsiveDetailTabs from '@/components/tabs/ResponsiveDetailTabs'
import { formatDisplayDate } from '@/utils/afghanDate'
import { formatCurrency } from '@/utils/formatCurrency'
import { formatLedgerText, formatPaymentMethod } from '@/utils/ledgerDisplay'

const STATUS_COLORS = { PAID: 'success', PARTIAL: 'warning', PENDING: 'error', REVERSED: 'error' }

const DetailItem = ({ label, value, valueClassName = '' }) => (
  <div className='min-is-0'>
    <Typography variant='caption' color='text.secondary' className='block font-medium'>
      {label}
    </Typography>
    <Typography component='div' className={`mt-1 break-words font-medium ${valueClassName}`.trim()}>
      {value || '—'}
    </Typography>
  </div>
)

const RelationCard = ({ icon, title, primary, secondary }) => (
  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
    <CardContent className='flex min-h-28 items-start gap-3 p-3.5 sm:p-5'>
      <span className='flex size-10 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
        <i className={`${icon} text-xl`} />
      </span>
      <div className='min-is-0'>
        <Typography variant='caption' color='text.secondary' className='font-medium'>
          {title}
        </Typography>
        <Typography className='mt-1 truncate font-semibold'>{primary || '—'}</Typography>
        <Typography variant='body2' color='text.secondary' className='mt-1 block truncate'>
          {secondary || '—'}
        </Typography>
      </div>
    </CardContent>
  </Card>
)

const FinanceIncomeDetailModal = ({
  open,
  incomeId,
  locale,
  baseCurrency,
  dictionary,
  canUpdate,
  refreshKey,
  onClose,
  onEdit
}) => {
  const [income, setIncome] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('overview')

  useEffect(() => {
    if (open) setActiveTab('overview')
  }, [incomeId, open])

  useEffect(() => {
    if (!open || !incomeId) return
    let active = true

    setLoading(true)
    setError('')

    getFinanceIncomeDetail(incomeId, { locale }).then(result => {
      if (!active) return
      if (result.success) setIncome(result.data)
      else setError(result.error || dictionary.messages.detailLoadFailed)
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [dictionary.messages.detailLoadFailed, incomeId, locale, open, refreshKey])

  const paymentDetails = formatLedgerText(income?.pay_details)

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth='md'
      slotProps={{
        paper: { className: 'flex max-h-[calc(100dvh-1.5rem)] flex-col rounded-2xl sm:max-h-[calc(100dvh-3rem)]' }
      }}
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
        ) : income ? (
          <div className='flex flex-col gap-4 sm:gap-5'>
            <div className='flex items-start justify-between gap-3 rounded-2xl border border-divider/70 bg-backgroundPaper p-4 shadow-sm sm:p-5'>
              <div className='flex min-is-0 flex-1 items-center gap-3'>
                <span className='flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primaryLighter text-primary sm:size-16'>
                  <i className='tabler-cash text-3xl' />
                </span>
                <div className='min-is-0'>
                  <Typography variant='h5' className='truncate font-semibold sm:text-2xl'>
                    {income.name}
                  </Typography>
                  <Typography variant='body2' color='text.secondary' className='mt-0.5 truncate'>
                    {income.income_type?.label}
                  </Typography>
                  <div className='mt-2 flex flex-wrap gap-2'>
                    <Chip
                      size='small'
                      variant='tonal'
                      color={STATUS_COLORS[income.status] || 'secondary'}
                      label={dictionary.status[income.status] || income.status}
                    />
                    <Chip size='small' variant='tonal' color='primary' label={income.currency} />
                  </div>
                </div>
              </div>
              {canUpdate && !income.is_reversal && !['PAID', 'PARTIAL', 'REVERSED'].includes(income.status) && (
                <Button
                  className='detail-dialog-action !min-w-8 !px-2 [&_.MuiButton-startIcon]:!m-0 sm:!px-3 sm:[&_.MuiButton-startIcon]:mie-2'
                  size='small'
                  variant='tonal'
                  aria-label={dictionary.actions.edit}
                  startIcon={<i className='tabler-edit' />}
                  onClick={() => onEdit(income)}
                >
                  <span className='hidden sm:inline'>{dictionary.actions.edit}</span>
                </Button>
              )}
            </div>

            <ResponsiveDetailTabs
              value={activeTab}
              onChange={setActiveTab}
              tabs={[
                { value: 'overview', icon: <i className='tabler-chart-pie' />, label: dictionary.detail.financial },
                { value: 'relations', icon: <i className='tabler-link' />, label: dictionary.detail.linkedRecords },
                { value: 'payment', icon: <i className='tabler-credit-card' />, label: dictionary.detail.processing }
              ]}
            />

            {activeTab === 'overview' && (
              <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                <CardContent className='p-3.5 sm:p-5'>
                  <div className='mb-4 flex items-center gap-3'>
                    <span className='flex size-10 items-center justify-center rounded bg-primaryLighter text-primary'>
                      <i className='tabler-cash text-xl' />
                    </span>
                    <Typography variant='h6'>{dictionary.detail.financial}</Typography>
                  </div>
                  <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 [&>div]:rounded-xl [&>div]:border [&>div]:border-divider/70 [&>div]:bg-actionHover/60 [&>div]:p-3'>
                    <DetailItem
                      label={dictionary.fields.totalAmount}
                      value={
                        <DualCurrencyAmount
                          showConversion
                          amount={income.total_amount}
                          amountBase={income.amount_base}
                          currency={income.currency}
                          exchangeRate={income.exchange_rate}
                          locale={locale}
                          primaryClassName='font-semibold text-primary'
                        />
                      }
                    />
                    <DetailItem
                      label={dictionary.fields.paidAmount}
                      value={
                        <DualCurrencyAmount
                          showConversion
                          amount={income.paid_amount}
                          currency={income.currency}
                          exchangeRate={income.exchange_rate}
                          locale={locale}
                          primaryClassName='font-semibold text-success'
                        />
                      }
                    />
                    <DetailItem
                      label={dictionary.fields.remainingAmount}
                      value={
                        <DualCurrencyAmount
                          showConversion
                          amount={income.remind_amount}
                          currency={income.currency}
                          exchangeRate={income.exchange_rate}
                          locale={locale}
                          primaryClassName='font-semibold text-error'
                        />
                      }
                    />
                    <DetailItem
                      label={dictionary.fields.baseAmount}
                      value={formatCurrency(income.amount_base, locale, baseCurrency)}
                      valueClassName='text-primary'
                    />
                    <DetailItem
                      label={dictionary.fields.totalUsd}
                      value={formatCurrency(income.total_usd, locale, 'USD')}
                    />
                    <DetailItem label={dictionary.detail.exchangeRate} value={income.exchange_rate} />
                    <DetailItem
                      label={dictionary.fields.reminderDate}
                      value={income.remind_date ? formatDisplayDate(income.remind_date, locale) : '—'}
                    />
                    <DetailItem
                      label={dictionary.detail.createdAt}
                      value={formatDisplayDate(income.created_at, locale)}
                    />
                    <DetailItem
                      label={dictionary.detail.updatedAt}
                      value={formatDisplayDate(income.updated_at, locale)}
                    />
                  </div>
                </CardContent>
              </Card>
            )}

            {activeTab === 'relations' && (
              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4'>
                <RelationCard
                  icon='tabler-building'
                  title={dictionary.detail.client}
                  primary={income.client?.company_name}
                  secondary={income.client ? `${income.client.primary_contact_name} · ${income.client.email}` : null}
                />
                <RelationCard
                  icon='tabler-briefcase'
                  title={dictionary.detail.project}
                  primary={income.project?.title}
                  secondary={income.project?.project_code}
                />
                <RelationCard
                  icon='tabler-file-certificate'
                  title={dictionary.detail.contract}
                  primary={income.contract?.title}
                  secondary={income.contract?.contract_number}
                />
                <RelationCard
                  icon='tabler-file-invoice'
                  title={dictionary.detail.invoice}
                  primary={income.invoice?.invoice_number}
                  secondary={
                    income.invoice
                      ? `${formatCurrency(income.invoice.amount, locale, income.invoice.currency)} · ${formatDisplayDate(income.invoice.due_date, locale)}`
                      : null
                  }
                />
              </div>
            )}

            {activeTab === 'payment' && (
              <div className='flex flex-col gap-3 sm:gap-4'>
                <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                  <CardContent className='p-3.5 sm:p-5'>
                    <div className='mb-4 flex items-center gap-3'>
                      <span className='flex size-10 items-center justify-center rounded bg-successLighter text-success'>
                        <i className='tabler-credit-card text-xl' />
                      </span>
                      <Typography variant='h6'>{dictionary.detail.processing}</Typography>
                    </div>
                    <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3'>
                      <DetailItem
                        label={dictionary.fields.paymentMethod}
                        value={
                          <Chip
                            size='small'
                            variant='tonal'
                            color='primary'
                            label={
                              formatPaymentMethod(income.payment_method?.label || income.payment_method?.value) || '—'
                            }
                          />
                        }
                      />
                      <DetailItem
                        label={dictionary.fields.paymentDate}
                        value={income.payment_date ? formatDisplayDate(income.payment_date, locale) : '—'}
                      />
                      <DetailItem
                        label={dictionary.detail.receiver}
                        value={income.received_by?.full_name || dictionary.common.unassigned}
                      />
                      <DetailItem label={dictionary.detail.receiptVoucher} value={income.receipt_voucher_number} />
                      {income.reversal && (
                        <>
                          <DetailItem label={dictionary.detail.refundReceipt} value={income.reversal.receipt_voucher_number} />
                          <DetailItem
                            label={dictionary.fields.refundDate}
                            value={income.reversal.payment_date ? formatDisplayDate(income.reversal.payment_date, locale) : 'â€”'}
                          />
                          <DetailItem label={dictionary.fields.reversalReason} value={income.reversal.reversal_reason} />
                        </>
                      )}
                      {income.reversal_of && (
                        <DetailItem label={dictionary.detail.originalReceipt} value={income.reversal_of.receipt_voucher_number} />
                      )}
                      <DetailItem
                        label={dictionary.fields.systemReference}
                        value={income.id ? `#${income.id.slice(-6).toUpperCase()}` : null}
                      />
                    </div>
                  </CardContent>
                </Card>
                <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                  <CardContent className='p-3.5 sm:p-5'>
                    <Typography variant='subtitle1' className='mb-3 font-semibold'>
                      {dictionary.detail.paymentDetails}
                    </Typography>
                    <Typography className='whitespace-pre-wrap text-textSecondary'>
                      {paymentDetails || dictionary.common.notAvailable}
                    </Typography>
                  </CardContent>
                </Card>
                {income.notes && (
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='p-3.5 sm:p-5'>
                      <Typography variant='subtitle1' className='mb-3 font-semibold'>
                        {dictionary.fields.notes}
                      </Typography>
                      <Typography className='whitespace-pre-wrap text-textSecondary'>{income.notes}</Typography>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

export default FinanceIncomeDetailModal
