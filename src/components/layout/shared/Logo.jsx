'use client'

// MUI Imports
import { useColorScheme } from '@mui/material/styles'

// Context Imports
import { useBranding } from '@/contexts/BrandingProvider'

const FALLBACK_LIGHT_LOGO = '/images/asantech-logo.png'
const FALLBACK_DARK_LOGO = '/images/asantech-logo-white.svg'

const Logo = ({ className = '' }) => {
  const { mode } = useColorScheme()
  const { lightLogoUrl, darkLogoUrl } = useBranding()
  const isDarkMode = mode === 'dark'

  return (
    <span
      className={`brand-logo-container flex items-center ${className}`}
      data-active-mode={isDarkMode ? 'dark' : 'light'}
      suppressHydrationWarning
    >
      <img
        className='brand-logo brand-logo-light'
        src={lightLogoUrl || FALLBACK_LIGHT_LOGO}
        alt='Company logo'
        draggable={false}
        onError={event => {
          event.currentTarget.onerror = null
          event.currentTarget.src = FALLBACK_LIGHT_LOGO
        }}
      />
      <img
        className='brand-logo brand-logo-dark'
        src={darkLogoUrl || FALLBACK_DARK_LOGO}
        alt='Company logo'
        draggable={false}
        onError={event => {
          event.currentTarget.onerror = null
          event.currentTarget.src = FALLBACK_DARK_LOGO
        }}
      />
    </span>
  )
}

export default Logo
