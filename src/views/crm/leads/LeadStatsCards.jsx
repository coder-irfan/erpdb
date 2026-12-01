'use client'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

import { useCurrency } from '@/contexts/CurrencyContext'
import { toFiniteNumber } from '@/utils/formatCurrency'

const cards = [
  { key: 'totalActive', icon: 'tabler-users-group', classes: 'bg-primaryLighter text-primary' },
  { key: 'pipelineValue', icon: 'tabler-currency-dollar', classes: 'bg-successLighter text-success', money: true },
  { key: 'followUpsToday', icon: 'tabler-calendar-time', classes: 'bg-secondaryLighter text-warning' },
  { key: 'conversionRate', icon: 'tabler-chart-donut', classes: 'bg-infoLighter text-info', percent: true }
]

const LeadStatsCards = ({ summary, locale, currencyCode, dictionary }) => {
  const { currentCurrency, formatCurrency, getHistoricalAggregate } = useCurrency()

  return (
    <div
      data-tour='stats'
      className='no-scrollbar flex w-full snap-x items-center gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-4 xl:overflow-visible xl:pb-0'
    >
      {cards.map(card => (
        <Card
          key={card.key}
          className='min-w-[300px] snap-start rounded-2xl border border-divider/80 shadow-sm xl:min-w-0'
        >
          <CardContent className='flex min-h-[124px] items-center justify-between gap-4 p-5'>
            <div className='min-is-0'>
              <Typography color='text.secondary' className='text-sm font-semibold leading-5'>
                {dictionary.summary[card.key]}
              </Typography>
              <Typography className='kpi-value mt-1 truncate font-bold leading-tight'>
                {card.money
                  ? formatCurrency(getHistoricalAggregate(summary, card.key), locale, currentCurrency)
                  : card.percent
                    ? `${toFiniteNumber(summary?.[card.key])}%`
                    : toFiniteNumber(summary?.[card.key])}
              </Typography>
            </div>
            <div className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${card.classes}`}>
              <i className={`${card.icon} text-xl lg:text-2xl`} />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default LeadStatsCards
