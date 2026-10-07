'use client'

import { useEffect, useMemo, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'

import { getInvoiceDetail } from '@/actions/invoices'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DetailSkeleton from '@/components/dialogs/DetailSkeleton'
import PhoneNumber from '@/components/common/PhoneNumber'
import { formatDisplayDate } from '@/utils/afghanDate'

import PaymentReceiptModal from './PaymentReceiptModal'

const STATUS_COLORS = {
  PAID: 'success',
  PARTIALLY_PAID: 'info',
  UNPAID: 'warning',
  OVERDUE: 'error',
  CANCELLED: 'secondary'
}

const formatPaymentMethod = payment => {
  const method = payment?.payment_method?.label || payment?.payment_method?.value

  if (!method) return '—'

  return method
    .toLowerCase()
    .split(/[_\s-]+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

const Detail = ({ label, value, valueClassName = '' }) => (
  <div className='min-is-0'>
    <Typography variant='caption' color='text.secondary' className='block'>
      {label}
    </Typography>
    <Typography variant='body2' className={`mt-1 break-words font-semibold ${valueClassName}`}>
      {value || '—'}
    </Typography>
  </div>
)

const Metric = ({ label, amount, invoice, locale, tone }) => (
  <div className='min-is-0 rounded-lg border border-divider bg-actionHover p-3 sm:p-4'>
    <Typography variant='caption' color='text.secondary' className='block'>
      {label}
    </Typography>
    <DualCurrencyAmount
      showConversion
      amount={amount}
      currency={invoice.currency}
      exchangeRate={invoice.exchange_rate}
      locale={locale}
      className='mt-1'
      primaryClassName={tone}
    />
  </div>
)

const InvoiceDetailModal = ({
  open,
  invoiceId,
  refreshKey,
  locale,
  dictionary,
  canRecordPayment,
  canPrint,
  onClose,
  onPrint,
  onPay
}) => {
  const [invoice, setInvoice] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('overview')
  const [receiptPaymentId, setReceiptPaymentId] = useState(null)

  useEffect(() => {
    if (!open || !invoiceId) return

    let active = true

    setActiveTab('overview')

    const load = async () => {
      setLoading(true)
      setError('')
      const result = await getInvoiceDetail(invoiceId, { locale })

      if (!active) return
      if (result.success) setInvoice(result.data)
      else setError(result.error || dictionary.messages.loadFailed)
      setLoading(false)
    }

    load()

    return () => {
      active = false
    }
  }, [dictionary.messages.loadFailed, invoiceId, locale, open, refreshKey])

  const payments = invoice?.payment_incomes || []

  const lineItems = useMemo(() => {
    if (!invoice) return []

    if (invoice.invoice_type === 'DIRECT') return invoice.items

    return [
      {
        id: invoice.id,
        description: `${invoice.contract?.title || dictionary.types.directSales} (${dictionary.details.installment})`,
        quantity: '1',
        unit_price: invoice.amount,
        total_amount: invoice.amount
      }
    ]
  }, [dictionary.details.installment, dictionary.types.directSales, invoice])

  const showRecordPayment =
    canRecordPayment &&
    Number(invoice?.remaining_balance) > 0.005 &&
    !['PAID', 'CANCELLED'].includes(invoice?.status.value)

  const displayStatus = invoice?.is_overdue ? 'OVERDUE' : invoice?.status.value
  const remainingBalance = invoice?.status.value === 'PAID' ? 0 : invoice?.remaining_balance

  return (
    <>
      <Dialog open={open} onClose={onClose} fullWidth maxWidth='lg'>
        <DialogTitle component='div' className='flex items-start justify-between gap-4 p-4 sm:p-6'>
          <div className='min-is-0'>
            <div className='mb-2 flex flex-wrap items-center gap-2'>
              <Typography variant='h5' className='break-words text-xl font-semibold sm:text-2xl'>
                {invoice ? `#${invoice.invoice_number}` : dictionary.details.title}
              </Typography>
              {invoice && (
                <>
                  <Chip
                    size='small'
                    variant='tonal'
                    color={invoice.invoice_type === 'DIRECT' ? 'info' : 'primary'}
                    label={
                      invoice.invoice_type === 'DIRECT' ? dictionary.types.directBadge : dictionary.types.contractBadge
                    }
                  />
                  <Chip
                    size='small'
                    variant='tonal'
                    color={STATUS_COLORS[displayStatus] || 'default'}
                    label={invoice.is_overdue ? dictionary.status.OVERDUE : invoice.status.label}
                  />
                </>
              )}
            </div>
            <Typography variant='body2' color='text.secondary' className='break-words'>
              {invoice
                ? `${invoice.contract?.contract_number || dictionary.types.directSales} • ${invoice.client.company_name}`
                : dictionary.common?.loading || 'Loading...'}
            </Typography>
          </div>
          <IconButton onClick={onClose} aria-label={dictionary.actions.close} className='shrink-0'>
            <i className='tabler-x' />
          </IconButton>
        </DialogTitle>

        <DialogContent
          dividers
          className='min-h-0 max-h-[75vh] overflow-y-auto scroll-smooth overscroll-contain p-4 sm:p-6'
        >
          {loading && <DetailSkeleton />}
          {!loading && error && <Alert severity='error'>{error}</Alert>}
          {!loading && invoice && (
            <div className='space-y-6'>
              <Tabs
                value={activeTab}
                onChange={(_, value) => setActiveTab(value)}
                variant='scrollable'
                className='border-be border-divider'
              >
                <Tab
                  value='overview'
                  icon={<i className='tabler-file-description' />}
                  iconPosition='start'
                  label={dictionary.details.overviewTab}
                />
                <Tab
                  value='payments'
                  icon={<i className='tabler-credit-card-pay' />}
                  iconPosition='start'
                  label={dictionary.details.paymentsTab}
                />
              </Tabs>

              {activeTab === 'overview' ? (
                <div className='space-y-6'>
                  <section className='rounded-xl border border-divider bg-backgroundPaper p-4 shadow-sm sm:p-5'>
                    <div className='flex min-is-0 items-start gap-3'>
                      <span className='flex size-10 shrink-0 items-center justify-center rounded-lg bg-infoLighter text-info'>
                        <i className='tabler-building text-lg' />
                      </span>
                      <div className='min-is-0 space-y-2'>
                        <Typography className='break-words text-base font-semibold'>
                          {invoice.client.company_name}
                        </Typography>
                        <div className='flex min-is-0 items-center gap-2 text-textSecondary'>
                          <i className='tabler-user text-base' />
                          <Typography variant='body2' className='break-words'>
                            {invoice.client.primary_contact_name || '—'}
                          </Typography>
                        </div>
                        <div className='flex flex-wrap items-center gap-x-4 gap-y-2 text-textSecondary'>
                          <span className='flex min-is-0 items-center gap-2'>
                            <i className='tabler-mail text-base' />
                            <Typography variant='body2' className='break-all' dir='ltr'>
                              {invoice.client.email || '—'}
                            </Typography>
                          </span>
                          <span className='flex items-center gap-2'>
                            <i className='tabler-phone text-base' />
                            <Typography variant='body2'>
                              <PhoneNumber value={invoice.client.phone} withActions={false} />
                            </Typography>
                          </span>
                        </div>
                      </div>
                    </div>
                  </section>

                  <section className='grid grid-cols-2 gap-4 rounded-lg bg-actionHover/50 p-4'>
                    <Detail label={dictionary.fields.issueDate} value={formatDisplayDate(invoice.issued_date, locale)} />
                    <Detail label={dictionary.fields.dueDate} value={formatDisplayDate(invoice.due_date, locale)} />
                  </section>

                  <section className='rounded-xl border border-divider bg-backgroundPaper p-4 shadow-sm sm:p-5'>
                    <div className='mb-4 flex items-center gap-2'>
                      <i className='tabler-list-details text-lg text-primary' />
                      <Typography variant='subtitle1' className='font-semibold'>
                        {dictionary.details.lineItems}
                      </Typography>
                    </div>

                    <div className='hidden overflow-x-auto md:block'>
                      <table className='w-full min-w-[700px] text-sm'>
                        <thead className='border-be border-divider bg-actionHover'>
                          <tr>
                            <th className='px-4 py-3 text-start font-semibold'>{dictionary.details.description}</th>
                            <th className='px-4 py-3 text-start font-semibold'>{dictionary.fields.dueDate}</th>
                            <th className='px-4 py-3 text-end font-semibold'>{dictionary.direct.unitPrice}</th>
                            <th className='px-4 py-3 text-end font-semibold'>{dictionary.direct.quantity}</th>
                            <th className='px-4 py-3 text-end font-semibold'>{dictionary.fields.amount}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {lineItems.map(item => (
                            <tr key={item.id} className='border-be border-divider last:border-0'>
                              <td className='px-4 py-3 font-medium'>{item.description}</td>
                              <td className='px-4 py-3'>{formatDisplayDate(invoice.due_date, locale)}</td>
                              <td className='px-4 py-3 text-end'>
                                <DualCurrencyAmount
                                  amount={item.unit_price}
                                  currency={invoice.currency}
                                  exchangeRate={invoice.exchange_rate}
                                  locale={locale}
                                  className='items-end'
                                />
                              </td>
                              <td className='px-4 py-3 text-end'>{item.quantity}</td>
                              <td className='px-4 py-3 text-end'>
                                <DualCurrencyAmount
                                  showConversion
                                  amount={item.total_amount}
                                  currency={invoice.currency}
                                  exchangeRate={invoice.exchange_rate}
                                  locale={locale}
                                  className='items-end'
                                  primaryClassName='text-primary'
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className='space-y-3 md:hidden'>
                      {lineItems.map(item => (
                        <div key={item.id} className='space-y-2 rounded-lg border border-divider p-3'>
                          <Typography variant='body2' className='font-semibold'>
                            {item.description}
                          </Typography>
                          <div className='flex items-end justify-between gap-3'>
                            <div>
                              <Typography variant='caption' color='text.secondary' className='block'>
                                {dictionary.fields.dueDate}
                              </Typography>
                              <Typography variant='body2'>{formatDisplayDate(invoice.due_date, locale)}</Typography>
                            </div>
                            <DualCurrencyAmount
                              showConversion
                              amount={item.total_amount}
                              currency={invoice.currency}
                              exchangeRate={invoice.exchange_rate}
                              locale={locale}
                              className='items-end text-end'
                              primaryClassName='text-primary'
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              ) : (
                <section className='space-y-6 rounded-xl border border-divider bg-backgroundPaper p-4 shadow-sm sm:p-6'>
                  <div className='flex items-center gap-2'>
                    <i className='tabler-calculator text-lg text-primary' />
                    <Typography variant='subtitle1' className='font-semibold'>
                      {dictionary.details.paymentBreakdown}
                    </Typography>
                  </div>

                  <div className='grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4'>
                    <Metric
                      label={dictionary.fields.totalInvoiceAmount}
                      amount={invoice.amount}
                      invoice={invoice}
                      locale={locale}
                      tone='text-primary'
                    />
                    <Metric
                      label={dictionary.fields.totalAmountPaid}
                      amount={invoice.paid_amount}
                      invoice={invoice}
                      locale={locale}
                      tone='text-success'
                    />
                    <Metric
                      label={dictionary.fields.remainingBalance}
                      amount={remainingBalance}
                      invoice={invoice}
                      locale={locale}
                      tone='text-warning'
                    />
                  </div>

                  <div className='mt-4 space-y-3'>
                    <Typography variant='subtitle2'>{dictionary.payment.history}</Typography>
                    {payments.length === 0 ? (
                      <div className='rounded-lg border border-dashed border-divider bg-backgroundDefault/50 py-8 text-center text-textSecondary'>
                        {dictionary.payment.noPayments}
                      </div>
                    ) : (
                      <div className='overflow-x-auto rounded-lg border border-divider'>
                        <table className='w-full min-w-[640px] text-sm'>
                          <thead className='border-be border-divider bg-actionHover'>
                            <tr>
                              <th className='px-4 py-3 text-start font-semibold'>{dictionary.payment.date}</th>
                              <th className='px-4 py-3 text-start font-semibold'>{dictionary.payment.method}</th>
                              <th className='px-4 py-3 text-end font-semibold'>{dictionary.payment.amount}</th>
                              <th className='px-4 py-3 text-start font-semibold'>{dictionary.payment.notes}</th>
                              {canPrint && (
                                <th className='px-4 py-3 text-end font-semibold'>{dictionary.table.actions}</th>
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {payments.map(payment => (
                              <tr key={payment.id} className='border-be border-divider last:border-0'>
                                <td className='px-4 py-3'>{formatDisplayDate(payment.payment_date, locale)}</td>
                                <td className='px-4 py-3'>{formatPaymentMethod(payment)}</td>
                                <td className='px-4 py-3 text-end'>
                                  <DualCurrencyAmount
                                    showConversion
                                    amount={payment.paid_amount}
                                    amountBase={payment.amount_base}
                                    currency={payment.currency}
                                    exchangeRate={payment.exchange_rate}
                                    locale={locale}
                                    className='items-end'
                                  />
                                </td>
                                <td className='max-w-64 px-4 py-3 text-textSecondary'>{payment.notes || '—'}</td>
                                {canPrint && (
                                  <td className='px-4 py-3 text-end'>
                                    <Button
                                      size='small'
                                      variant='tonal'
                                      startIcon={<i className='tabler-printer' />}
                                      onClick={() => setReceiptPaymentId(payment.id)}
                                    >
                                      {dictionary.receipt.printAction}
                                    </Button>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>
          )}
        </DialogContent>

        <DialogActions className='flex-wrap gap-2 border-bs border-divider p-4 sm:px-6'>
          {invoice && canPrint && (
            <Button variant='tonal' startIcon={<i className='tabler-printer' />} onClick={() => onPrint(invoice)}>
              {dictionary.actions.printDownload}
            </Button>
          )}
          {invoice && showRecordPayment && (
            <Button
              variant='contained'
              color='success'
              startIcon={<i className='tabler-cash' />}
              onClick={() => onPay(invoice)}
            >
              {dictionary.actions.recordPayment}
            </Button>
          )}
        </DialogActions>
      </Dialog>
      <PaymentReceiptModal
        open={Boolean(receiptPaymentId)}
        paymentId={receiptPaymentId}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setReceiptPaymentId(null)}
      />
    </>
  )
}

export default InvoiceDetailModal
