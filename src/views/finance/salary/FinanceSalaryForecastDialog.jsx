'use client'

import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import IconButton from '@mui/material/IconButton'
import Skeleton from '@mui/material/Skeleton'
import Typography from '@mui/material/Typography'

import UserAvatar from '@/components/common/UserAvatar'
import { formatCurrency } from '@/utils/formatCurrency'

const ForecastSkeleton = () => (
  <div className='space-y-5 px-5 py-5 sm:px-6'>
    <div className='grid gap-3 sm:grid-cols-2'>
      {[0, 1].map(item => (
        <div key={item} className='flex items-center justify-between rounded border border-divider p-4'>
          <div className='space-y-2'>
            <Skeleton animation='wave' width={72} />
            <Skeleton animation='wave' width={132} height={30} />
          </div>
          <Skeleton animation='wave' variant='rounded' width={44} height={44} />
        </div>
      ))}
    </div>
    <Skeleton animation='wave' width={128} />
    <div className='overflow-hidden rounded border border-divider'>
      <div className='space-y-0'>
        {[0, 1, 2, 3].map(item => (
          <div key={item} className='flex items-center justify-between gap-4 border-b border-divider px-4 py-3 last:border-b-0'>
            <div className='flex items-center gap-3'>
              <Skeleton animation='wave' variant='circular' width={32} height={32} />
              <div className='space-y-1'>
                <Skeleton animation='wave' width={130} />
                <Skeleton animation='wave' width={90} />
              </div>
            </div>
            <div className='flex gap-5'>
              <Skeleton animation='wave' width={84} />
              <Skeleton animation='wave' width={84} />
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
)

const FinanceSalaryForecastDialog = ({ open, loading, forecast, locale, dictionary, onClose }) => {
  const rows = forecast?.rows || []
  const summary = forecast?.summary

  return (
    <Dialog open={open} onClose={loading ? undefined : onClose} fullWidth maxWidth='md' PaperProps={{ className: 'overflow-hidden' }}>
      <DialogContent className='p-0'>
        <div className='flex items-start justify-between gap-4 border-b border-divider px-5 pb-4 pt-5 sm:px-6'>
          <div>
            <Typography variant='h5' className='font-semibold'>
              {dictionary.title}
            </Typography>
            <Typography color='text.secondary' variant='body2' className='mt-1'>
              {dictionary.description}
            </Typography>
          </div>
          <IconButton aria-label={dictionary.close} onClick={onClose} disabled={loading}>
            <i className='tabler-x' />
          </IconButton>
        </div>

        {loading ? (
          <ForecastSkeleton />
        ) : (
          <div className='space-y-5 px-5 py-5 sm:px-6'>
            {summary && (
              <div className='grid gap-3 sm:grid-cols-2'>
                {[
                  { label: dictionary.accrued, value: summary.accrued_amount, icon: 'tabler-progress-check', tone: 'bg-infoLighter text-info' },
                  { label: dictionary.estimated, value: summary.projected_amount, icon: 'tabler-wallet', tone: 'bg-primaryLighter text-primary' }
                ].map(metric => (
                  <div key={metric.label} className='flex items-center justify-between rounded border border-divider p-4 transition-transform duration-200 hover:-translate-y-0.5'>
                    <div>
                      <Typography variant='body2' color='text.secondary'>
                        {metric.label}
                      </Typography>
                      <Typography variant='h6' className='mt-1 font-semibold'>
                        {formatCurrency(metric.value, locale, forecast.base_currency)}
                      </Typography>
                    </div>
                    <span className={`flex size-11 items-center justify-center rounded ${metric.tone}`}>
                      <i className={`${metric.icon} text-xl`} />
                    </span>
                  </div>
                ))}
              </div>
            )}

            {forecast && (
              <Typography variant='caption' color='text.secondary'>
                {dictionary.updated.replace('{date}', forecast.as_of_date)}
              </Typography>
            )}

            {rows.length === 0 ? (
              <div className='rounded border border-dashed border-divider px-4 py-8 text-center'>
                <Typography color='text.secondary'>{dictionary.empty}</Typography>
              </div>
            ) : (
              <div className='overflow-hidden rounded border border-divider'>
                <div className='max-h-[52vh] overflow-y-auto'>
                  <table className='w-full border-collapse text-sm'>
                    <thead className='sticky top-0 z-10 bg-actionHover text-start'>
                      <tr>
                        <th className='px-4 py-3 text-start font-semibold'>{dictionary.staff}</th>
                        <th className='px-4 py-3 text-end font-semibold'>{dictionary.accrued}</th>
                        <th className='px-4 py-3 text-end font-semibold'>{dictionary.estimated}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(row => (
                        <tr key={row.staff.id} className='border-bs border-divider transition-colors duration-150 hover:bg-actionHover'>
                          <td className='px-4 py-3'>
                            <div className='flex min-is-0 items-center gap-3'>
                              <UserAvatar user={row.staff} size={32} />
                              <div className='min-is-0'>
                                <Typography className='truncate font-medium'>{row.staff.full_name}</Typography>
                                <Typography variant='caption' color='text.secondary' className='block truncate'>
                                  {row.staff.position}
                                </Typography>
                              </div>
                            </div>
                          </td>
                          <td className='px-4 py-3 text-end font-medium'>
                            {formatCurrency(row.accrued_amount, locale, row.currency)}
                          </td>
                          <td className='px-4 py-3 text-end font-semibold'>
                            {formatCurrency(row.projected_amount, locale, row.currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default FinanceSalaryForecastDialog
