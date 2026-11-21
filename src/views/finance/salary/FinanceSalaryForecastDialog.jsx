'use client'

import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import IconButton from '@mui/material/IconButton'
import LinearProgress from '@mui/material/LinearProgress'
import Typography from '@mui/material/Typography'

import { formatCurrency } from '@/utils/formatCurrency'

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
          <div className='px-5 py-10 sm:px-6'>
            <LinearProgress />
          </div>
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
                            <Typography className='font-medium'>{row.staff.full_name}</Typography>
                            <Typography variant='caption' color='text.secondary'>
                              {row.staff.position}
                            </Typography>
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
