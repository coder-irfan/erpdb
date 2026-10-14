'use client'

import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'

import useTour from '@/hooks/useTour'

const GuideButton = () => {
  const { startTour, labels } = useTour()

  return (
    <Tooltip title={labels.guide} arrow>
      <IconButton
        type='button'
        aria-label={labels.ariaLabel}
        data-tour='guide-button'
        className='topbar-icon-action hidden sm:inline-flex'
        onClick={startTour}
      >
        <i className='tabler-help-circle text-lg' aria-hidden='true' />
      </IconButton>
    </Tooltip>
  )
}

export default GuideButton
