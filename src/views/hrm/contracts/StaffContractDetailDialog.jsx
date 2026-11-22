'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'

import UserAvatar from '@/components/common/UserAvatar'
import { formatDisplayDate } from '@/utils/afghanDate'
import { formatCurrency } from '@/utils/formatCurrency'
import { formatStatusLabel } from '@/utils/formatStatusLabel'

const STATUS_COLORS = { ACTIVE: 'success', EXPIRED: 'warning', TERMINATED: 'error', DRAFT: 'secondary' }

const DetailItem = ({ label, value }) => (
  <div className='min-is-0 rounded-xl border border-divider/70 bg-backgroundPaper px-3 py-2.5 sm:px-3.5 sm:py-3'>
    <Typography
      variant='caption'
      color='text.secondary'
      className='block text-[11px] font-semibold uppercase tracking-wide'
    >
      {label}
    </Typography>
    <Typography color='text.primary' className='mt-1 break-words text-sm font-medium leading-6 sm:text-[0.9375rem]'>
      {value || '—'}
    </Typography>
  </div>
)

const annualLeaveValue = (days, used, usedLabel) => (
  <>
    {days ?? 'â€”'}{' '}
    <Typography component='span' variant='caption' color='text.secondary' className='text-xs font-normal'>
      ({usedLabel.replace('{count}', String(used ?? 0))})
    </Typography>
  </>
)

const StaffContractDetailDialog = ({ contract, open, locale, dictionary, onClose, onEdit, onViewRelated }) => {
  const [activeTab, setActiveTab] = useState('details')

  useEffect(() => {
    if (open) setActiveTab('details')
  }, [open])

  if (!contract) return null

  const remainingLabel =
    contract.remaining_days === null || contract.remaining_days === undefined
      ? null
      : contract.remaining_days < 0
        ? dictionary.table.daysExpired.replace('{count}', Math.abs(contract.remaining_days))
        : contract.remaining_days === 0
          ? dictionary.table.dueToday
          : dictionary.table.daysRemaining.replace('{count}', contract.remaining_days)

  const relatedContract = contract.renewed_contract || contract.previous_contract

  const relatedLabel = contract.renewed_contract
    ? dictionary.details.scheduledRenewal
    : dictionary.details.currentContract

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
            {dictionary.details.title}
          </Typography>
          <Typography variant='body2' color='text.secondary' className='mt-0.5'>
            {contract.contract_number}
          </Typography>
        </div>
        <IconButton onClick={onClose} aria-label={dictionary.actions.close} className='shrink-0'>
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
              <UserAvatar user={contract.staff} size={64} />
              <div className='min-is-0'>
                <Typography variant='h5' className='truncate font-semibold sm:text-2xl'>
                  {contract.staff.full_name}
                </Typography>
                <Typography variant='body2' color='text.secondary' className='mt-0.5 truncate'>
                  {contract.staff.position}
                </Typography>
                <div className='mt-2 flex flex-wrap gap-2'>
                  <Chip
                    size='small'
                    variant='tonal'
                    color={STATUS_COLORS[contract.status.value] || 'default'}
                    label={formatStatusLabel(
                      contract.status.value,
                      dictionary.status[contract.status.value] || contract.status.label
                    )}
                  />
                  {remainingLabel && contract.remaining_days <= 31 && (
                    <Chip
                      size='small'
                      variant='tonal'
                      color={contract.remaining_days <= 7 ? 'error' : 'warning'}
                      label={remainingLabel}
                    />
                  )}
                </div>
              </div>
            </div>
            {onEdit && (
              <div className='flex shrink-0 items-start'>
                <Button
                  className='detail-dialog-action'
                  size='small'
                  variant='tonal'
                  startIcon={<i className='tabler-edit' />}
                  onClick={() => onEdit(contract)}
                >
                  {dictionary.actions.edit}
                </Button>
              </div>
            )}
          </div>

          {relatedContract && (
            <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-4 shadow-sm sm:p-5'>
              <div className='flex items-start justify-between gap-3'>
                <div className='flex min-is-0 items-start gap-3'>
                  <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-actionHover text-primary'>
                    <i className='tabler-git-branch text-xl' />
                  </span>
                  <div className='min-is-0'>
                    <Typography variant='subtitle1' className='font-semibold'>
                      {dictionary.details.renewalTimeline}
                    </Typography>
                    <Typography variant='body2' color='text.secondary' className='mt-0.5'>
                      {relatedLabel}
                    </Typography>
                    <div className='mt-2 flex flex-wrap items-center gap-2'>
                      <Typography className='font-semibold'>{relatedContract.contract_number}</Typography>
                      <Chip
                        size='small'
                        variant='tonal'
                        color={STATUS_COLORS[relatedContract.status.value] || 'default'}
                        label={formatStatusLabel(
                          relatedContract.status.value,
                          dictionary.status[relatedContract.status.value] || relatedContract.status.label
                        )}
                      />
                    </div>
                    <Typography variant='body2' color='text.secondary' className='mt-1'>
                      {formatDisplayDate(relatedContract.start_date, locale)} —{' '}
                      {formatDisplayDate(relatedContract.end_date, locale)}
                    </Typography>
                  </div>
                </div>
                {onViewRelated && (
                  <Button size='small' variant='tonal' onClick={() => onViewRelated(relatedContract.id)}>
                    {dictionary.actions.view}
                  </Button>
                )}
              </div>
            </section>
          )}

          <Tabs
            value={activeTab}
            onChange={(_, value) => setActiveTab(value)}
            variant='scrollable'
            allowScrollButtonsMobile
            className='rounded-xl border border-divider/70 bg-backgroundPaper px-1.5 sm:px-2'
            sx={{
              minHeight: 52,
              '& .MuiTabs-flexContainer': { gap: { xs: 0.5, sm: 1 } },
              '& .MuiTab-root': { minHeight: 52, minWidth: 'auto', px: { xs: 1.5, sm: 2.25 } }
            }}
          >
            <Tab
              value='details'
              icon={<i className='tabler-list-details' />}
              iconPosition='start'
              label={dictionary.details.title}
            />
            <Tab
              value='contract'
              icon={<i className='tabler-file-text' />}
              iconPosition='start'
              label={dictionary.details.documentSnapshot}
            />
          </Tabs>

          {activeTab === 'details' ? (
            <div className='flex flex-col gap-3 sm:gap-4'>
              <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
                <Typography variant='subtitle1' className='mb-3 font-semibold sm:mb-4'>
                  {dictionary.details.title}
                </Typography>
                <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3'>
                  <DetailItem label={dictionary.fields.staffMember} value={contract.staff.full_name} />
                  <DetailItem label={dictionary.fields.position} value={contract.staff.position} />
                  <DetailItem label={dictionary.fields.contractType} value={contract.contract_type.label} />
                  <DetailItem label={dictionary.fields.template} value={contract.template?.label} />
                  <DetailItem
                    label={dictionary.fields.startDate}
                    value={formatDisplayDate(contract.start_date, locale)}
                  />
                  <DetailItem label={dictionary.fields.endDate} value={formatDisplayDate(contract.end_date, locale)} />
                  <DetailItem label={dictionary.fields.duration} value={contract.duration_label} />
                  <DetailItem
                    label={dictionary.fields.compensationType}
                    value={dictionary.compensation.types[contract.compensation_type] || contract.compensation_type}
                  />
                  <DetailItem
                    label={dictionary.fields.annualLeaveDays}
                    value={annualLeaveValue(
                      contract.annual_leave_days,
                      contract.paid_leave_days_used,
                      dictionary.fields.leaveDaysUsed
                    )}
                  />
                  {contract.compensation_type !== 'PROJECT_ONLY' && (
                    <DetailItem
                      label={dictionary.fields.baseSalary}
                      value={formatCurrency(
                        contract.base_salary,
                        locale,
                        contract.salary_currency || dictionary.currencyCode || 'AFN'
                      )}
                    />
                  )}
                  <DetailItem
                    label={dictionary.fields.exchangeRate}
                    value={contract.salary_currency === 'USD' ? contract.salary_exchange_rate : '1.0000'}
                  />
                  {contract.compensation_type !== 'FIXED' && (
                    <DetailItem
                      label={dictionary.fields.projectPayType}
                      value={
                        contract.project_pay_type === 'PERCENTAGE'
                          ? `${contract.project_pay_value}%`
                          : formatCurrency(contract.project_pay_value, locale, contract.salary_currency || 'AFN')
                      }
                    />
                  )}
                  {contract.compensation_type !== 'FIXED' && (
                    <DetailItem
                      label={dictionary.fields.earningTrigger}
                      value={
                        dictionary.compensation.triggers[contract.project_pay_trigger] || contract.project_pay_trigger
                      }
                    />
                  )}
                </div>
              </section>
            </div>
          ) : (
            <section className='overflow-hidden rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
              <div className='flex items-center gap-3 border-be border-divider/70 bg-actionHover px-4 py-3 sm:px-5 sm:py-4'>
                <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primaryLighter text-primary'>
                  <i className='tabler-file-text text-xl' />
                </span>
                <div className='min-is-0'>
                  <Typography variant='subtitle1' className='font-semibold'>
                    {dictionary.details.documentSnapshot}
                  </Typography>
                  <Typography variant='caption' color='text.secondary'>
                    {contract.contract_number}
                  </Typography>
                </div>
              </div>
              <div
                className='policy-document-preview max-h-[48dvh] overflow-y-auto bg-backgroundPaper p-4 text-sm leading-7 sm:max-h-[52dvh] sm:p-6'
                dangerouslySetInnerHTML={{ __html: contract.content_html || `<p>${dictionary.details.noContent}</p>` }}
              />
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default StaffContractDetailDialog
