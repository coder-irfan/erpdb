import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Skeleton from '@mui/material/Skeleton'
import Typography from '@mui/material/Typography'

const ACCENTS = [
  'bg-primaryLight text-primary',
  'bg-successLighter text-success',
  'bg-secondaryLighter text-warning',
  'bg-infoLighter text-info'
]

const ReportStatsCards = ({ items, loading, className = '' }) => {
  const hasMoreThanFourMetrics = items.length > 4

  const layoutClass = hasMoreThanFourMetrics ? '' : 'xl:grid xl:grid-cols-4 xl:overflow-visible'

  return (
    <div
      data-tour='stats'
      className={`no-scrollbar flex w-full snap-x items-stretch gap-4 overflow-x-auto pb-3 md:pb-0 ${layoutClass} ${className}`}
    >
      {items.map((item, index) => {
        const accentClasses = ACCENTS[index % ACCENTS.length]

        return (
          <Card
            key={item.label}
            className={`report-summary-card min-w-[313px] snap-start border border-divider/70 shadow-sm ${
              hasMoreThanFourMetrics ? '' : 'md:w-full md:min-w-0'
            }`}
          >
            <CardContent className='flex min-h-[96px] items-center justify-between gap-4'>
              <div className='min-w-0'>
                <Typography
                  color='text.secondary'
                  className='min-h-10 break-words text-xs font-semibold leading-snug sm:text-sm'
                >
                  {item.label}
                </Typography>
                {loading ? (
                  <Skeleton variant='rounded' width={120} height={32} className='mt-2' animation='wave' />
                ) : (
                  <>
                    <Typography variant='h5' className='mt-1 font-semibold'>
                      {item.value}
                    </Typography>
                    {item.secondaryValue ? (
                      <Typography variant='caption' color='text.secondary' className='mt-0.5 block'>
                        {item.secondaryValue}
                      </Typography>
                    ) : null}
                  </>
                )}
              </div>
              <div className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${accentClasses}`}>
                <i className={`${item.icon} text-xl lg:text-2xl`} />
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

export default ReportStatsCards
