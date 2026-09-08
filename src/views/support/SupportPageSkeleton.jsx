import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Skeleton from '@mui/material/Skeleton'

const SupportPageSkeleton = ({ label = 'Loading support form...' }) => (
  <Card>
    <CardContent className='flex flex-col gap-5' aria-label={label} aria-busy='true'>
      <div className='flex items-start gap-3'>
        <Skeleton variant='rounded' width={44} height={44} animation='wave' className='shrink-0' />
        <div className='min-w-0 flex-1'>
          <Skeleton width={240} height={28} animation='wave' />
          <Skeleton width='min(100%, 560px)' height={20} animation='wave' />
        </div>
      </div>

      <div className='rounded-lg bg-actionHover p-4 sm:p-5'>
        <Skeleton width={170} height={24} animation='wave' className='mb-4' />
        <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} variant='rounded' width='100%' height={56} animation='wave' />
          ))}
        </div>
      </div>

      <div className='rounded-lg bg-actionHover p-4 sm:p-5'>
        <Skeleton width={190} height={24} animation='wave' className='mb-4' />
        <Skeleton variant='rounded' width='100%' height={210} animation='wave' />
      </div>

      <div className='rounded-lg border border-divider p-4 sm:p-5'>
        <Skeleton width={150} height={24} animation='wave' className='mb-4' />
        <Skeleton variant='rounded' width='100%' height={116} animation='wave' />
      </div>

      <div className='flex justify-end'>
        <Skeleton variant='rounded' width={148} height={38} animation='wave' />
      </div>
    </CardContent>
  </Card>
)

export default SupportPageSkeleton
