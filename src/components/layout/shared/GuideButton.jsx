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
        className='topbar-action-pill min-is-0 max-sm:hidden'
        onClick={startTour}
      >
        <i className='tabler-help-circle text-lg' aria-hidden='true' />
        <span className='hidden xl:inline'>{labels.guide}</span>
      </Button>
    </Tooltip>
  )
}

export default GuideButton
