'use client'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

import { useCurrency } from '@/contexts/CurrencyContext'

const FinanceIncomeStatsCards = ({ summary, locale, currency, dictionary, mode = 'INCOMES' }) => {
  const { formatCurrency } = useCurrency()

  const cards =
    mode === 'REFUNDS'
      ? [
          {
            label: dictionary.metrics.refundTotal,
            value: summary.refundTotal,
            icon: 'tabler-receipt-refund',
            tone: 'bg-errorLighter text-error'
          },
          {
            label: dictionary.metrics.refundCount,
            value: summary.refundCount,
            isCount: true,
            icon: 'tabler-list-numbers',
            tone: 'bg-secondaryLighter text-secondary'
          },
          {
            label: dictionary.metrics.refundMonth,
            value: summary.refundMonth,
            icon: 'tabler-calendar-dollar',
            tone: 'bg-secondaryLighter text-warning'
          },
          {
            label: dictionary.metrics.refundAverage,
            value: summary.refundAverage,
            icon: 'tabler-calculator',
            tone: 'bg-infoLighter text-info'
          }
        ]
      : [
          {
            label: dictionary.metrics.totalIncome,
            value: summary.totalIncome,
            icon: 'tabler-cash-banknote',
            tone: 'bg-primaryLighter text-primary'
          },
          {
            label: dictionary.metrics.totalCollected,
            value: summary.totalCollected,
            icon: 'tabler-wallet',
            tone: 'bg-successLighter text-success'
          },
          {
            label: dictionary.metrics.pendingReceivables,
            value: summary.pendingReceivables,
            icon: 'tabler-clock-dollar',
            tone: 'bg-secondaryLighter text-warning'
          },
          {
            label: dictionary.metrics.overdueReceivables,
            value: summary.overdueReceivables,
            icon: 'tabler-alert-triangle',
            tone: 'bg-errorLighter text-error'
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
              <Typography color='text.secondary' className='text-sm font-semibold truncate'>
                {card.label}
              </Typography>
              <Typography className='mt-1 truncate text-[clamp(1.65rem,2vw,2rem)] font-bold leading-tight'>
                {card.isCount
                  ? Number(card.value || 0).toLocaleString(locale)
                  : formatCurrency(card.value, locale, currency)}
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

export default FinanceIncomeStatsCards
