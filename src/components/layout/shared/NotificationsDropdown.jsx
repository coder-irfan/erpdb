'use client'

import { useEffect, useRef, useState } from 'react'

import { useParams } from 'next/navigation'

import { useRouter } from 'nextjs-toploader/app'

import Badge from '@mui/material/Badge'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import ClickAwayListener from '@mui/material/ClickAwayListener'
import Divider from '@mui/material/Divider'
import Fade from '@mui/material/Fade'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Popper from '@mui/material/Popper'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import classnames from 'classnames'

import CustomAvatar from '@core/components/mui/Avatar'
import { useSettings } from '@core/hooks/useSettings'
import themeConfig from '@configs/themeConfig'
import { useNotifications } from '@/contexts/NotificationProvider'
import { getClientDictionary } from '@/data/dictionaries/shared'
import { getAppLocale } from '@/utils/afghanDate'
import { getLocalizedUrl } from '@/utils/i18n'

const CATEGORY_ICONS = {
  CONTRACT: 'tabler-file-time',
  CRM: 'tabler-user-search',
  HRM: 'tabler-users',
  TASK: 'tabler-list-check',
  PROJECT: 'tabler-briefcase',
  FINANCE: 'tabler-cash-banknote',
  PAYROLL: 'tabler-receipt',
  INVENTORY: 'tabler-package',
  SYSTEM: 'tabler-settings-exclamation'
}

const CATEGORY_ICON_COLORS = {
  CONTRACT: 'text-warning',
  CRM: 'text-primary',
  HRM: 'text-info',
  TASK: 'text-primary',
  PROJECT: 'text-secondary',
  FINANCE: 'text-success',
  PAYROLL: 'text-success',
  INVENTORY: 'text-warning',
  SYSTEM: 'text-info'
}

const ScrollWrapper = ({ children }) => (
  <div
    className='bs-full overflow-x-hidden overflow-y-auto'
    style={{ overscrollBehavior: 'contain' }}
    onWheel={event => event.stopPropagation()}
    onTouchMove={event => event.stopPropagation()}
  >
    {children}
  </div>
)

const relativeTime = (timestamp, locale) => {
  const seconds = Math.round((new Date(timestamp).getTime() - Date.now()) / 1000)
  const formatter = new Intl.RelativeTimeFormat(getAppLocale(locale), { numeric: 'auto' })

  const ranges = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60]
  ]

  const [unit, divisor] = ranges.find(([, value]) => Math.abs(seconds) >= value) || ['second', 1]

  return formatter.format(Math.round(seconds / divisor), unit)
}

const NotificationDropdown = ({ dictionary: providedDictionary }) => {
  const { lang: locale = 'en' } = useParams()
  const dictionary = providedDictionary || getClientDictionary(locale).notifications
  const router = useRouter()
  const { notifications, unreadCount, loading, refresh, markRead, markAllRead, dismissAll } = useNotifications()
  const [open, setOpen] = useState(false)
  const anchorRef = useRef(null)
  const popperRef = useRef(null)
  const isSmallScreen = useMediaQuery(theme => theme.breakpoints.down('sm'))
  const { settings } = useSettings()

  useEffect(() => {
    const adjustHeight = () => {
      if (popperRef.current) popperRef.current.style.height = `${Math.min(window.innerHeight - 100, 550)}px`
    }

    adjustHeight()
    window.addEventListener('resize', adjustHeight)

    return () => window.removeEventListener('resize', adjustHeight)
  }, [open])

  const openNotification = async notification => {
    await markRead(notification.id)
    setOpen(false)
    if (notification.actionUrl) router.push(getLocalizedUrl(notification.actionUrl, locale))
  }

  const viewAllNotifications = async () => {
    await markAllRead()
    setOpen(false)
    router.push(getLocalizedUrl('/notifications', locale))
  }

  return (
    <>
      <IconButton
        ref={anchorRef}
        onClick={() => {
          setOpen(value => !value)
          void refresh()
        }}
        className='topbar-icon-action'
        aria-label={dictionary.title}
      >
        <Badge
          color='error'
          badgeContent={unreadCount}
          max={99}
          invisible={unreadCount === 0}
          overlap='circular'
          anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
          sx={{
            '& .MuiBadge-badge': {
              fontSize: '0.625rem',
              fontWeight: 700,
              height: 15,
              minWidth: 15,
              padding: '0 3px',
              insetInlineEnd: -1,
              top: 1
            }
          }}
        >
          <i className={`tabler-bell ${loading ? 'animate-pulse' : ''}`} />
        </Badge>
      </IconButton>
      <Popper
        open={open}
        transition
        disablePortal
        placement='bottom-end'
        ref={popperRef}
        anchorEl={anchorRef.current}
        {...(isSmallScreen
          ? {
              className: 'is-[calc(100vw-3rem)] max-is-[380px] !mbs-3 z-[1] max-bs-[550px] bs-[550px]',
              modifiers: [{ name: 'preventOverflow', options: { padding: themeConfig.layoutPadding } }]
            }
          : { className: 'is-[400px] !mbs-3 z-[1] max-bs-[550px] bs-[550px]' })}
      >
        {({ TransitionProps, placement }) => (
          <Fade {...TransitionProps} style={{ transformOrigin: placement === 'bottom-end' ? 'right top' : 'left top' }}>
            <Paper
              className={classnames(
                'topbar-dropdown bs-full',
                settings.skin === 'bordered' ? 'border shadow-none' : 'shadow-lg'
              )}
            >
              <ClickAwayListener onClickAway={() => setOpen(false)}>
                <div className='bs-full flex flex-col'>
                  <div className='flex items-center gap-2 pli-4 plb-3.5'>
                    <Typography variant='h6' className='flex-auto'>
                      {dictionary.title}
                    </Typography>
                    {unreadCount > 0 && (
                      <Chip
                        size='small'
                        variant='tonal'
                        color='primary'
                        label={dictionary.newCount.replace('{count}', unreadCount)}
                      />
                    )}
                    <Tooltip title={dictionary.markAllRead}>
                      <span>
                        <IconButton size='small' disabled={unreadCount === 0} onClick={markAllRead}>
                          <i className='tabler-mail-opened' />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title={dictionary.clearAll}>
                      <span>
                        <IconButton size='small' disabled={notifications.length === 0} onClick={dismissAll}>
                          <i className='tabler-trash' />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </div>
                  <Divider />
                  <ScrollWrapper>
                    {notifications.length === 0 ? (
                      <div className='flex flex-col items-center justify-center gap-2 px-6 py-12 text-center'>
                        <CustomAvatar color='primary' skin='light-static' size={56}>
                          <i className='tabler-bell-off text-3xl' />
                        </CustomAvatar>
                        <Typography variant='h6'>{dictionary.emptyTitle}</Typography>
                        <Typography variant='body2' color='text.secondary'>
                          {dictionary.emptyDescription}
                        </Typography>
                      </div>
                    ) : (
                      notifications.map((notification, index) => {
                        const icon = CATEGORY_ICONS[notification.category] || 'tabler-bell'
                        const iconColor = CATEGORY_ICON_COLORS[notification.category] || 'text-primary'

                        return (
                          <button
                            type='button'
                            key={notification.id}
                            className={classnames(
                              'flex w-full cursor-pointer gap-3 border-b border-divider bg-transparent pli-4 plb-3 text-start',
                              {
                                'border-b-0': index === notifications.length - 1
                              }
                            )}
                            onClick={() => openNotification(notification)}
                          >
                            <span className='flex size-10 shrink-0 items-center justify-center' aria-hidden='true'>
                              <i className={classnames(icon, iconColor)} />
                            </span>
                            <span className='min-is-0 flex-auto'>
                              <span className='flex items-start gap-2'>
                                <Typography
                                  component='span'
                                  variant='body2'
                                  className='flex-auto font-semibold'
                                  color='text.primary'
                                >
                                  {notification.title}
                                </Typography>
                              </span>
                              <Typography
                                component='span'
                                variant='caption'
                                color='text.secondary'
                                className='mt-1 line-clamp-2'
                              >
                                {notification.description}
                              </Typography>
                              <Typography
                                component='span'
                                variant='caption'
                                color='text.disabled'
                                className='mt-1 block'
                              >
                                {relativeTime(notification.timestamp, locale)}
                              </Typography>
                            </span>
                          </button>
                        )
                      })
                    )}
                  </ScrollWrapper>
                  {notifications.length > 0 && (
                    <>
                      <Divider />
                      <div className='p-3'>
                        <Button fullWidth size='small' variant='tonal' onClick={viewAllNotifications}>
                          {dictionary.viewAll}
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </ClickAwayListener>
            </Paper>
          </Fade>
        )}
      </Popper>
    </>
  )
}

export default NotificationDropdown
