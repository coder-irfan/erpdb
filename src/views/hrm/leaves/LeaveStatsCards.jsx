import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

const cards = [
  { key: 'pending', label: 'pending', icon: 'tabler-hourglass', classes: 'bg-secondaryLighter text-warning' },
  { key: 'onLeaveToday', label: 'onLeaveToday', icon: 'tabler-calendar-off', classes: 'bg-infoLighter text-info' },
  { key: 'monthlyDays', label: 'monthlyDays', icon: 'tabler-calendar-stats', classes: 'bg-primaryLighter text-primary' }
]

const LeaveStatsCards = ({ summary, dictionary }) => (
  <div
    data-tour='stats'
    className='no-scrollbar flex w-full snap-x items-center gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-3 xl:overflow-visible xl:pb-0'
  >
    {cards.map(card => (
      <Card
        key={card.key}
        className='min-w-[300px] snap-start rounded-2xl border border-divider/80 shadow-sm xl:min-w-0'
      >
        <CardContent className='flex min-h-[124px] items-center justify-between gap-4 p-5'>
          <div>
            <Typography color='text.secondary' className='text-sm font-semibold leading-5'>
              {dictionary.summary[card.label]}
            </Typography>
            <Typography className='mt-1 text-[clamp(1.65rem,2vw,2rem)] font-bold leading-tight'>
              {summary[card.key] || 0}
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

export default LeaveStatsCards
