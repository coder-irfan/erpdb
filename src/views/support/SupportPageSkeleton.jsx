import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Skeleton from '@mui/material/Skeleton'

const FieldSkeleton = () => (
  <div className='flex flex-col gap-1.5'>
    <Skeleton width={88} height={16} animation='wave' />
    <Skeleton variant='rounded' width='100%' height={40} animation='wave' />
  </div>
)

const SupportPageSkeleton = ({ label = 'Loading support form...' }) => (
  <div className='grid grid-cols-1 gap-6 xl:grid-cols-12' aria-label={label} aria-busy='true'>
    <div className='xl:col-span-8'>
      <Card>
        <CardContent className='flex flex-col gap-5'>
          <div className='flex items-start gap-3'>
            <Skeleton variant='rounded' width={44} height={44} animation='wave' className='shrink-0' />
            <div className='min-w-0 flex-1'>
              <Skeleton width={240} height={28} animation='wave' />
              <Skeleton width='min(100%, 560px)' height={20} animation='wave' />
            </div>
          </div>

          <div className='rounded-lg bg-actionHover p-4 sm:p-5'>
            <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
              {Array.from({ length: 4 }, (_, index) => (
                <FieldSkeleton key={index} />
              ))}
            </div>
          </div>

          <div className='rounded-lg bg-actionHover p-4 sm:p-5'>
            <div className='flex flex-col gap-1.5'>
              <Skeleton width={96} height={16} animation='wave' />
              <Skeleton variant='rounded' width='100%' height={204} animation='wave' />
            </div>
          </div>

          <div className='rounded-lg border border-divider bg-actionHover p-4 sm:p-5'>
            <Skeleton width={104} height={16} animation='wave' />
            <Skeleton variant='rounded' width='100%' height={96} animation='wave' />
          </div>

          <div className='flex justify-end'>
            <Skeleton variant='rounded' width={148} height={38} animation='wave' />
          </div>
        </CardContent>
      </Card>
    </div>

    <aside className='xl:col-span-4'>
      <div className='sticky top-20 xl:h-[calc(100dvh-6rem)]'>
        <Card className='h-full overflow-hidden border border-divider bg-paper shadow-none'>
          <CardContent className='flex h-full flex-col gap-5 p-5 sm:p-6'>
            <div className='flex items-start justify-between gap-4'>
              <div className='min-w-0 flex-1'>
                <Skeleton width={150} height={28} animation='wave' />
                <Skeleton width={120} height={20} animation='wave' />
              </div>
              <Skeleton variant='rounded' width={112} height={48} animation='wave' className='shrink-0' />
            </div>

            <div className='flex flex-col gap-3'>
              {Array.from({ length: 3 }, (_, index) => (
                <div
                  key={index}
                  className='flex items-center gap-3 rounded-lg border border-divider bg-actionHover p-3'
                >
                  <Skeleton variant='rounded' width={36} height={36} animation='wave' className='shrink-0' />
                  <div className='min-w-0 flex-1'>
                    <Skeleton width={72} height={16} animation='wave' />
                    <Skeleton width={index === 2 ? '100%' : 132} height={20} animation='wave' />
                  </div>
                  <Skeleton variant='circular' width={18} height={18} animation='wave' />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </aside>
  </div>
)

export default SupportPageSkeleton
