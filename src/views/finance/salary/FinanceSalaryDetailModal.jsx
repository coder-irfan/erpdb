'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'

import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DetailSkeleton from '@/components/dialogs/DetailSkeleton'
import UserAvatar from '@/components/common/UserAvatar'
import useFinanceSalaryDetail from '@/hooks/useFinanceSalaryDetail'
import { parseSalaryTimesheetSummary } from '@/libs/salaryTimesheetSummary'
import { toDateInputValue } from '@/utils/contractDuration'
import { formatCurrency } from '@/utils/formatCurrency'

const InfoItem = ({ label, value }) => (
  <div className='min-is-0 rounded-lg bg-backgroundPaper/70 p-3'>
    <Typography variant='caption' color='text.secondary'>
      {label}
    </Typography>
    <div className='break-words font-medium'>{value || '—'}</div>
  </div>
)

const AmountRow = ({ label, amount, salary, locale, tone = '' }) => (
  <div className='flex items-center justify-between gap-4 border-be border-divider py-3 last:border-0'>
    <Typography color='text.secondary'>{label}</Typography>
    <DualCurrencyAmount
      showConversion
      amount={amount}
      currency={salary.currency}
      exchangeRate={salary.exchange_rate}
      locale={locale}
      primaryClassName={tone}
      className='items-end text-end'
    />
  </div>
)

const SummaryMetric = ({ label, value }) => (
  <div className='rounded-lg bg-actionHover p-3'>
    <Typography variant='caption' color='text.secondary'>
      {label}
    </Typography>
    <Typography className='mt-1 font-semibold'>{value}</Typography>
  </div>
)

const FinanceSalaryDetailModal = ({ open, salaryId, locale, dictionary, refreshKey, onClose }) => {
  const [activeTab, setActiveTab] = useState('employee')

  const { data, loading, error } = useFinanceSalaryDetail({
    open,
    salaryId,
    locale,
    refreshKey,
    fallbackError: dictionary.messages.detailLoadFailed
  })

  const salary = data?.salary
  const print = dictionary.payslip.print
  const processor = salary?.processed_by || salary?.processor_identity
  const timesheetSummary = salary ? parseSalaryTimesheetSummary(salary.timesheet_summary, salary) : null

  useEffect(() => {
    if (open) setActiveTab('employee')
  }, [open, salaryId])

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth='md' slotProps={{ paper: { className: 'flex max-h-[calc(100dvh-1.5rem)] flex-col sm:max-h-[calc(100dvh-3rem)]' } }}>
      <DialogTitle className='flex items-start justify-between gap-4'>
        <div className='flex min-is-0 items-center gap-3'>
          {salary && <UserAvatar user={salary.staff} size={48} />}
          <div className='min-is-0'>
            <Typography variant='h5'>{dictionary.actions.view}</Typography>
            <Typography color='text.secondary' className='truncate'>
              {salary?.staff?.full_name || dictionary.common.notAvailable}
            </Typography>
          </div>
        </div>
        <div className='flex items-center gap-2'>
          {salary && (
            <Chip
              size='small'
              variant='tonal'
              color={salary.status === 'PAID' ? 'success' : salary.status === 'FINALIZED' ? 'info' : 'warning'}
              label={dictionary.status[salary.status] || salary.status}
            />
          )}
          <IconButton onClick={onClose} aria-label={dictionary.actions.close}>
            <i className='tabler-x' />
          </IconButton>
        </div>
      </DialogTitle>
      <DialogContent dividers className='min-h-0 flex-1 overflow-y-auto overscroll-contain'>
        {loading ? (
          <DetailSkeleton rows={7} />
        ) : error ? (
          <Alert severity='error'>{error}</Alert>
        ) : salary ? (
          <div className='flex flex-col gap-5'>
            <Tabs
              value={activeTab}
              onChange={(_, value) => setActiveTab(value)}
              variant='scrollable'
              allowScrollButtonsMobile
              className='rounded-xl border border-divider/70 bg-backgroundPaper px-1.5 sm:px-2'
              sx={{ minHeight: 52, '& .MuiTabs-flexContainer': { gap: { xs: 0.5, sm: 1 } }, '& .MuiTab-root': { minHeight: 52, minWidth: 'auto', px: { xs: 1.5, sm: 2.25 } } }}
            >
              <Tab
                value='employee'
                icon={<i className='tabler-user' />}
                iconPosition='start'
                label={dictionary.detailTabs.employee}
              />
              <Tab
                value='compensation'
                icon={<i className='tabler-cash' />}
                iconPosition='start'
                label={dictionary.detailTabs.compensation}
              />
              <Tab
                value='timesheet'
                icon={<i className='tabler-clock-hour-4' />}
                iconPosition='start'
                label={dictionary.detailTabs.timesheet}
              />
            </Tabs>

            {activeTab === 'employee' && (
              <div className='flex flex-col gap-4'>
                <Card className='bg-actionHover shadow-none'>
                  <CardContent className='p-4'>
                    <Typography variant='h6' className='mb-4'>
                      {print.employeeInformation}
                    </Typography>
                    <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3'>
                      <InfoItem label={print.staffMember} value={salary.staff.full_name} />
                      <InfoItem label={print.position} value={salary.staff.position} />
                      <InfoItem label={print.employeeId} value={salary.staff.id} />
                      <InfoItem label={dictionary.payslip.payrollMonth} value={salary.timesheet_month} />
                      <InfoItem label={dictionary.fields.paymentDate} value={toDateInputValue(salary.payment_date)} />
                      <InfoItem label={dictionary.fields.processor} value={processor?.full_name} />
                    </div>
                  </CardContent>
                </Card>
                <Card className='bg-actionHover shadow-none'>
                  <CardContent className='p-4'>
                    <Typography variant='h6' className='mb-4'>
                      {print.attendanceRate}
                    </Typography>
                    <div className='grid grid-cols-2 gap-4 sm:grid-cols-4'>
                      <InfoItem label={print.totalDays} value={String(salary.total_month_days)} />
                      <InfoItem label={print.daysWorked} value={String(salary.worked_days)} />
                      <InfoItem label={print.offDays} value={String(salary.off_days)} />
                      <InfoItem
                        label={print.dailyRate}
                        value={formatCurrency(salary.base_daily_rate, locale, salary.currency)}
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === 'compensation' && (
              <div className='flex flex-col gap-4'>
                <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
                  <Card className='bg-actionHover shadow-none'>
                    <CardContent className='p-4'>
                      <Typography variant='h6'>{dictionary.payslip.earnings}</Typography>
                      <AmountRow
                        label={dictionary.payslip.baseSalary}
                        amount={salary.base_salary}
                        salary={salary}
                        locale={locale}
                      />
                      <AmountRow
                        label={dictionary.payslip.earnedPay}
                        amount={salary.earned_salary}
                        salary={salary}
                        locale={locale}
                      />
                      <AmountRow
                        label={dictionary.payslip.bonus}
                        amount={salary.bonus_amount}
                        salary={salary}
                        locale={locale}
                        tone='text-success'
                      />
                    </CardContent>
                  </Card>
                  <Card className='bg-actionHover shadow-none'>
                    <CardContent className='p-4'>
                      <Typography variant='h6'>{dictionary.payslip.deductions}</Typography>
                      <AmountRow
                        label={dictionary.payslip.loan}
                        amount={salary.loan_deduction}
                        salary={salary}
                        locale={locale}
                        tone='text-error'
                      />
                      <AmountRow
                        label={`${dictionary.payslip.offDays} (${salary.unpaid_leave_days || 0} ${dictionary.common.days || 'days'})`}
                        amount={salary.unpaid_leave_deduction}
                        salary={salary}
                        locale={locale}
                        tone='text-error'
                      />
                    </CardContent>
                  </Card>
                </div>

                <Card className='bg-actionHover shadow-none'>
                  <CardContent className='flex flex-wrap items-center justify-between gap-4 p-4'>
                    <div>
                      <Typography variant='caption' color='text.secondary'>
                        {dictionary.payslip.netPayable}{' '}
                      </Typography>
                      <DualCurrencyAmount
                        showConversion
                        amount={salary.payable_amount}
                        amountBase={salary.amount_base}
                        currency={salary.currency}
                        exchangeRate={salary.exchange_rate}
                        locale={locale}
                        primaryClassName='text-xl font-semibold text-primary'
                      />
                    </div>
                    <InfoItem label={dictionary.fields.exchangeRate} value={salary.exchange_rate} />
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === 'timesheet' && (
              <Card className='bg-actionHover shadow-none'>
                <CardContent className='p-4'>
                  <Typography variant='h6' className='mb-4'>
                    {dictionary.detailTabs.timesheet}
                  </Typography>
                  {salary.timesheet_summary ? (
                    <>
                      <div className='grid grid-cols-2 gap-3 sm:grid-cols-3'>
                        <SummaryMetric label={dictionary.detailTabs.workingDays} value={dictionary.detailTabs.days.replace('{count}', timesheetSummary.workingDays ?? '---')} />
                        <SummaryMetric label={dictionary.detailTabs.payableDays} value={dictionary.detailTabs.days.replace('{count}', timesheetSummary.payableDays ?? '---')} />
                        <SummaryMetric
                          label={dictionary.detailTabs.absentLeave}
                          value={dictionary.detailTabs.absentLeaveValue
                            .replace('{absent}', timesheetSummary.absentDays ?? '---')
                            .replace('{paid}', timesheetSummary.paidLeaveDays ?? 0)}
                        />
                      </div>
                      {(timesheetSummary.contractNumber || timesheetSummary.unpaidDays !== null) && (
                        <div className='mt-4 flex flex-wrap gap-2'>
                          {timesheetSummary.contractNumber && (
                            <Chip
                              size='small'
                              variant='tonal'
                              color='primary'
                              label={dictionary.detailTabs.contractRef.replace('{number}', timesheetSummary.contractNumber)}
                            />
                          )}
                          {timesheetSummary.unpaidDays !== null && (
                            <Chip
                              size='small'
                              variant='tonal'
                              color='warning'
                              label={dictionary.detailTabs.unpaidDays.replace('{count}', timesheetSummary.unpaidDays)}
                            />
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <Typography color='text.secondary'>{dictionary.detailTabs.noTimesheet}</Typography>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

export default FinanceSalaryDetailModal
