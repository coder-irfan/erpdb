'use client'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

const ContractServicePlaceholder = ({ title, description }) => (
  <Card className='rounded-2xl border border-divider/80 shadow-sm'>
    <CardContent className='flex min-h-72 flex-col items-center justify-center gap-3 text-center'>
      <span className='flex size-14 items-center justify-center rounded-xl bg-primaryLighter text-primary'>
        <i className='tabler-tool text-2xl' />
      </span>
      <Typography variant='h5'>{title}</Typography>
      <Typography color='text.secondary' className='max-w-xl'>
        {description}
      </Typography>
    </CardContent>
  </Card>
)

export default ContractServicePlaceholder
