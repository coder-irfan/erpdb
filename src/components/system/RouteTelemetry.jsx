'use client'

import { useEffect } from 'react'

import { usePathname } from 'next/navigation'

export const ROUTE_HISTORY_STORAGE_KEY = 'erp.route-history'

const RouteTelemetry = () => {
  const pathname = usePathname()

  useEffect(() => {
    if (!pathname) return

    try {
      const stored = JSON.parse(window.sessionStorage.getItem(ROUTE_HISTORY_STORAGE_KEY) || '[]')
      const history = Array.isArray(stored) ? stored.filter(value => typeof value === 'string') : []

      if (history.at(-1) !== pathname) history.push(pathname)

      window.sessionStorage.setItem(ROUTE_HISTORY_STORAGE_KEY, JSON.stringify(history.slice(-12)))
    } catch {
      // Diagnostics are best-effort and must never interrupt navigation.
    }
  }, [pathname])

  return null
}

export default RouteTelemetry
