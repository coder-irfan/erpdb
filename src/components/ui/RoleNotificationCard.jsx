'use client'

import { useMemo } from 'react'

import { useParams } from 'next/navigation'

import { useRouter } from 'nextjs-toploader/app'

import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'

import { useNotifications } from '@/contexts/NotificationProvider'
import { getClientDictionary } from '@/data/dictionaries/shared'
import { formatAfghanDateTime } from '@/utils/afghanDate'
import { getLocalizedUrl } from '@/utils/i18n'

const PRIORITY = {
  CRITICAL: {
    icon: 'tabler-alert-octagon',
    iconClassName: 'border-error/35 bg-errorLight text-error',
    cardClassName: 'border-error/45 border-s-4 bg-errorLight'
  },
  URGENT: {
    icon: 'tabler-alert-triangle',
    iconClassName: 'border-error/35 bg-errorLight text-error',
    cardClassName: 'border-error/45 border-s-4 bg-errorLight'
  },
  WARNING: {
    icon: 'tabler-alert-circle',
    iconClassName: 'border-warning/35 bg-warningLight text-warning',
    cardClassName: 'border-warning/45 border-s-4 bg-warningLight'
  },
  INFO: {
    icon: 'tabler-info-circle',
    iconClassName: 'border-info/35 bg-infoLight text-info',
    cardClassName: 'border-info/45 border-s-4 bg-infoLight'
  }
}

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

const RTL_LOCALES = new Set(['fa', 'ps'])
const stableHeaderButtonSx = { '&:hover': { backgroundColor: 'transparent' } }

export const RoleNotificationCard = ({ notification, locale, onAction, onDismiss, onSuppress }) => {
  const appearance = PRIORITY[notification.priority] || PRIORITY.INFO
  const labels = getClientDictionary(locale).notifications.card

  return (
    <article
      dir={RTL_LOCALES.has(locale) ? 'rtl' : 'ltr'}
      className={`pointer-events-auto overflow-hidden rounded-xl border shadow-sm ${appearance.cardClassName}`}
    >
      <div className='flex items-start gap-3 p-3'>
        <span
          className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border ${appearance.iconClassName}`}
          aria-hidden='true'
        >
          <i className={`${CATEGORY_ICONS[notification.category] || 'tabler-bell'} text-base`} />
        </span>
        <div className='min-is-0 flex-auto'>
          <div className='flex items-start gap-2'>
            <h3 className='min-is-0 flex-auto truncate text-sm font-bold leading-5 text-textPrimary'>{notification.title}</h3>
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${appearance.iconClassName}`}
            >
              <i className={`${appearance.icon} text-xs`} aria-hidden='true' />
              {labels.priorities[notification.priority] || notification.priority}
            </span>
          </div>
          <p className='mt-1 line-clamp-2 text-xs leading-5 text-textSecondary'>{notification.description}</p>
          <time className='mt-1.5 flex items-center gap-1 text-[11px] text-textDisabled' dateTime={notification.timestamp}>
            <i className='tabler-clock text-xs' aria-hidden='true' />
            {formatAfghanDateTime(notification.timestamp, locale, { dateStyle: 'medium' })}
          </time>
        </div>
        <IconButton
          size='small'
          aria-label={labels.dismiss}
          onClick={() => onDismiss(notification.id)}
          sx={stableHeaderButtonSx}
        >
          <i className='tabler-x text-base' />
        </IconButton>
      </div>
      <div className='flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-divider px-3 py-1.5'>
        {notification.suppressionScope ? (
          <FormControlLabel
            className='m-0 max-w-full'
            control={
              <Checkbox
                size='small'
                className='p-1'
                onChange={event => {
                  if (event.target.checked) void onSuppress(notification.id)
                }}
              />
            }
            label={<span className='text-[11px] leading-4 text-textSecondary'>{labels.doNotShowAgain}</span>}
          />
        ) : (
          <span />
        )}
        {notification.actionUrl && (
          <Button
            size='small'
            variant='text'
            onClick={() => onAction(notification)}
            endIcon={<i className={RTL_LOCALES.has(locale) ? 'tabler-arrow-left' : 'tabler-arrow-right'} />}
            sx={stableHeaderButtonSx}
          >
            {labels.view}
          </Button>
        )}
      </div>
    </article>
  )
}

const RoleNotificationStack = () => {
  const { lang: locale = 'en' } = useParams()
  const router = useRouter()
  const { notifications, dismiss, markRead, markAllRead, suppress } = useNotifications()
  const labels = getClientDictionary(locale).notifications.card

  const queued = useMemo(
    () =>
      notifications.filter(
        item =>
          item.unread &&
          ['CRITICAL', 'URGENT', 'WARNING'].includes(item.priority)
      ),
    [notifications]
  )

  const visible = queued[0]
  const hiddenCount = Math.max(0, queued.length - 1)

  if (!visible) return null

  const act = async notification => {
    await markRead(notification.id)
    if (notification.actionUrl) router.push(getLocalizedUrl(notification.actionUrl, locale))
  }

  const viewMore = async () => {
    await markAllRead()
    router.push(getLocalizedUrl('/notifications', locale))
  }

  const dismissQueuedNotifications = async () => {
    await Promise.all(queued.map(notification => dismiss(notification.id)))
  }

  return (
    <aside
      className='pointer-events-none fixed bottom-4 end-4 z-[1300] w-[min(380px,calc(100vw-2rem))] sm:bottom-6 sm:end-6'
      aria-label={labels.regionLabel}
    >
      <div className='pointer-events-auto overflow-hidden rounded-2xl border border-divider bg-backgroundPaper shadow-xl'>
        <div className='flex h-11 items-center gap-2 border-b border-divider px-2'>
          <Button
            size='small'
            variant='text'
            disableFocusRipple
            disableRipple
            onClick={viewMore}
            sx={stableHeaderButtonSx}
          >
            {labels.next}
          </Button>
          {hiddenCount > 0 && (
            <span className='min-is-0 flex-auto truncate text-center text-[11px] font-medium text-textSecondary'>
              {labels.more.replace('{count}', hiddenCount)}
            </span>
          )}
          <Button
            className='ms-auto'
            size='small'
            color='error'
            variant='text'
            disableFocusRipple
            disableRipple
            onClick={dismissQueuedNotifications}
            sx={stableHeaderButtonSx}
          >
            {labels.dismissAll}
          </Button>
        </div>
        <div className='p-2'>
          <RoleNotificationCard
            notification={visible}
            locale={locale}
            onAction={act}
            onDismiss={dismiss}
            onSuppress={suppress}
          />
        </div>
      </div>
    </aside>
  )
}

export default RoleNotificationStack
