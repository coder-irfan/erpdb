'use client'

// React Imports
import { useRef, useState } from 'react'

// Next Imports
import { usePathname, useParams, useSearchParams } from 'next/navigation'

import { useRouter } from 'nextjs-toploader/app'

// MUI Imports
import Button from '@mui/material/Button'
import Popper from '@mui/material/Popper'
import Fade from '@mui/material/Fade'
import Paper from '@mui/material/Paper'
import ClickAwayListener from '@mui/material/ClickAwayListener'
import MenuList from '@mui/material/MenuList'
import MenuItem from '@mui/material/MenuItem'

// Third-party Imports
import ReactCountryFlag from 'react-country-flag'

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
  const labels = getSharedDictionary(lang).languages
  const selectedLanguage = languageData.find(language => language.langCode === lang) || languageData[0]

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
      <Button
        ref={anchorRef}
        onClick={handleToggle}
        color='inherit'
        className='topbar-action-pill topbar-language-action min-is-0 items-center justify-center'
      >
        <ReactCountryFlag
          svg
          countryCode={selectedLanguage.countryCode}
          aria-label={labels.flagLabel.replace('{country}', selectedLanguage.countryCode)}
          className='text-lg leading-none'
        />
        <span className='hidden lg:inline-flex'>{labels[selectedLanguage.langCode]}</span>
        <i className='tabler-chevron-down hidden text-base leading-none sm:inline-flex' aria-hidden='true' />
      </Button>
      <Popper
        open={open}
        transition
        disablePortal
        placement='bottom-end'
        anchorEl={anchorRef.current}
        className='min-is-[160px] !mbs-3 z-[1]'
      >
        {({ TransitionProps, placement }) => (
          <Fade {...TransitionProps} style={{ transformOrigin: placement === 'bottom-end' ? 'left top' : 'right top' }}>
            <Paper className={`topbar-dropdown ${settings.skin === 'bordered' ? 'border shadow-none' : 'shadow-lg'}`}>
              <ClickAwayListener onClickAway={handleClose}>
                <MenuList onKeyDown={handleClose}>
                  {languageData.map(locale => (
                    <MenuItem
                      key={locale.langCode}
                      onClick={() => handleLanguageChange(locale.langCode)}
                      selected={lang === locale.langCode}
                      className='gap-2'
                    >
                      <ReactCountryFlag
                        svg
                        countryCode={locale.countryCode}
                        aria-label={labels.flagLabel.replace('{country}', locale.countryCode)}
                        className='text-xl'
                      />
                      <span>{labels[locale.langCode]}</span>
                    </MenuItem>
                  ))}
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
