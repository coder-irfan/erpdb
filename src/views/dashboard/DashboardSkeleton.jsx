import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Skeleton from '@mui/material/Skeleton'

const shimmer = 'wave'

const DashboardPanelSkeleton = ({ children, height = 388 }) => (
  <Card className='flex flex-col overflow-hidden rounded-2xl border border-divider/80 shadow-sm' style={{ height }}>
    <div className='flex items-start justify-between gap-3 px-5 pb-3 pt-5 sm:px-6'>
      <div className='flex items-start gap-3'>
        <Skeleton animation={shimmer} variant='rounded' width={36} height={36} className='rounded-xl' />
        <div>
          <Skeleton animation={shimmer} variant='text' width={156} height={26} />
          <Skeleton animation={shimmer} variant='text' width={214} height={18} />
        </div>
      </div>
      <Skeleton animation={shimmer} variant='rounded' width={96} height={32} />
    </div>
    <CardContent className='min-h-0 flex-1 px-5 pb-5 pt-2 sm:px-6'>
      {children || <Skeleton animation={shimmer} variant='rounded' height={height - 82} />}
    </CardContent>
  </Card>
)

const KpiSkeleton = () => (
  <Card className='h-[174px] overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
    <CardContent className='flex h-full flex-col p-4 sm:p-5'>
      <div className='flex items-start justify-between gap-3'>
        <div className='w-full max-w-[130px]'>
          <Skeleton animation={shimmer} variant='text' width='72%' height={18} />
          <Skeleton animation={shimmer} variant='text' width='92%' height={30} />
        </div>
        <Skeleton animation={shimmer} variant='rounded' width={36} height={36} className='rounded-xl' />
      </div>
      <div className='mt-auto'>
        <div className='flex items-end justify-between gap-3'>
          <div className='w-20'>
            <Skeleton animation={shimmer} variant='rounded' width={54} height={20} className='rounded-full' />
          </div>
          <Skeleton animation={shimmer} variant='rounded' width={104} height={56} />
        </div>
      </div>
    </CardContent>
  </Card>
)

const ListPanelSkeleton = () => (
  <DashboardPanelSkeleton height={320}>
    <div className='space-y-1'>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className='flex items-center gap-3 rounded-xl px-2 py-2.5'>
          <Skeleton animation={shimmer} variant='rounded' width={40} height={40} className='rounded-xl' />
          <div className='flex-1'>
            <Skeleton animation={shimmer} variant='text' width={`${72 - index * 7}%`} height={19} />
            <Skeleton animation={shimmer} variant='text' width={`${52 - index * 5}%`} height={16} />
          </div>
          <Skeleton animation={shimmer} variant='text' width={48} height={18} />
        </div>
      ))}
    </div>
  </DashboardPanelSkeleton>
)

const DashboardSkeleton = ({ label = 'Loading dashboard', showCustomRange = false }) => (
  <div className='flex flex-col gap-6' aria-busy='true' aria-live='polite' aria-label={label}>
    <header className='flex flex-wrap items-center justify-between gap-5'>
      <div className='flex min-is-0 items-center gap-3'>
        <Skeleton animation={shimmer} variant='circular' width={44} height={44} />
        <div>
          <Skeleton animation={shimmer} variant='text' width={178} height={31} />
          <Skeleton animation={shimmer} variant='text' width={244} height={20} />
        </div>
      </div>
      <div className='flex flex-wrap items-center justify-end gap-2'>
        <Skeleton animation={shimmer} variant='rounded' width={148} height={36} className='rounded-xl' />
        {showCustomRange && (
          <>
            <Skeleton animation={shimmer} variant='rounded' width={142} height={36} className='rounded-xl' />
            <Skeleton animation={shimmer} variant='rounded' width={142} height={36} className='rounded-xl' />
          </>
        )}
        <Skeleton animation={shimmer} variant='rounded' width={112} height={36} className='rounded-xl' />
      </div>
    </header>
    <div className='no-scrollbar flex w-full snap-x items-center gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-4 xl:overflow-visible xl:pb-0'>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className='min-w-[300px] snap-start xl:min-w-0'>
          <KpiSkeleton />
        </div>
      ))}
    </div>
    <section className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
      <DashboardPanelSkeleton />
      <DashboardPanelSkeleton />
    </section>
    <section>
      <div className='mb-3'>
        <Skeleton animation={shimmer} variant='text' width={148} height={28} />
        <Skeleton animation={shimmer} variant='text' width={248} height={20} />
      </div>
      <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
        <ListPanelSkeleton />
        <ListPanelSkeleton />
      </div>
    </section>
  </div>
)

export default DashboardSkeleton
