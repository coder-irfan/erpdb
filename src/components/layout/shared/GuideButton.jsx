'use client'

import Button from '@mui/material/Button'
import Tooltip from '@mui/material/Tooltip'

import useTour from '@/hooks/useTour'

const GuideButton = () => {
  const { startTour, labels } = useTour()

  return (
    <Tooltip title={labels.guide} arrow>
      <Button
        type='button'
        color='secondary'
        variant='text'
        size='small'
        aria-label={labels.ariaLabel}
        data-tour='guide-button'
        className='min-is-0 gap-1.5 rounded-lg border border-transparent px-2 text-textPrimary hover:border-divider hover:bg-actionHover sm:px-2.5'
        onClick={startTour}
      >
        <i className='tabler-help-circle text-xl' aria-hidden='true' />
        <span className='hidden text-xs font-semibold xl:inline'>{labels.guide}</span>
      </Button>
    </Tooltip>
  )
}

export default GuideButton
