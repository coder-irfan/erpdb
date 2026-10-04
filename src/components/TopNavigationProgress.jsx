'use client'

// React Imports
import { useMemo } from 'react'

// Third-party Imports
import NextTopLoader from 'nextjs-toploader'
import { useMedia } from 'react-use'

// Context and Hook Imports
import { useBranding } from '@/contexts/BrandingProvider'
import { useSettings } from '@core/hooks/useSettings'

// Config Imports
import { DEFAULT_BRANDING } from '@/configs/branding'

const HEX_COLOR_PATTERN = /^#(?:[\da-f]{3}|[\da-f]{6})$/i

const normalizeHex = (value, fallback) => {
  const color = String(value || '').trim()

  if (!HEX_COLOR_PATTERN.test(color)) return fallback

  const hex = color.slice(1)

  return `#${hex.length === 3 ? [...hex].map(character => character.repeat(2)).join('') : hex}`.toUpperCase()
}

/**
 * A single app-wide loading indicator for route changes.  Its color comes from
 * the same settings state used by the MUI theme, so it updates when branding is
 * changed without relying on a browser-only CSS-variable read during hydration.
 */
const TopNavigationProgress = ({ systemMode }) => {
  const { settings } = useSettings()
  const branding = useBranding()
  const systemPrefersDark = useMedia('(prefers-color-scheme: dark)', systemMode === 'dark')
  const mode = settings.mode === 'system' ? (systemPrefersDark ? 'dark' : 'light') : settings.mode || systemMode
  const primaryKey = mode === 'dark' ? 'primaryColorDark' : 'primaryColorLight'
  const fallback = DEFAULT_BRANDING[primaryKey]

  const primaryColor = useMemo(
    () => normalizeHex(settings[primaryKey] || branding[primaryKey], fallback),
    [branding, fallback, primaryKey, settings]
  )

  return (
    <NextTopLoader
      color={primaryColor}
      initialPosition={0.08}
      crawlSpeed={200}
      height={3}
      crawl
      showSpinner={false}
      easing='ease'
      speed={200}
      shadow={`0 0 10px ${primaryColor}, 0 0 5px ${primaryColor}`}
    />
  )
}

export default TopNavigationProgress
