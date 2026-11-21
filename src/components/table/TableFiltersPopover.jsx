'use client'

import { useState } from 'react'

import Button from '@mui/material/Button'
import Popover from '@mui/material/Popover'

import { getSharedDictionary } from '@/data/dictionaries/shared'

const TableFiltersPopover = ({
  activeCount = 0,
  children,
  locale = 'en',
  onReset,
  paperClassName = '',
  paperStyle
}) => {
  const [anchorElement, setAnchorElement] = useState(null)
  const open = Boolean(anchorElement)
  const labels = getSharedDictionary(locale).tableFilters

  return (
    <>
      <Button
        data-tour='filter-controls'
        variant={activeCount > 0 ? 'tonal' : 'outlined'}
        startIcon={<i className='tabler-filter' />}
        className='w-auto self-start sm:self-auto'
        aria-haspopup='dialog'
        aria-expanded={open}
        onClick={event => setAnchorElement(event.currentTarget)}
      >
        {labels.filters} ({activeCount})
      </Button>
      <Popover
        open={open}
        anchorEl={anchorElement}
        onClose={() => setAnchorElement(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            className: `mt-2 w-[min(380px,calc(100vw-2rem))] overflow-visible p-3 sm:p-3.5 ${paperClassName}`,
            style: paperStyle
          }
        }}
      >
        <div className='flex flex-col gap-2.5'>
          {children}
          {activeCount > 0 && onReset && (
            <Button variant='tonal' color='secondary' startIcon={<i className='tabler-filter-off' />} onClick={onReset}>
              {labels.clear}
            </Button>
          )}
        </div>
      </Popover>
    </>
  )
}

export default TableFiltersPopover
