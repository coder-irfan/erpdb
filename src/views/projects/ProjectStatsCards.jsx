'use client'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

import { useCurrency } from '@/contexts/CurrencyContext'

const ProjectStatsCards = ({ summary, locale, currency, dictionary, canViewBudget = false }) => {
  const { formatCurrency } = useCurrency()

  const cards = [
    {
      title: dictionary.metrics.active,
      value: summary.activeCount,
      icon: 'tabler-player-play',
      iconClass: 'bg-primaryLighter text-primary'
    },
    canViewBudget && {
      title: dictionary.metrics.budget,
      value: formatCurrency(summary.amountBase, locale, currency),
      icon: 'tabler-wallet',
      iconClass: 'bg-successLighter text-success'
    },
    {
      title: dictionary.metrics.hours,
      value:
        Number(summary.estimatedHours || 0) > 0
          ? `${Number(summary.actualHours || 0).toFixed(2)} / ${Number(summary.estimatedHours || 0).toFixed(2)}h`
          : `${Number(summary.actualHours || 0).toFixed(2)}h`,
      icon: 'tabler-clock-hour-4',
      iconClass: 'bg-infoLighter text-info'
    },
    {
      title: dictionary.metrics.overdue,
      value: summary.overdueCount,
      icon: 'tabler-alert-triangle',
      iconClass: 'bg-errorLighter text-error'
    }
  ].filter(Boolean)

  return (
    <div
      data-tour='stats'
      className={`no-scrollbar flex w-full snap-x items-center gap-4 overflow-x-auto pb-3 xl:grid xl:overflow-visible xl:pb-0 ${canViewBudget ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}
    >
      {cards.map(card => (
        <Card
          key={card.title}
          className='min-w-[300px] snap-start rounded-2xl border border-divider/80 shadow-sm xl:min-w-0'
        >
          <CardContent className='relative flex min-h-[124px] items-start justify-center gap-4 p-5'>
            <div className='min-is-0 flex flex-1 flex-col items-center text-center'>
              <Typography color='text.secondary' className='text-sm font-semibold leading-5'>
                {card.title}
              </Typography>
              <Typography className='kpi-value mt-1 truncate font-bold leading-tight'>{card.value}</Typography>
            </div>
            <span
              className={`absolute end-5 top-5 flex size-12 shrink-0 items-center justify-center rounded-xl ${card.iconClass}`}
            >
              <i className={`${card.icon} text-xl lg:text-2xl`} />
            </span>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default ProjectStatsCards
