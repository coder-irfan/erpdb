'use client'

import { useCallback, useEffect, useRef } from 'react'

import { useParams, usePathname } from 'next/navigation'

import { useTheme } from '@mui/material/styles'

import { driver } from 'driver.js'

import { getPageTour, tourUi } from '@/data/pageTours'

const useTour = () => {
  const pathname = usePathname()
  const { lang } = useParams()
  const theme = useTheme()
  const driverRef = useRef(null)
  const locale = ['en', 'fa', 'ps'].includes(lang) ? lang : 'en'

  useEffect(
    () => () => {
      driverRef.current?.destroy()
      driverRef.current = null
    },
    [pathname]
  )

  const startTour = useCallback(() => {
    driverRef.current?.destroy()

    const direction = locale === 'en' ? 'ltr' : 'rtl'
    const ui = tourUi[locale]
    const steps = getPageTour(pathname, locale).filter(({ element }) => document.querySelector(element))

    const instance = driver({
      steps,
      animate: true,
      smoothScroll: true,
      allowClose: true,
      overlayClickBehavior: 'close',
      overlayOpacity: theme.palette.mode === 'dark' ? 0.55 : 0.75,
      stagePadding: 8,
      stageRadius: 10,
      popoverOffset: 12,
      showProgress: true,
      progressText: ui.progress,
      nextBtnText: ui.next,
      prevBtnText: ui.previous,
      doneBtnText: ui.done,
      popoverClass: `dashboard-tour-popover dashboard-tour-popover-${direction}`,
      skipMissingElement: true,
      onPopoverRender: popover => {
        popover.wrapper.dir = direction
        popover.wrapper.lang = locale
      },
      onDestroyed: () => {
        driverRef.current = null
      }
    })

    driverRef.current = instance
    instance.drive()
  }, [locale, pathname, theme.palette.mode])

  return { startTour, locale, labels: tourUi[locale] }
}

export default useTour
