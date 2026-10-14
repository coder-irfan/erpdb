'use client'

// React Imports
import { useRef, useState } from 'react'

// Next Imports
import { useParams } from 'next/navigation'

import { useRouter } from 'nextjs-toploader/app'

// MUI Imports
import { styled } from '@mui/material/styles'
import Badge from '@mui/material/Badge'
import Popper from '@mui/material/Popper'
import Fade from '@mui/material/Fade'
import Paper from '@mui/material/Paper'
import ClickAwayListener from '@mui/material/ClickAwayListener'
import MenuList from '@mui/material/MenuList'
import Typography from '@mui/material/Typography'
import Divider from '@mui/material/Divider'
import MenuItem from '@mui/material/MenuItem'
import Button from '@mui/material/Button'

// Third-party Imports
import { signOut, useSession } from 'next-auth/react'

// Hook Imports
import { useSettings } from '@core/hooks/useSettings'
import useVerticalNav from '@menu/hooks/useVerticalNav'

// Util Imports
import { getLocalizedUrl } from '@/utils/i18n'
import UserAvatar from '@/components/common/UserAvatar'
import { useLayoutPreference } from '@/contexts/layoutPreferenceContext'
import useTour from '@/hooks/useTour'

// Styled component for badge content
const BadgeContentSpan = styled('span')({
  width: 8,
  height: 8,
  borderRadius: '50%',
  cursor: 'pointer',
  backgroundColor: 'var(--mui-palette-success-main)',
  boxShadow: '0 0 0 2px var(--mui-palette-background-paper)'
})

const UserDropdown = ({ dictionary }) => {
  // States
  const [open, setOpen] = useState(false)

  // Refs
  const anchorRef = useRef(null)

  // Hooks
  const router = useRouter()
  const { data: session } = useSession()
  const { settings } = useSettings()
  const { lang: locale } = useParams()
  const { layout, isCollapsed, toggleCollapsed, toggleLayout } = useLayoutPreference()
  const { collapseVerticalNav } = useVerticalNav()
  const { startTour, labels } = useTour()

  const handleDropdownOpen = () => {
    !open ? setOpen(true) : setOpen(false)
  }

  const handleDropdownClose = (event, url) => {
    if (url) {
      router.push(getLocalizedUrl(url, locale))
    }

    if (anchorRef.current && anchorRef.current.contains(event?.target)) {
      return
    }

    setOpen(false)
  }

  const handleUserLogout = async () => {
    try {
      // Sign out from the app
      await signOut({ callbackUrl: process.env.NEXT_PUBLIC_APP_URL })
    } catch (error) {
      console.error(error)

      // Show above error in a toast like following
      // toastService.error((err as Error).message)
    }
  }

  const handleSidebarToggle = () => {
    collapseVerticalNav(!isCollapsed)
    toggleCollapsed()
  }

  return (
    <>
      <Badge
        ref={anchorRef}
        overlap='circular'
        badgeContent={<BadgeContentSpan onClick={handleDropdownOpen} />}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        className='topbar-avatar-action'
      >
        <UserAvatar user={session?.user} size={32} onClick={handleDropdownOpen} className='cursor-pointer' />
      </Badge>
      <Popper
        open={open}
        transition
        disablePortal
        placement='bottom-end'
        anchorEl={anchorRef.current}
        className='min-is-[240px] !mbs-3 z-[1]'
      >
        {({ TransitionProps, placement }) => (
          <Fade
            {...TransitionProps}
            style={{
              transformOrigin: placement === 'bottom-end' ? 'right top' : 'left top'
            }}
          >
            <Paper className={`topbar-dropdown ${settings.skin === 'bordered' ? 'border shadow-none' : 'shadow-lg'}`}>
              <ClickAwayListener onClickAway={e => handleDropdownClose(e)}>
                <MenuList>
                  <div className='flex items-center plb-2 pli-6 gap-2' tabIndex={-1}>
                    <UserAvatar user={session?.user} size={40} />
                    <div className='flex items-start flex-col'>
                      <Typography className='font-medium' color='text.primary'>
                        {session?.user?.name || ''}
                      </Typography>
                      <Typography variant='caption'>{session?.user?.email || ''}</Typography>
                    </div>
                  </div>
                  <Divider className='mlb-1' />
                  <MenuItem className='mli-2 gap-3' onClick={e => handleDropdownClose(e, '/settings/profile')}>
                    <i className='tabler-user' />
                    <Typography color='text.primary'>
                      {dictionary?.profile?.menuLabel || 'Profile / Account Settings'}
                    </Typography>
                  </MenuItem>
                  <MenuItem
                    className='mli-2 gap-3'
                    data-tour='guide-button'
                    onClick={() => {
                      setOpen(false)
                      startTour()
                    }}
                  >
                    <i className='tabler-help-circle' />
                    <Typography color='text.primary'>{labels.guide}</Typography>
                  </MenuItem>
                  <Divider className='mlb-1' />
                  <MenuItem className='mli-2 gap-3 hidden lg:flex' onClick={toggleLayout}>
                    <i className={layout === 'topbar' ? 'tabler-layout-sidebar-left-expand' : 'tabler-layout-navbar-expand'} />
                    <Typography color='text.primary'>
                      {layout === 'topbar' ? 'Use sidebar navigation' : 'Use top navigation'}
                    </Typography>
                  </MenuItem>
                  {layout !== 'topbar' && (
                    <MenuItem className='mli-2 gap-3 hidden lg:flex' onClick={handleSidebarToggle}>
                      <i className={isCollapsed ? 'tabler-layout-sidebar-left-expand' : 'tabler-layout-sidebar-left-collapse'} />
                      <Typography color='text.primary'>{isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}</Typography>
                    </MenuItem>
                  )}
                  <div className='flex items-center plb-2 pli-3'>
                    <Button
                      fullWidth
                      variant='contained'
                      color='error'
                      size='small'
                      endIcon={<i className='tabler-logout' />}
                      onClick={handleUserLogout}
                      sx={{ '& .MuiButton-endIcon': { marginInlineStart: 1.5 } }}
                    >
                      {dictionary?.profile?.logout || 'Logout'}
                    </Button>
                  </div>
                </MenuList>
              </ClickAwayListener>
            </Paper>
          </Fade>
        )}
      </Popper>
    </>
  )
}

export default UserDropdown
