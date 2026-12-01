'use client'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

import { useCurrency } from '@/contexts/CurrencyContext'

const FinanceExpenseStatsCards = ({ summary, locale, currency, dictionary, mode = 'EXPENSES' }) => {
  const { currentCurrency, formatCurrency, getHistoricalAggregate } = useCurrency()

  const cards =
    mode === 'REFUNDS'
      ? [
          {
            key: 'refundTotal',
            label: dictionary.metrics.refundTotal,
            value: summary.refundTotal,
            icon: 'tabler-receipt-refund',
            tone: 'bg-errorLighter text-error'
          },
          {
            key: 'refundCount',
            label: dictionary.metrics.refundCount,
            value: summary.refundCount,
            isCount: true,
            icon: 'tabler-list-numbers',
            tone: 'bg-secondaryLighter text-secondary'
          },
          {
            key: 'refundMonth',
            label: dictionary.metrics.refundMonth,
            value: summary.refundMonth,
            icon: 'tabler-calendar-dollar',
            tone: 'bg-secondaryLighter text-warning'
          },
          {
            key: 'refundAverage',
            label: dictionary.metrics.refundAverage,
            value: summary.refundAverage,
            icon: 'tabler-calculator',
            tone: 'bg-infoLighter text-info'
          }
        ]
      : [
          {
            key: 'pending',
            label: dictionary.metrics.pending,
            value: summary.pending,
            icon: 'tabler-clock-dollar',
            tone: 'bg-secondaryLighter text-warning'
          },
          {
            key: 'approved',
            label: dictionary.metrics.approved,
            value: summary.approved,
            icon: 'tabler-circle-check',
            tone: 'bg-primaryLighter text-primary'
          },
          {
            key: 'paid',
            label: dictionary.metrics.paid,
            value: summary.paid,
            icon: 'tabler-cash',
            tone: 'bg-successLighter text-success'
          },
          {
            key: 'reversed',
            label: dictionary.metrics.reversed,
            value: summary.reversed,
            icon: 'tabler-receipt-refund',
            tone: 'bg-secondaryLighter text-secondary'
          }
        ]

  return (
    <div
      data-tour='stats'
      className='no-scrollbar flex w-full snap-x items-center gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-4 xl:overflow-visible xl:pb-0'
    >
      {cards.map(card => (
        <Card
          key={card.label}
          className='min-w-[300px] snap-start rounded-2xl border border-divider/80 shadow-sm xl:min-w-0'
        >
          <CardContent className='flex min-h-[124px] items-center justify-between gap-4 p-5'>
            <div className='min-is-0'>
              <Typography variant='body2' color='text.secondary' className='text-sm font-semibold truncate'>
                {card.label}
              </Typography>
              <Typography className='kpi-value mt-1 truncate font-bold leading-tight'>
                {card.isCount
                  ? Number(card.value || 0).toLocaleString(locale)
                  : formatCurrency(getHistoricalAggregate(summary, card.key), locale, currentCurrency)}
              </Typography>
            </div>
            <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${card.tone}`}>
              <i className={`${card.icon} text-xl lg:text-2xl`} />
            </span>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default FinanceExpenseStatsCards
