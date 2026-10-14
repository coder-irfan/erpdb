'use client'

import { useCallback, useRef, useState } from 'react'

import { useParams } from 'next/navigation'

import ClickAwayListener from '@mui/material/ClickAwayListener'
import Divider from '@mui/material/Divider'
import Fade from '@mui/material/Fade'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import MenuList from '@mui/material/MenuList'
import Paper from '@mui/material/Paper'
import Popper from '@mui/material/Popper'
import Tooltip from '@mui/material/Tooltip'
import { useTheme } from '@mui/material/styles'

import useVerticalNav from '@menu/hooks/useVerticalNav'
import { useSettings } from '@core/hooks/useSettings'

import { useCurrency } from '@/contexts/CurrencyContext'
import { getSharedDictionary } from '@/data/dictionaries/shared'
import { useLayoutPreference } from '@/contexts/layoutPreferenceContext'

const currencies = {
  USD: { symbol: '$', label: 'USD' },
  AFN: { symbol: '؋', label: 'AFN' }
}

const PreferencesDropdown = () => {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef(null)
  const { lang = 'en' } = useParams()
  const theme = useTheme()
  const { settings, updateSettings } = useSettings()
  const { currentCurrency, exchangeRate, setCurrency } = useCurrency()
  const { layout, isCollapsed, toggleCollapsed, toggleLayout } = useLayoutPreference()
  const { collapseVerticalNav } = useVerticalNav()
  const labels = getSharedDictionary(lang).header

  const close = useCallback(() => setOpen(false), [])

  const setMode = mode => {
    if (settings.mode !== mode) updateSettings({ mode })
    close()
  }

  const setDisplayCurrency = currency => {
    if (currency !== currentCurrency) setCurrency(currency)
    close()
  }

  const handleSidebarToggle = () => {
    collapseVerticalNav(!isCollapsed)
    toggleCollapsed()
    close()
  }

  const handleLayoutToggle = () => {
    toggleLayout()
    close()
  }

  const placement = theme.direction === 'rtl' ? 'bottom-start' : 'bottom-end'

  return (
    <>
      <Tooltip title={labels.preferences} arrow>
        <IconButton
          ref={anchorRef}
          aria-label={labels.preferences}
          aria-haspopup='menu'
          aria-expanded={open}
          onClick={() => setOpen(current => !current)}
          className='topbar-icon-action'
        >
          <i className='tabler-adjustments-horizontal text-xl' aria-hidden='true' />
        </IconButton>
      </Tooltip>
      <Popper open={open} transition disablePortal placement={placement} anchorEl={anchorRef.current} className='min-is-[264px] !mbs-3 z-[1]'>
        {({ TransitionProps }) => (
          <Fade {...TransitionProps} style={{ transformOrigin: placement === 'bottom-end' ? 'right top' : 'left top' }}>
            <Paper className={`topbar-dropdown overflow-hidden ${settings.skin === 'bordered' ? 'border shadow-none' : 'shadow-lg'}`}>
              <ClickAwayListener onClickAway={close}>
                <MenuList className='p-2' aria-label={labels.preferences} onKeyDown={event => event.key === 'Escape' && close()}>
                  <div className='px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wide text-textSecondary'>
                    {labels.preferences}
                  </div>
                  <div className='grid grid-cols-2 gap-1'>
                    {Object.entries(currencies).map(([code, option]) => (
                      <MenuItem
                        key={code}
                        selected={currentCurrency === code}
                        className='min-h-11 rounded-md gap-2 px-3'
                        onClick={() => setDisplayCurrency(code)}
                      >
                        <span className='inline-flex size-6 items-center justify-center rounded bg-actionHover font-semibold'>{option.symbol}</span>
                        <span className='font-medium'>{option.label}</span>
                      </MenuItem>
                    ))}
                  </div>
                  <div className='px-3 pb-1 pt-2 text-xs text-textSecondary'>1 USD = {exchangeRate} AFN</div>
                  <Divider className='my-2' />
                  <div className='px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-textSecondary'>{labels.appearance}</div>
                  <div className='grid grid-cols-3 gap-1'>
                    {[
                      ['light', 'tabler-sun', labels.light],
                      ['dark', 'tabler-moon-stars', labels.dark],
                      ['system', 'tabler-device-laptop', labels.system]
                    ].map(([mode, icon, label]) => (
                      <MenuItem
                        key={mode}
                        selected={settings.mode === mode}
                        className='min-h-11 justify-center rounded-md px-2'
                        aria-label={label}
                        onClick={() => setMode(mode)}
                      >
                        <i className={`${icon} text-lg`} aria-hidden='true' />
                      </MenuItem>
                    ))}
                  </div>
                  <Divider className='my-2' />
                  <MenuItem className='min-h-11 rounded-md gap-3 px-3' onClick={handleLayoutToggle}>
                    <i className={layout === 'topbar' ? 'tabler-layout-sidebar-left-expand' : 'tabler-layout-navbar-expand'} />
                    {layout === 'topbar' ? labels.useSidebarNavigation : labels.useTopNavigation}
                  </MenuItem>
                  {layout !== 'topbar' && (
                    <MenuItem className='min-h-11 rounded-md gap-3 px-3' onClick={handleSidebarToggle}>
                      <i className={isCollapsed ? 'tabler-layout-sidebar-left-expand' : 'tabler-layout-sidebar-left-collapse'} />
                      {isCollapsed ? labels.expandSidebar : labels.collapseSidebar}
                    </MenuItem>
                  )}
                </MenuList>
              </ClickAwayListener>
            </Paper>
          </Fade>
        )}
      </Popper>
    </>
  )
}

export default PreferencesDropdown
