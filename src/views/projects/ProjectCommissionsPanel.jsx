'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import {
  approveProjectCommission,
  cancelProjectCommission,
  generateProjectCommissionDrafts,
  getProjectCommissions
} from '@/actions/projectCommissions'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DetailSkeleton from '@/components/dialogs/DetailSkeleton'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import UserAvatar from '@/components/common/UserAvatar'
import { useCurrency } from '@/contexts/CurrencyContext'
import { formatDisplayDate } from '@/utils/afghanDate'

const STATUS_COLORS = {
  DRAFT: 'warning',
  APPROVED: 'info',
  INCLUDED: 'primary',
  PAID: 'success',
  CANCELLED: 'secondary',
  REVERSED: 'error'
}

const ProjectCommissionsPanel = ({ projectId, locale, dictionary, canManage, canApprove, onChanged }) => {
  const { formatHistoricalCurrency } = useCurrency()
  const labels = dictionary.commissions
  const [data, setData] = useState({ commissions: [], paidIncomes: [], projectStatus: '' })
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState('')
  const [triggerType, setTriggerType] = useState('PROJECT_APPROVED')
  const [incomeId, setIncomeId] = useState('')
  const [cancelTarget, setCancelTarget] = useState(null)
  const [reason, setReason] = useState('')

  const load = async () => {
    setLoading(true)
    const result = await getProjectCommissions(projectId, { locale })

    if (result.success) {
      setData(result.data)

      if (result.data.projectStatus !== 'COMPLETED' && result.data.paidIncomes.length) {
        setTriggerType('PAYMENT_COLLECTED')
        setIncomeId(current => current || result.data.paidIncomes[0].id)
      }
    } else toast.error(result.error)
    setLoading(false)
  }

  useEffect(() => {
    if (projectId) load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, locale])

  const refresh = async () => {
    await load()
    await onChanged?.()
  }

  const generate = async () => {
    setWorking('generate')

    const result = await generateProjectCommissionDrafts(projectId, {
      locale,
      trigger_type: triggerType,
      finance_income_id: triggerType === 'PAYMENT_COLLECTED' ? incomeId : ''
    })

    if (result.success) {
      toast.success(result.message)
      await refresh()
    } else toast.error(result.error)
    setWorking('')
  }

  const approve = async id => {
    setWorking(id)
    const result = await approveProjectCommission(id, { locale })

    if (result.success) {
      toast.success(result.message)
      await refresh()
    } else toast.error(result.error)
    setWorking('')
  }

  const cancel = async () => {
    if (!cancelTarget || !reason.trim()) return
    setWorking(cancelTarget.id)
    const result = await cancelProjectCommission(cancelTarget.id, { locale, reason })

    if (result.success) {
      toast.success(result.message)
      setCancelTarget(null)
      setReason('')
      await refresh()
    } else toast.error(result.error)
    setWorking('')
  }

  if (loading) return <DetailSkeleton rows={4} />

  return (
    <div className='flex flex-col gap-4'>
      <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
        <CardContent className='flex flex-col gap-4'>
          <div className='flex flex-wrap items-start justify-between gap-3'>
            <div>
              <Typography variant='h6'>{labels.title}</Typography>
              <Typography variant='body2' color='text.secondary'>
                {labels.description}
              </Typography>
            </div>
            <Chip size='small' variant='tonal' label={String(data.commissions.length)} />
          </div>
          {canManage && (
            <div className='grid grid-cols-1 items-end gap-3 md:grid-cols-12'>
              <CustomTextField
                select
                className='md:col-span-4'
                label={labels.rule}
                value={triggerType}
                onChange={event => {
                  const value = event.target.value

                  setTriggerType(value)
                  if (value === 'PAYMENT_COLLECTED' && !incomeId) setIncomeId(data.paidIncomes[0]?.id || '')
                }}
              >
                <MenuItem value='PROJECT_APPROVED' disabled={data.projectStatus !== 'COMPLETED'}>
                  {labels.generateCompletion}
                </MenuItem>
                <MenuItem value='PAYMENT_COLLECTED' disabled={!data.paidIncomes.length}>
                  {labels.generatePayment}
                </MenuItem>
              </CustomTextField>
              {triggerType === 'PAYMENT_COLLECTED' && (
                <CustomTextField
                  select
                  className='md:col-span-5'
                  label={labels.payment}
                  value={incomeId}
                  onChange={event => setIncomeId(event.target.value)}
                >
                  {data.paidIncomes.map(income => (
                    <MenuItem key={income.id} value={income.id}>
                      {income.receipt_voucher_number || income.name} ·{' '}
                      {formatHistoricalCurrency(income.paid_amount, locale, income.currency, income.exchange_rate)}
                    </MenuItem>
                  ))}
                </CustomTextField>
              )}
              <Button
                className={
                  triggerType === 'PAYMENT_COLLECTED'
                    ? 'w-full md:col-span-3 md:justify-self-end md:max-w-[190px]'
                    : 'w-full md:col-span-3 md:col-start-10 md:justify-self-end md:max-w-[190px]'
                }
                variant='tonal'
                startIcon={<i className='tabler-refresh-check' />}
                disabled={
                  working === 'generate' ||
                  (triggerType === 'PROJECT_APPROVED' && data.projectStatus !== 'COMPLETED') ||
                  (triggerType === 'PAYMENT_COLLECTED' && !incomeId)
                }
                onClick={generate}
              >
                {labels.generate}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {!data.commissions.length ? (
        <div className='flex min-bs-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-divider p-6 text-center'>
          <i className='tabler-coins mb-3 text-4xl text-textDisabled' />
          <Typography color='text.secondary'>{labels.empty}</Typography>
        </div>
      ) : (
        <div className='no-scrollbar overflow-x-auto rounded-2xl border border-divider/70 bg-backgroundPaper'>
          <table className='w-full min-w-[1280px]'>
            <colgroup>
              <col className='w-[240px]' />
              <col className='w-[220px]' />
              <col className='w-[170px]' />
              <col className='w-[185px]' />
              <col className='w-[155px]' />
              <col className='w-[140px]' />
              <col className='w-[135px]' />
              <col className='w-[76px]' />
            </colgroup>
            <thead>
              <tr>
                <th className='px-4 py-3 text-start'>{labels.staff}</th>
                <th className='px-4 py-3 text-start'>{labels.rule}</th>
                <th className='px-4 py-3 text-end'>{labels.source}</th>
                <th className='px-4 py-3 text-end'>{labels.amount}</th>
                <th className='px-4 py-3 text-start'>{labels.earned}</th>
                <th className='px-4 py-3 text-start'>{labels.payroll}</th>
                <th className='px-4 py-3 text-start'>{labels.status}</th>
                <th className='px-4 py-3 text-end'>{labels.actions}</th>
              </tr>
            </thead>
            <tbody>
              {data.commissions.map(commission => (
                <tr key={commission.id}>
                  <td className='px-4 py-3'>
                    <div className='flex items-center gap-2'>
                      <UserAvatar user={commission.staff} size={34} />
                      <div>
                        <Typography variant='body2' className='font-medium'>
                          {commission.staff.full_name}
                        </Typography>
                        <Typography variant='caption' color='text.secondary'>
                          {commission.staff_contract.contract_number}
                        </Typography>
                      </div>
                    </div>
                  </td>
                  <td className='px-4 py-3'>
                    <Typography variant='body2'>
                      {labels.triggers[commission.trigger_type] || commission.trigger_type}
                    </Typography>
                    <Typography variant='caption' color='text.secondary'>
                      {commission.pay_type === 'PERCENTAGE'
                        ? `${commission.pay_value}% · ${labels.percentage}`
                        : `${labels.fixed} · ${formatHistoricalCurrency(
                            commission.pay_value,
                            locale,
                            commission.currency,
                            commission.exchange_rate
                          )}`}
                    </Typography>
                  </td>
                  <td className='px-4 py-3 text-end'>
                    {commission.pay_type === 'PERCENTAGE'
                      ? formatHistoricalCurrency(
                          commission.source_amount,
                          locale,
                          commission.currency,
                          commission.exchange_rate
                        )
                      : '—'}
                  </td>
                  <td className='px-4 py-3 text-end'>
                    <DualCurrencyAmount
                      showConversion
                      amount={commission.amount}
                      amountBase={commission.amount_base}
                      currency={commission.currency}
                      exchangeRate={commission.exchange_rate}
                      locale={locale}
                      className='items-end'
                    />
                  </td>
                  <td className='whitespace-nowrap px-4 py-3'>{formatDisplayDate(commission.earned_date, locale)}</td>
                  <td className='whitespace-nowrap px-4 py-3'>{commission.payroll_month}</td>
                  <td className='px-4 py-3'>
                    <Chip
                      size='small'
                      variant='tonal'
                      color={STATUS_COLORS[commission.status] || 'default'}
                      label={labels.statuses[commission.status] || commission.status}
                    />
                  </td>
                  <td className='px-4 py-3 text-end'>
                    <EntityActionsMenu
                      locale={locale}
                      moreActionsLabel={labels.actions}
                      actions={[
                        canApprove &&
                          commission.status === 'DRAFT' && {
                            label: labels.approve,
                            icon: 'tabler-check',
                            color: 'success',
                            requiresConfirmation: true,
                            onClick: () => approve(commission.id)
                          },
                        canManage &&
                          ['DRAFT', 'APPROVED'].includes(commission.status) && {
                            label: labels.cancel,
                            icon: 'tabler-x',
                            color: 'error',
                            skipConfirmation: true,
                            onClick: () => setCancelTarget(commission)
                          }
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog
        open={Boolean(cancelTarget)}
        onClose={working ? undefined : () => setCancelTarget(null)}
        fullWidth
        maxWidth='xs'
        slotProps={{ paper: { className: 'rounded-2xl' } }}
      >
        <DialogTitle className='px-6 pb-2 pt-5'>{labels.cancel}</DialogTitle>
        <DialogContent className='px-6 pt-3'>
          <Typography color='text.secondary'>
            {labels.cancelDescription || 'Cancel this draft commission and keep the reason in its history.'}
          </Typography>
          <CustomTextField
            autoFocus
            fullWidth
            className='mt-4'
            label={labels.reason}
            value={reason}
            onChange={event => setReason(event.target.value)}
            inputProps={{ maxLength: 2000 }}
          />
        </DialogContent>
        <DialogActions className='gap-3 px-6 pb-5 pt-4'>
          <Button variant='tonal' color='primary' onClick={() => setCancelTarget(null)} disabled={Boolean(working)}>
            {dictionary.actions.close}
          </Button>
          <Button color='error' variant='contained' onClick={cancel} disabled={!reason.trim() || Boolean(working)}>
            {labels.cancel}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

export default ProjectCommissionsPanel
