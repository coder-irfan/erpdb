'use client'

// React Imports
import { useRef, useState } from 'react'

// Next Imports
import { usePathname, useParams, useSearchParams } from 'next/navigation'

import { useRouter } from 'nextjs-toploader/app'

// MUI Imports
import IconButton from '@mui/material/IconButton'
import Popper from '@mui/material/Popper'
import Fade from '@mui/material/Fade'
import Paper from '@mui/material/Paper'
import ClickAwayListener from '@mui/material/ClickAwayListener'
import MenuList from '@mui/material/MenuList'
import MenuItem from '@mui/material/MenuItem'
import Tooltip from '@mui/material/Tooltip'
import { useTheme } from '@mui/material/styles'

// Third-party Imports
import { AF, US } from 'country-flag-icons/react/3x2'

// Hook Imports
import { useSettings } from '@core/hooks/useSettings'

// Config Imports
import { i18n } from '@/configs/i18n'
import { getSharedDictionary } from '@/data/dictionaries/shared'

const getLocalePath = (pathName, locale) => {
  const segments = (pathName || '/').split('/').filter(Boolean)

  while (i18n.locales.includes(segments[0])) {
    segments.shift()
  }

  return `/${[locale, ...segments].join('/')}`
}

// Vars
const languageData = [
  {
    langCode: 'en',
    countryCode: 'US'
  },
  {
    langCode: 'fa',
    countryCode: 'AF'
  },
  {
    langCode: 'ps',
    countryCode: 'AF'
  }
]

const flagComponents = {
  AF,
  US
}

const LanguageDropdown = () => {
  // States
  const [open, setOpen] = useState(false)

  // Refs
  const anchorRef = useRef(null)

  // Hooks
  const pathName = usePathname()
  const searchParams = useSearchParams()
  const router = useRouter()
  const { settings } = useSettings()
  const { lang } = useParams()
  const theme = useTheme()
  const labels = getSharedDictionary(lang).languages
  const selectedLanguage = languageData.find(language => language.langCode === lang) || languageData[0]
  const SelectedFlag = flagComponents[selectedLanguage.countryCode]

  const handleClose = () => {
    setOpen(false)
  }

  const handleToggle = () => {
    setOpen(prevOpen => !prevOpen)
  }

  const handleLanguageChange = locale => {
    const query = searchParams.toString()

    router.push(`${getLocalePath(pathName, locale)}${query ? `?${query}` : ''}`)
    handleClose()
  }

  return (
    <>
      <Tooltip title={labels[selectedLanguage.langCode]} arrow>
        <IconButton
        ref={anchorRef}
        onClick={handleToggle}
        color='inherit'
        className='topbar-icon-action topbar-language-action'
        aria-label={labels[selectedLanguage.langCode]}
      >
        <SelectedFlag
          aria-label={labels.flagLabel.replace('{country}', selectedLanguage.countryCode)}
          className='h-4 w-6 rounded-[1px] object-cover'
        />
        </IconButton>
      </Tooltip>
      <Popper
        open={open}
        transition
        disablePortal
        placement={theme.direction === 'rtl' ? 'bottom-start' : 'bottom-end'}
        anchorEl={anchorRef.current}
        className='min-is-[160px] !mbs-3 z-[1]'
      >
        {({ TransitionProps, placement }) => (
          <Fade {...TransitionProps} style={{ transformOrigin: placement === 'bottom-end' ? 'right top' : 'left top' }}>
            <Paper className={`topbar-dropdown ${settings.skin === 'bordered' ? 'border shadow-none' : 'shadow-lg'}`}>
              <ClickAwayListener onClickAway={handleClose}>
                <MenuList className='p-2' onKeyDown={handleClose}>
                  {languageData.map(locale => {
                    const Flag = flagComponents[locale.countryCode]

                    return (
                      <MenuItem
                        key={locale.langCode}
                        onClick={() => handleLanguageChange(locale.langCode)}
                        selected={lang === locale.langCode}
                        className='min-h-0 rounded-md gap-2 px-3 py-1.5'
                      >
                        <Flag
                          aria-label={labels.flagLabel.replace('{country}', locale.countryCode)}
                          className='h-4 w-6 rounded-[1px] object-cover'
                        />
                        <span>{labels[locale.langCode]}</span>
                      </MenuItem>
                    )
                  })}
                </MenuList>
              </ClickAwayListener>
            </Paper>
          </Fade>
        )}
      </Popper>
    </>
  )
}

export default LanguageDropdown
