'use client'

import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'

import UserAvatar from '@/components/common/UserAvatar'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import { useCurrency } from '@/contexts/CurrencyContext'
import { formatDisplayDate } from '@/utils/afghanDate'
import { formatCurrency } from '@/utils/formatCurrency'
import { formatLedgerText, formatPaymentMethod } from '@/utils/ledgerDisplay'

const DetailItem = ({ label, value, className = '' }) => (
  <div className='min-is-0 rounded-xl border border-divider/70 bg-backgroundPaper px-3 py-2.5 sm:px-3.5 sm:py-3'>
    <Typography
      variant='caption'
      color='text.secondary'
      className='block text-[11px] font-semibold uppercase tracking-wide'
    >
      {label}
    </Typography>
    <Typography
      color='text.primary'
      className={`mt-1 break-words text-sm font-medium leading-6 sm:text-[0.9375rem] ${className}`}
    >
      {value || '—'}
    </Typography>
  </div>
)

const FinanceLoanDetailModal = ({ open, loan, locale, dictionary, onClose }) => {
  const { currentCurrency } = useCurrency()

  if (!loan) return null

  const borrower = loan.staff?.full_name || loan.entity_name

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth='lg'
      slotProps={{
        paper: { className: 'flex max-h-[calc(100dvh-1.5rem)] flex-col rounded-2xl sm:max-h-[calc(100dvh-3rem)]' }
      }}
    >
      <DialogTitle className='flex items-start justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5'>
        <div className='min-is-0'>
          <Typography variant='h6' className='font-semibold'>
            {dictionary.detail.title}
          </Typography>
          <Typography variant='body2' color='text.secondary' className='mt-0.5 truncate'>
            {loan.loan_number} · {borrower}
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
        <div className='flex flex-col gap-4 sm:gap-5'>
          <div className='flex items-start justify-between gap-3 rounded-2xl border border-divider/70 bg-backgroundPaper p-4 shadow-sm sm:p-5'>
            <div className='flex min-is-0 flex-1 items-center gap-3'>
              {loan.staff ? (
                <UserAvatar user={loan.staff} size={64} />
              ) : (
                <span className='flex size-16 shrink-0 items-center justify-center rounded-2xl bg-primaryLighter text-primary'>
                  <i className='tabler-building-bank text-3xl' />
                </span>
              )}
              <div className='min-is-0'>
                <Typography variant='h5' className='truncate font-semibold sm:text-2xl'>
                  {loan.loan_number}
                </Typography>
                <Typography variant='body2' color='text.secondary' className='mt-0.5 truncate'>
                  {borrower}
                </Typography>
                <div className='mt-2 flex flex-wrap gap-2'>
                  <Chip size='small' variant='tonal' color='primary' label={loan.status.label} />
                  <Chip size='small' variant='tonal' color='secondary' label={dictionary.types[loan.loan_type]} />
                </div>
              </div>
            </div>
          </div>

          <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
            <Typography variant='subtitle1' className='mb-3 font-semibold sm:mb-4'>
              {dictionary.detail.financial}
            </Typography>
            <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4'>
              <DetailItem
                label={dictionary.fields.total}
                value={
                  <DualCurrencyAmount
                    showConversion
                    amount={loan.total_amount}
                    amountBase={loan.amount_base}
                    currency={loan.currency}
                    exchangeRate={loan.exchange_rate}
                    locale={locale}
                  />
                }
              />
              <DetailItem
                label={loan.loan_type === 'CORPORATE' ? dictionary.table.monthlyPayment : dictionary.fields.monthly}
                value={
                  <DualCurrencyAmount
                    showConversion
                    amount={loan.monthly_deduction}
                    currency={loan.currency}
                    exchangeRate={loan.exchange_rate}
                    locale={locale}
                  />
                }
              />
              <DetailItem
                label={dictionary.fields.repaid}
                value={
                  <DualCurrencyAmount
                    showConversion
                    amount={loan.repaid_amount}
                    currency={loan.currency}
                    exchangeRate={loan.exchange_rate}
                    locale={locale}
                    primaryClassName='text-success'
                  />
                }
                className='text-success'
              />
              {loan.loan_type === 'CORPORATE' ? (
                <>
                  <DetailItem
                    label={dictionary.table.principalOutstanding}
                    value={
                      <DualCurrencyAmount
                        showConversion
                        amount={loan.principal_outstanding}
                        currency={loan.currency}
                        exchangeRate={loan.exchange_rate}
                        locale={locale}
                        primaryClassName='text-error'
                      />
                    }
                    className='text-error'
                  />
                  <DetailItem
                    label={dictionary.table.futureInterest}
                    value={
                      <DualCurrencyAmount
                        showConversion
                        amount={loan.future_interest}
                        currency={loan.currency}
                        exchangeRate={loan.exchange_rate}
                        locale={locale}
                        primaryClassName='text-warning'
                      />
                    }
                    className='text-warning'
                  />
                </>
              ) : (
                <DetailItem
                  label={dictionary.fields.remaining}
                  value={
                    <DualCurrencyAmount
                      showConversion
                      amount={loan.remaining_balance}
                      currency={loan.currency}
                      exchangeRate={loan.exchange_rate}
                      locale={locale}
                      primaryClassName='text-error'
                    />
                  }
                  className='text-error'
                />
              )}
              <DetailItem
                label={dictionary.fields.amountBase}
                value={formatCurrency(loan.amount_base, locale, 'AFN')}
              />
              <DetailItem label={dictionary.fields.exchangeRate} value={loan.exchange_rate} />
              <DetailItem label={dictionary.fields.currency} value={loan.currency} />
              <DetailItem label={dictionary.fields.issueDate} value={formatDisplayDate(loan.issue_date, locale)} />
            </div>
          </section>

          <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
            <Typography variant='subtitle1' className='mb-3 font-semibold sm:mb-4'>
              {loan.loan_type === 'CORPORATE' ? dictionary.detail.lender : dictionary.detail.borrower}
            </Typography>
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              <div className='flex min-is-0 items-center gap-3 rounded-xl border border-divider/70 bg-backgroundPaper px-3 py-2.5 sm:px-3.5 sm:py-3'>
                <UserAvatar user={loan.staff || { name: borrower }} size={48} />
                <div className='min-is-0'>
                  <Typography className='truncate font-semibold'>{borrower}</Typography>
                  <Typography variant='body2' color='text.secondary' className='truncate'>
                    {loan.staff?.position || dictionary.types[loan.loan_type]}
                  </Typography>
                </div>
              </div>
              <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3'>
                <DetailItem
                  label={dictionary.fields.approver}
                  value={loan.approved_by?.full_name || dictionary.common.notAvailable}
                />
                <DetailItem label={dictionary.fields.status} value={loan.status.label} />
              </div>
            </div>
          </section>

          {loan.reason && (
            <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
              <Typography variant='subtitle1' className='mb-2 font-semibold'>
                {dictionary.fields.reason}
              </Typography>
              <Typography color='text.secondary' className='whitespace-pre-wrap leading-6'>
                {loan.reason}
              </Typography>
            </section>
          )}

          {loan.loan_type === 'CORPORATE' && loan.repayment_schedule?.length > 0 && (
            <section className='overflow-hidden rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
              <div className='border-be border-divider px-3.5 py-3.5 sm:px-5 sm:py-4'>
                <Typography variant='subtitle1' className='font-semibold'>
                  {dictionary.form.amortizationSchedule}
                </Typography>
                <Typography variant='body2' color='text.secondary' className='mt-1'>
                  {dictionary.form.amountsIn.replace('{currency}', currentCurrency)}
                </Typography>
              </div>
              <div className='hidden lg:block'>
                <table className='w-full table-fixed text-sm'>
                  <thead className='bg-actionHover/60 text-xs text-textSecondary'>
                    <tr>
                      <th className='w-14 px-4 py-3 text-start font-semibold'>#</th>
                      <th className='px-3 py-3 text-start font-semibold'>{dictionary.schedule.due}</th>
                      <th className='px-3 py-3 text-end font-semibold'>{dictionary.schedule.principal}</th>
                      <th className='px-3 py-3 text-end font-semibold'>{dictionary.schedule.interest}</th>
                      <th className='px-3 py-3 text-end font-semibold'>{dictionary.schedule.payment}</th>
                      <th className='px-4 py-3 text-end font-semibold'>{dictionary.schedule.balance}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loan.repayment_schedule.map(row => (
                      <tr key={row.id} className='border-bs border-divider last:border-0'>
                        <td className='px-4 py-3 font-medium'>{row.installment_number}</td>
                        <td className='px-3 py-3'>{formatDisplayDate(row.due_date, locale)}</td>
                        <td className='px-3 py-3 text-end'>
                          <DualCurrencyAmount
                            amount={row.principal_amount}
                            currency={loan.currency}
                            exchangeRate={loan.exchange_rate}
                            locale={locale}
                            className='items-end'
                          />
                        </td>
                        <td className='px-3 py-3 text-end'>
                          <DualCurrencyAmount
                            amount={row.interest_amount}
                            currency={loan.currency}
                            exchangeRate={loan.exchange_rate}
                            locale={locale}
                            className='items-end'
                          />
                        </td>
                        <td className='px-3 py-3 text-end font-semibold text-primary'>
                          <DualCurrencyAmount
                            amount={row.payment_amount}
                            currency={loan.currency}
                            exchangeRate={loan.exchange_rate}
                            locale={locale}
                            className='items-end'
                          />
                        </td>
                        <td className='px-4 py-3 text-end'>
                          <DualCurrencyAmount
                            amount={row.remaining_principal}
                            currency={loan.currency}
                            exchangeRate={loan.exchange_rate}
                            locale={locale}
                            className='items-end'
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className='flex flex-col gap-3 p-3 sm:p-4 lg:hidden'>
                {loan.repayment_schedule.map(row => (
                  <div key={row.id} className='rounded-xl border border-divider/70 bg-backgroundDefault/40 p-3'>
                    <div className='mb-3 flex items-center justify-between gap-3'>
                      <Typography className='font-semibold'>#{row.installment_number}</Typography>
                      <Typography variant='body2' color='text.secondary'>
                        {formatDisplayDate(row.due_date, locale)}
                      </Typography>
                    </div>
                    <div className='grid grid-cols-2 gap-2.5'>
                      <DetailItem
                        label={dictionary.schedule.principal}
                        value={
                          <DualCurrencyAmount
                            amount={row.principal_amount}
                            currency={loan.currency}
                            exchangeRate={loan.exchange_rate}
                            locale={locale}
                          />
                        }
                      />
                      <DetailItem
                        label={dictionary.schedule.interest}
                        value={
                          <DualCurrencyAmount
                            amount={row.interest_amount}
                            currency={loan.currency}
                            exchangeRate={loan.exchange_rate}
                            locale={locale}
                          />
                        }
                      />
                      <DetailItem
                        label={dictionary.schedule.payment}
                        value={
                          <DualCurrencyAmount
                            amount={row.payment_amount}
                            currency={loan.currency}
                            exchangeRate={loan.exchange_rate}
                            locale={locale}
                          />
                        }
                        className='text-primary'
                      />
                      <DetailItem
                        label={dictionary.schedule.balance}
                        value={
                          <DualCurrencyAmount
                            amount={row.remaining_principal}
                            currency={loan.currency}
                            exchangeRate={loan.exchange_rate}
                            locale={locale}
                          />
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {loan.repayments?.length > 0 && (
            <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
              <Typography variant='subtitle1' className='mb-3 font-semibold sm:mb-4'>
                {dictionary.detail.repaymentLedger}
              </Typography>
              <div className='flex flex-col gap-3'>
                {loan.repayments.map(repayment => (
                  <div
                    key={repayment.id}
                    className='grid grid-cols-1 gap-2.5 border-y border-divider py-3.5 sm:grid-cols-2 sm:gap-3 sm:py-4 lg:grid-cols-5'
                  >
                    <DetailItem
                      label={dictionary.detail.date}
                      value={formatDisplayDate(repayment.repayment_date, locale)}
                    />
                    <DetailItem
                      label={dictionary.detail.amount}
                      value={
                        <DualCurrencyAmount
                          showConversion
                          amount={repayment.amount}
                          amountBase={repayment.amount_base}
                          currency={repayment.currency}
                          exchangeRate={repayment.exchange_rate}
                          locale={locale}
                        />
                      }
                    />
                    <DetailItem
                      label={dictionary.detail.paymentMethod}
                      value={
                        (repayment.source === 'REVERSAL' ? dictionary.reversal.title : null) ||
                        formatPaymentMethod(repayment.payment_method || repayment.source) ||
                        formatLedgerText(repayment.source)
                      }
                    />
                    <DetailItem
                      label={dictionary.fields.paymentReference}
                      value={repayment.reference_id || dictionary.common.notAvailable}
                    />
                    <DetailItem
                      label={dictionary.detail.notes}
                      value={formatLedgerText(repayment.notes) || dictionary.common.notAvailable}
                    />
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default FinanceLoanDetailModal
