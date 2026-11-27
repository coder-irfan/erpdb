'use client'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

import { useCurrency } from '@/contexts/CurrencyContext'

const FinanceSalaryStatsCards = ({ summary, locale, currency, dictionary }) => {
  const { formatCurrency } = useCurrency()

  const cards = [
    {
      label: dictionary.metrics.total,
      value: summary.total,
      icon: 'tabler-cash-banknote',
      tone: 'bg-primaryLighter text-primary'
    },
    {
      label: dictionary.metrics.paid,
      value: summary.paid,
      icon: 'tabler-circle-check',
      tone: 'bg-successLighter text-success'
    },
    {
      label: dictionary.metrics.pending,
      value: summary.pending,
      icon: 'tabler-clock-dollar',
      tone: 'bg-secondaryLighter text-warning'
    },
    {
      label: dictionary.metrics.reversed,
      value: summary.reversed,
      icon: 'tabler-arrow-back-up',
      tone: 'bg-errorLighter text-error'
    },
    {
      label: dictionary.metrics.loans,
      value: summary.loanDeductions,
      icon: 'tabler-building-bank',
      tone: 'bg-errorLighter text-error'
    }
  ]

  return (
    <div
      data-tour='stats'
      className='no-scrollbar flex w-full snap-x items-center gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-5 xl:overflow-visible xl:pb-0'
    >
      {cards.map(card => (
        <Card
          key={card.label}
          className='min-w-[300px] snap-start rounded-2xl border border-divider/80 shadow-sm xl:min-w-0'
        >
          <CardContent className='flex min-h-[124px] items-center justify-between gap-4 p-5'>
            <div className='min-is-0'>
              <Typography
                variant='body2'
                color='text.secondary'
                className='min-h-10 break-words text-xs font-semibold leading-snug sm:text-sm'
              >
                {card.label}
              </Typography>
              <Typography className='mt-1 break-words text-[clamp(1.45rem,2vw,1.85rem)] font-bold leading-tight'>
                {formatCurrency(card.value, locale, currency)}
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

export default FinanceSalaryStatsCards
