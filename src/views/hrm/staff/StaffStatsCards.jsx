import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

import CustomAvatar from '@core/components/mui/Avatar'
import { toFiniteNumber } from '@/utils/formatCurrency'

const StaffStatsCards = ({ stats, dictionary }) => {
  const cards = [
    { key: 'total', label: dictionary.stats.total, icon: 'tabler-users', classes: 'bg-secondaryLighter text-warning' },
    { key: 'active', label: dictionary.stats.active, icon: 'tabler-user-check', classes: 'bg-infoLighter text-info' },
    {
      key: 'inactive',
      label: dictionary.stats.inactive,
      icon: 'tabler-user-pause',
      classes: 'bg-primaryLighter text-primary'
    },
    {
      key: 'terminated',
      label: dictionary.stats.terminated,
      icon: 'tabler-user-x',
      classes: 'bg-errorLighter text-error'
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
            <div>
              <Typography className='text-sm font-semibold leading-5' color='text.secondary'>
                {card.label}
              </Typography>
              <Typography className='mt-1 text-[clamp(1.65rem,2vw,2rem)] font-bold leading-tight'>
                {toFiniteNumber(stats?.[card.key])}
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

export default StaffStatsCards
