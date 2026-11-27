import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

const cards = [
  { key: 'totalToday', icon: 'tabler-users', classes: 'bg-primaryLighter text-primary' },
  { key: 'activeGuests', icon: 'tabler-door-enter', classes: 'bg-secondaryLighter text-warning' },
  { key: 'completedToday', icon: 'tabler-circle-check', classes: 'bg-successLighter text-success' },
  { key: 'convertedCount', icon: 'tabler-user-share', classes: 'bg-infoLighter text-info' }
]

const VisitorStatsCards = ({ summary, dictionary }) => (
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
            <Typography color='text.secondary' className='truncate text-sm font-semibold'>
              {dictionary.summary[card.key]}
            </Typography>
            <Typography className='mt-2 truncate text-[clamp(1.65rem,2vw,2rem)] font-extrabold leading-none tracking-[-0.035em] text-textPrimary'>
              {summary[card.key] || 0}
            </Typography>
          </div>
          <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${card.classes}`}>
            <i className={`${card.icon} text-xl lg:text-2xl`} />
          </span>
        </CardContent>
      </Card>
    ))}
  </div>
)

export default VisitorStatsCards
