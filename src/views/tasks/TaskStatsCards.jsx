'use client'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

const TaskStatsCards = ({ summary, dictionary }) => {
  const cards = [
    {
      title: dictionary.metrics.total,
      value: summary.total,
      icon: 'tabler-list-check',
      classes: 'bg-primaryLighter text-primary'
    },
    {
      title: dictionary.metrics.progress,
      value: summary.inProgress,
      icon: 'tabler-progress',
      classes: 'bg-infoLighter text-info'
    },
    {
      title: dictionary.metrics.overdue,
      value: summary.overdue,
      icon: 'tabler-alert-triangle',
      classes: 'bg-errorLighter text-error'
    },
    {
      title: dictionary.metrics.hours,
      value:
        summary.estimatedHours > 0
          ? `${summary.actualHours} / ${summary.estimatedHours}`
          : `${summary.actualHours} · ${dictionary.common.noEstimate}`,
      icon: 'tabler-clock-hour-4',
      classes: 'bg-successLighter text-success'
    }
  ]

  return (
    <div
      data-tour='stats'
      className='no-scrollbar flex w-full snap-x items-center gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-4 xl:overflow-visible xl:pb-0'
    >
      {cards.map(card => (
        <Card
          key={card.title}
          className='min-w-[300px] snap-start rounded-2xl border border-divider/80 shadow-sm xl:min-w-0'
        >
          <CardContent className='flex min-h-[124px] items-start justify-between gap-4 p-5'>
            <div className='min-is-0'>
              <Typography color='text.secondary' className='text-sm font-semibold leading-5'>
                {card.title}
              </Typography>
              <Typography className='mt-1 truncate text-[clamp(1.65rem,2vw,2rem)] font-bold leading-tight'>
                {card.value}
              </Typography>
            </div>
            <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${card.classes}`}>
              <i className={`${card.icon}  text-xl lg:text-2xl`} />
            </span>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default TaskStatsCards
