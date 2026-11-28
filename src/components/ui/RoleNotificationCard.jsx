'use client'

import { useEffect, useMemo, useState } from 'react'

import { useParams } from 'next/navigation'

import { useRouter } from 'nextjs-toploader/app'

import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'

import { useNotifications } from '@/contexts/NotificationProvider'
import { getClientDictionary } from '@/data/dictionaries/shared'
import { formatAfghanDateTime } from '@/utils/afghanDate'
import { getLocalizedUrl } from '@/utils/i18n'

const PRIORITY = {
  CRITICAL: {
    icon: 'tabler-alert-octagon',
    iconClassName: 'text-error',
    accentClassName: 'border-s-error',
    iconBackgroundClassName: 'bg-error/10'
  },
  URGENT: {
    icon: 'tabler-alert-triangle',
    iconClassName: 'text-error',
    accentClassName: 'border-s-error',
    iconBackgroundClassName: 'bg-error/10'
  },
  WARNING: {
    icon: 'tabler-alert-circle',
    iconClassName: 'text-warning',
    accentClassName: 'border-s-warning',
    iconBackgroundClassName: 'bg-warning/10'
  },
  INFO: {
    icon: 'tabler-info-circle',
    iconClassName: 'text-info',
    accentClassName: 'border-s-info',
    iconBackgroundClassName: 'bg-info/10'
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
      className={`pointer-events-auto overflow-hidden border-s-4 ${appearance.accentClassName}`}
    >
      <div className='flex items-start gap-3 px-4 pb-3 pt-4'>
        <span
          className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full ${appearance.iconBackgroundClassName} ${appearance.iconClassName}`}
          aria-hidden='true'
        >
          <i className={`${CATEGORY_ICONS[notification.category] || 'tabler-bell'} text-lg`} />
        </span>
        <div className='min-is-0 flex-auto'>
          <div className='flex items-start gap-2 pe-1'>
            <h3 className='min-is-0 flex-auto text-sm font-semibold leading-5 text-textPrimary'>{notification.title}</h3>
            <span
              className={`inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold ${appearance.iconClassName}`}
            >
              {labels.priorities[notification.priority] || notification.priority}
            </span>
          </div>
          <p className='mt-1 line-clamp-2 text-xs leading-5 text-textSecondary'>{notification.description}</p>
          <time className='mt-2 flex items-center gap-1 text-[11px] text-textDisabled' dateTime={notification.timestamp}>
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
      <div className='flex items-center justify-end gap-1 border-t border-divider px-2 py-1.5'>
        {notification.suppressionScope ? (
          <IconButton
            size='small'
            aria-label={labels.doNotShowAgain}
            onClick={() => void onSuppress(notification.id)}
            sx={stableHeaderButtonSx}
          >
            <i className='tabler-bell-off text-base' />
          </IconButton>
        ) : null}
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
  const { notifications, dismiss, markRead, suppress } = useNotifications()
  const labels = getClientDictionary(locale).notifications.card
  const [isToastVisible, setIsToastVisible] = useState(false)
  const [isDismissing, setIsDismissing] = useState(false)

  const queued = useMemo(
    () =>
      notifications.filter(
        item =>
          item.unread &&
          ['CRITICAL', 'URGENT'].includes(item.priority)
      ),
    [notifications]
  )

  const visible = queued[0]
  const visibleId = visible?.id
  const hiddenCount = Math.max(0, queued.length - 1)

  useEffect(() => {
    if (!visibleId) return undefined

    setIsDismissing(false)
    setIsToastVisible(false)
    const frame = window.requestAnimationFrame(() => setIsToastVisible(true))

    return () => window.cancelAnimationFrame(frame)
  }, [visibleId])

  const act = async notification => {
    await markRead(notification.id)
    if (notification.actionUrl) router.push(getLocalizedUrl(notification.actionUrl, locale))
  }

  const viewMore = () => {
    router.push(getLocalizedUrl('/notifications', locale))
  }

  const dismissWithAnimation = async notificationsToDismiss => {
    if (isDismissing) return

    setIsDismissing(true)
    setIsToastVisible(false)
    window.setTimeout(() => {
      void Promise.all(notificationsToDismiss.map(notification => dismiss(notification.id)))
    }, 200)
  }

  if (!visible) return null

  return (
    <aside
      className='pointer-events-none fixed end-4 top-20 z-[1300] w-[min(380px,calc(100vw-2rem))] sm:end-6 sm:top-24'
      aria-label={labels.regionLabel}
    >
      <div
        className={`pointer-events-auto overflow-hidden rounded-2xl border border-divider bg-backgroundPaper shadow-lg transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none ${
          isToastVisible ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0'
        }`}
      >
        <div className='flex items-center justify-between gap-3 border-b border-divider px-4 py-2.5'>
          <span className='text-xs font-semibold text-textPrimary'>{labels.regionLabel}</span>
          {hiddenCount > 0 && (
            <Button size='small' variant='text' onClick={viewMore} sx={stableHeaderButtonSx}>
              {labels.more.replace('{count}', hiddenCount)}
            </Button>
          )}
        </div>
        <div>
          <RoleNotificationCard
            notification={visible}
            locale={locale}
            onAction={act}
            onDismiss={() => dismissWithAnimation([visible])}
            onSuppress={suppress}
          />
        </div>
      </div>
    </aside>
  )
}

export default RoleNotificationStack
