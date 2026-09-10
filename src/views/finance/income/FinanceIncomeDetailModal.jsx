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
import UserAvatar from '@/components/common/UserAvatar'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DetailSkeleton from '@/components/dialogs/DetailSkeleton'
import { toDateInputValue } from '@/utils/contractDuration'
import { formatCurrency } from '@/utils/formatCurrency'
import { formatLedgerText, formatPaymentMethod } from '@/utils/ledgerDisplay'

const STATUS_COLORS = { PAID: 'success', PARTIAL: 'warning', PENDING: 'error' }

const InfoItem = ({ label, value, accent = '' }) => (
  <div className='min-is-0'>
    <Typography variant='caption' color='text.secondary'>
      {label}
    </Typography>
    <Typography className={`break-words ${accent}`}>{value || '—'}</Typography>
  </div>
)

const RelationCard = ({ icon, title, primary, secondary, children }) => (
  <Card variant='outlined'>
    <CardContent className='flex h-full flex-col gap-3'>
      <div className='flex items-center gap-3'>
        <span className='flex size-10 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
          <i className={`${icon} text-xl`} />
        </span>
        <div className='min-is-0'>
          <Typography variant='caption' color='text.secondary'>
            {title}
          </Typography>
          <Typography className='truncate font-medium'>{primary || '—'}</Typography>
          {secondary && (
            <Typography variant='caption' color='text.secondary' className='block truncate'>
              {secondary}
            </Typography>
          )}
        </div>
      </div>
      {children}
    </CardContent>
  </Card>
)

const ProcessingCard = ({ icon, label, children }) => (
  <div className='rounded-lg border border-divider/70 bg-backgroundDefault/40 p-3'>
    <div className='mb-2 flex items-center gap-2 text-textSecondary'>
      <i className={`${icon} text-base`} />
      <Typography variant='caption'>{label}</Typography>
    </div>
    {children}
  </div>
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
    <Dialog open={open} onClose={onClose} fullWidth maxWidth='md'>
      <DialogTitle className='flex items-start justify-between gap-4'>
        <div className='min-is-0'>
          <div className='flex flex-wrap items-center gap-2'>
            <Typography variant='h5'>{income?.name || dictionary.detail.title}</Typography>
            {income && (
              <Chip
                size='small'
                variant='tonal'
                color={STATUS_COLORS[income.status] || 'secondary'}
                label={dictionary.status[income.status] || income.status}
              />
            )}
          </div>
          <Typography color='text.secondary'>{income?.income_type?.label || dictionary.common.loading}</Typography>
        </div>
        <div className='flex items-center gap-1'>
          {canUpdate && income && (
            <Button
              size='small'
              variant='tonal'
              startIcon={<i className='tabler-edit' />}
              onClick={() => onEdit(income)}
            >
              {dictionary.actions.edit}
            </Button>
          )}
          <IconButton onClick={onClose} aria-label={dictionary.actions.close}>
            <i className='tabler-x' />
          </IconButton>
        </div>
      </DialogTitle>
      <DialogContent dividers className='min-bs-[520px]'>
        {loading ? (
          <DetailSkeleton />
        ) : error ? (
          <Alert severity='error'>{error}</Alert>
        ) : income ? (
          <div className='flex flex-col gap-5'>
            <Card variant='outlined'>
              <CardContent>
                <Typography variant='h6' className='mb-4'>
                  {dictionary.detail.financial}
                </Typography>
                <div className='grid grid-cols-2 gap-4 md:grid-cols-4'>
                  <InfoItem
                    label={dictionary.fields.totalAmount}
                    value={
                      <DualCurrencyAmount
                        amount={income.total_amount}
                        amountBase={income.amount_base}
                        currency={income.currency}
                        exchangeRate={income.exchange_rate}
                        locale={locale}
                        primaryClassName='text-primary'
                      />
                    }
                  />
                  <InfoItem
                    label={dictionary.fields.paidAmount}
                    value={
                      <DualCurrencyAmount
                        amount={income.paid_amount}
                        currency={income.currency}
                        exchangeRate={income.exchange_rate}
                        locale={locale}
                        primaryClassName='text-success'
                      />
                    }
                  />
                  <InfoItem
                    label={dictionary.fields.remainingAmount}
                    value={
                      <DualCurrencyAmount
                        amount={income.remind_amount}
                        currency={income.currency}
                        exchangeRate={income.exchange_rate}
                        locale={locale}
                        primaryClassName='text-error'
                      />
                    }
                  />
                  <InfoItem
                    label={dictionary.fields.baseAmount}
                    value={formatCurrency(income.amount_base, locale, baseCurrency)}
                    accent='font-semibold'
                  />
                  <InfoItem label={dictionary.fields.currency} value={income.currency} />
                  <InfoItem label={dictionary.detail.exchangeRate} value={income.exchange_rate} />
                  <InfoItem
                    label={dictionary.fields.totalUsd}
                    value={formatCurrency(income.total_usd, locale, 'USD')}
                  />
                  <InfoItem label={dictionary.fields.reminderDate} value={toDateInputValue(income.remind_date)} />
                </div>
              </CardContent>
            </Card>

            <div>
              <Typography variant='h6' className='mb-3'>
                {dictionary.detail.linkedRecords}
              </Typography>
              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                <RelationCard
                  icon='tabler-building'
                  title={dictionary.detail.client}
                  primary={income.client?.company_name}
                  secondary={
                    income.client
                      ? `${income.client.primary_contact_name} · ${income.client.email}`
                      : dictionary.common.notAvailable
                  }
                />
                <RelationCard
                  icon='tabler-briefcase'
                  title={dictionary.detail.project}
                  primary={income.project?.title}
                  secondary={income.project?.project_code || dictionary.common.notAvailable}
                />
                <RelationCard
                  icon='tabler-file-certificate'
                  title={dictionary.detail.contract}
                  primary={income.contract?.title}
                  secondary={income.contract?.contract_number || dictionary.common.notAvailable}
                />
                <RelationCard
                  icon='tabler-file-invoice'
                  title={dictionary.detail.invoice}
                  primary={income.invoice?.invoice_number}
                  secondary={
                    income.invoice
                      ? `${formatCurrency(income.invoice.amount, locale, income.invoice.currency)} · ${toDateInputValue(income.invoice.due_date)}`
                      : dictionary.common.notAvailable
                  }
                />
              </div>
            </div>

            <Card variant='outlined'>
              <CardContent>
                <Typography variant='h6' className='mb-4'>
                  {dictionary.detail.processing}
                </Typography>
                <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
                  <ProcessingCard icon='tabler-credit-card' label={dictionary.fields.paymentMethod}>
                    <Chip
                      size='small'
                      variant='tonal'
                      color='primary'
                      label={
                        formatPaymentMethod(income.payment_method?.label || income.payment_method?.value) ||
                        dictionary.common.notAvailable
                      }
                    />
                  </ProcessingCard>
                  <ProcessingCard icon='tabler-calendar-check' label={dictionary.fields.paymentDate}>
                    <Typography className='font-medium'>
                      {toDateInputValue(income.payment_date) || dictionary.common.notAvailable}
                    </Typography>
                  </ProcessingCard>
                  <ProcessingCard icon='tabler-receipt' label={dictionary.detail.receiptVoucher}>
                    <Typography className='break-words font-medium'>
                      {income.receipt_voucher_number || dictionary.common.notAvailable}
                    </Typography>
                  </ProcessingCard>
                </div>
                <div className='mt-3 grid grid-cols-1 gap-3 md:grid-cols-[240px_1fr]'>
                  <div className='flex items-center gap-3 rounded-lg border border-divider/70 bg-backgroundDefault/40 p-3'>
                    <UserAvatar user={income.received_by || { name: dictionary.common.unassigned }} size={48} />
                    <div className='min-is-0'>
                      <Typography variant='caption' color='text.secondary'>
                        {dictionary.detail.receiver}
                      </Typography>
                      <Typography className='truncate font-medium'>
                        {income.received_by?.full_name || dictionary.common.unassigned}
                      </Typography>
                      <Typography variant='caption' color='text.secondary'>
                        {income.received_by?.position}
                      </Typography>
                    </div>
                  </div>
                  <div className='rounded-lg border border-divider/70 bg-backgroundDefault/40 p-3'>
                    <Typography variant='caption' color='text.secondary'>
                      {dictionary.detail.paymentDetails}
                    </Typography>
                    <Typography className='mt-1 whitespace-pre-wrap'>
                      {paymentDetails || dictionary.common.notAvailable}
                    </Typography>
                  </div>
                </div>
                <div className='mt-3 flex flex-wrap gap-2'>
                  <Chip
                    size='small'
                    variant='outlined'
                    icon={<i className='tabler-calendar-plus' />}
                    label={`${dictionary.detail.createdAt}: ${toDateInputValue(income.created_at)}`}
                  />
                  <Chip
                    size='small'
                    variant='outlined'
                    icon={<i className='tabler-refresh' />}
                    label={`${dictionary.detail.updatedAt}: ${toDateInputValue(income.updated_at)}`}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

export default FinanceIncomeDetailModal
