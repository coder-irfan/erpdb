'use client'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

import { toFiniteNumber } from '@/utils/formatCurrency'

const StaffContractStatsCards = ({ summary, dictionary }) => {
  const cards = [
    { key: 'current', label: dictionary.current, icon: 'tabler-file-check', classes: 'bg-successLighter text-success' },
    {
      key: 'upcoming',
      label: dictionary.upcoming,
      icon: 'tabler-calendar-event',
      classes: 'bg-primaryLighter text-primary'
    },
    { key: 'expired', label: dictionary.expired, icon: 'tabler-file-off', classes: 'bg-errorLighter text-error' },
    {
      key: 'expiringSoon',
      label: dictionary.expiringSoon,
      icon: 'tabler-calendar-time',
      classes: 'bg-secondaryLighter text-warning'
    }
  ]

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
              <Typography className='text-sm font-semibold leading-5 md:text-base' color='text.secondary'>
                {card.label}
              </Typography>
              <Typography className='mt-1 truncate text-[clamp(1.65rem,2vw,2rem)] font-bold leading-tight'>
                {toFiniteNumber(summary?.[card.key])}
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

export default StaffContractStatsCards
