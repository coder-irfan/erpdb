'use client'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

import { useCurrency } from '@/contexts/CurrencyContext'

const InventoryStatsCards = ({ summary, locale, dictionary }) => {
  const { currentCurrency, formatCurrency, getHistoricalAggregate } = useCurrency()

  const cards = [
    {
      label: dictionary.metrics.totalValue,
      value: formatCurrency(getHistoricalAggregate(summary, 'totalValue'), locale, currentCurrency),
      icon: 'tabler-report-money',
      tone: 'bg-primaryLighter text-primary'
    },
    {
      label: dictionary.metrics.allocatedStockCost,
      value: formatCurrency(getHistoricalAggregate(summary, 'allocatedStockCost'), locale, currentCurrency),
      icon: 'tabler-package-export',
      tone: 'bg-infoLighter text-info'
    },
    {
      label: dictionary.metrics.lowStock,
      value: summary.lowStock,
      icon: 'tabler-alert-triangle',
      tone: 'bg-secondaryLighter text-warning'
    },
    {
      label: dictionary.metrics.outOfStock,
      value: summary.outOfStock,
      icon: 'tabler-package-off',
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
              <Typography className='kpi-value mt-1 truncate font-bold leading-tight'>{card.value}</Typography>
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

export default InventoryStatsCards
