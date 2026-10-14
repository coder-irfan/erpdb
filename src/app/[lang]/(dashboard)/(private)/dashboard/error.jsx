'use client'

import { useTransition } from 'react'

import { useParams } from 'next/navigation'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

import { getDashboardDictionary } from '@/data/dictionaries/dashboard'

const DashboardError = ({ reset }) => {
  const params = useParams()
  const dictionary = getDashboardDictionary(params?.lang)
  const [isPending, startTransition] = useTransition()

  const retry = () => startTransition(() => reset())

  return (
    <Card className='overflow-hidden border border-[#d94d70]/20 bg-[#fffafb] shadow-[0_16px_40px_rgba(125,35,61,0.10)] dark:bg-[#29131a]'>
      <CardContent className='flex min-bs-[360px] flex-col items-center justify-center gap-4 text-center'>
        <span className='flex size-16 items-center justify-center rounded-2xl border border-[#d94d70]/20 bg-[#fff0f3] text-[#c4385d] dark:bg-[#3a1823] dark:text-[#ffb1c3]'>
          <i className='tabler-alert-triangle text-3xl' />
        </span>
        <div>
          <Typography variant='h5' className='font-semibold'>
            {dictionary.common.loadError}
          </Typography>
          <Typography color='text.secondary' className='mt-1'>
            {dictionary.common.noData}
          </Typography>
        </div>
        <Button
          variant='contained'
          color='inherit'
          onClick={retry}
          disabled={isPending}
          aria-busy={isPending}
          startIcon={<i className={`tabler-refresh ${isPending ? 'animate-spin' : ''}`} />}
          className='min-h-11 bg-[#c4385d] text-white shadow-md shadow-[#c4385d]/25 transition-transform hover:-translate-y-px hover:bg-[#a82b4d] hover:shadow-lg'
        >
          {dictionary.common.retry || dictionary.common.refresh}
        </Button>
      </CardContent>
    </Card>
  )
}

export default DashboardError
