'use client'

import { useState } from 'react'

import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'

const ResponsiveDetailTabs = ({ value, onChange, tabs, ariaLabel = 'More detail sections' }) => {
  const [moreAnchor, setMoreAnchor] = useState(null)
  const primaryTabs = tabs.slice(0, 2)
  const secondaryTabs = tabs.slice(2)
  const selectedSecondary = secondaryTabs.some(tab => tab.value === value)

  return (
    <>
    <div className='flex items-center gap-1 md:hidden'>
      <div className='flex min-is-0 flex-1 gap-1 rounded-xl border border-divider/70 bg-backgroundPaper p-0.5'>
        {primaryTabs.map(tab => (
          <Button
            key={String(tab.value)}
            size='small'
            variant={tab.value === value ? 'contained' : 'text'}
            color={tab.value === value ? 'primary' : 'secondary'}
            startIcon={tab.icon}
            className='min-is-0 flex-1 !min-h-8 !px-2 !py-1'
            onClick={() => onChange(tab.value)}
          >
            <span className='truncate'>{tab.label}</span>
          </Button>
        ))}
      </div>
      {secondaryTabs.length > 0 && (
        <>
          <IconButton
            color={selectedSecondary ? 'primary' : 'default'}
            aria-label={ariaLabel}
            onClick={event => setMoreAnchor(event.currentTarget)}
            className='!size-8 shrink-0 border border-divider/70 bg-backgroundPaper'
          >
            <i className='tabler-dots' />
          </IconButton>
          <Menu anchorEl={moreAnchor} open={Boolean(moreAnchor)} onClose={() => setMoreAnchor(null)}>
            {secondaryTabs.map(tab => (
              <MenuItem
                key={String(tab.value)}
                selected={tab.value === value}
                onClick={() => {
                  onChange(tab.value)
                  setMoreAnchor(null)
                }}
              >
                <span className='flex items-center gap-2'>{tab.icon}{tab.label}</span>
              </MenuItem>
            ))}
          </Menu>
        </>
      )}
    </div>
    <Tabs
      value={value}
      onChange={(_, nextValue) => onChange(nextValue)}
      variant='scrollable'
      scrollButtons='auto'
      className='hidden rounded-xl border border-divider/70 bg-backgroundPaper px-1.5 md:flex md:px-2'
      sx={{
        minHeight: 48,
        '& .MuiTabs-flexContainer': { justifyContent: 'flex-start', gap: 1 },
        '& .MuiTab-root': { minHeight: 48, minWidth: 'auto', px: 2.25 }
      }}
    >
      {tabs.map(tab => (
        <Tab key={String(tab.value)} value={tab.value} icon={tab.icon} iconPosition='start' label={tab.label} />
      ))}
    </Tabs>
    </>
  )
}

export default ResponsiveDetailTabs
