'use client'

import { useCallback, useRef, useState } from 'react'

import { useParams, usePathname, useSearchParams } from 'next/navigation'

import { useRouter } from 'nextjs-toploader/app'

import Button from '@mui/material/Button'
import ClickAwayListener from '@mui/material/ClickAwayListener'
import Collapse from '@mui/material/Collapse'
import Fade from '@mui/material/Fade'
import MenuItem from '@mui/material/MenuItem'
import MenuList from '@mui/material/MenuList'
import Paper from '@mui/material/Paper'
import Popper from '@mui/material/Popper'
import Tooltip from '@mui/material/Tooltip'

import ReactCountryFlag from 'react-country-flag'

import { useSettings } from '@core/hooks/useSettings'

import { i18n } from '@/configs/i18n'
import { useCurrency } from '@/contexts/CurrencyContext'
import { getSharedDictionary } from '@/data/dictionaries/shared'

const languages = [
  { code: 'en', countryCode: 'US' },
  { code: 'fa', countryCode: 'AF' },
  { code: 'ps', countryCode: 'AF' }
]

const currencies = {
  USD: { symbol: '$', label: 'USD' },
  AFN: { symbol: '؋', label: 'AFN' }
}

const getLocalePath = (pathName, locale) => {
  const segments = (pathName || '/').split('/').filter(Boolean)

  while (i18n.locales.includes(segments[0])) segments.shift()

  return `/${[locale, ...segments].join('/')}`
}

const PreferencesDropdown = () => {
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(null)
  const anchorRef = useRef(null)
  const pathName = usePathname()
  const searchParams = useSearchParams()
  const router = useRouter()
  const { lang } = useParams()
  const labels = getSharedDictionary(lang).languages
  const { settings, updateSettings } = useSettings()
  const { currentCurrency, exchangeRate, setCurrency } = useCurrency()

  const close = useCallback(() => {
    setOpen(false)
    setExpanded(null)
  }, [])

  const toggleSection = section => setExpanded(current => (current === section ? null : section))

  const setLanguage = locale => {
    const query = searchParams.toString()

    router.push(`${getLocalePath(pathName, locale)}${query ? `?${query}` : ''}`)
    close()
  }

  const setMode = mode => {
    if (settings.mode !== mode) updateSettings({ mode })
    close()
  }

  const setDisplayCurrency = currency => {
    if (currency !== currentCurrency) setCurrency(currency)
    close()
  }

  const selectedLanguage = languages.find(language => language.code === lang) || languages[0]

  return (
    <>
      <Tooltip title='Preferences' arrow>
        <Button
          ref={anchorRef}
          aria-label='Preferences'
          aria-haspopup='menu'
          aria-expanded={open}
          onClick={() => setOpen(current => !current)}
          className='topbar-icon-action topbar-preferences-action'
        >
          <i className='tabler-adjustments-horizontal text-xl' aria-hidden='true' />
        </Button>
      </Tooltip>
      <Popper open={open} transition disablePortal placement='bottom-end' anchorEl={anchorRef.current} className='min-is-[248px] !mbs-3 z-[1]'>
        {({ TransitionProps, placement }) => (
          <Fade {...TransitionProps} style={{ transformOrigin: placement === 'bottom-end' ? 'right top' : 'left top' }}>
            <Paper className={`topbar-dropdown ${settings.skin === 'bordered' ? 'border shadow-none' : 'shadow-lg'}`}>
              <ClickAwayListener onClickAway={close}>
                <MenuList aria-label='Preferences' onKeyDown={event => event.key === 'Escape' && close()}>
                  <MenuItem className='mli-2 gap-3' onClick={() => toggleSection('language')}>
                    <ReactCountryFlag svg countryCode={selectedLanguage.countryCode} className='text-lg' />
                    <span className='flex-1'>Language</span>
                    <span className='text-sm text-textSecondary'>{labels[selectedLanguage.code]}</span>
                    <i className={expanded === 'language' ? 'tabler-chevron-up' : 'tabler-chevron-down'} />
                  </MenuItem>
                  <Collapse in={expanded === 'language'}>
                    {languages.map(language => (
                      <MenuItem key={language.code} selected={lang === language.code} className='mis-4 gap-3' onClick={() => setLanguage(language.code)}>
                        <ReactCountryFlag svg countryCode={language.countryCode} className='text-lg' />
                        {labels[language.code]}
                      </MenuItem>
                    ))}
                  </Collapse>
                  <MenuItem className='mli-2 gap-3' onClick={() => toggleSection('currency')}>
                    <i className='tabler-currency-exchange text-lg' />
                    <span className='flex-1'>Display currency</span>
                    <span className='text-sm text-textSecondary'>{currencies[currentCurrency].label}</span>
                    <i className={expanded === 'currency' ? 'tabler-chevron-up' : 'tabler-chevron-down'} />
                  </MenuItem>
                  <Collapse in={expanded === 'currency'}>
                    {Object.entries(currencies).map(([code, option]) => (
                      <MenuItem key={code} selected={currentCurrency === code} className='mis-4 gap-3' onClick={() => setDisplayCurrency(code)}>
                        <span className='inline-flex size-6 items-center justify-center rounded bg-actionHover font-semibold'>{option.symbol}</span>
                        <span className='flex-1'>{option.label}</span>
                        {code === 'USD' && <span className='text-xs text-textSecondary'>1 = {exchangeRate} AFN</span>}
                      </MenuItem>
                    ))}
                  </Collapse>
                  <MenuItem className='mli-2 gap-3' onClick={() => toggleSection('appearance')}>
                    <i className='tabler-palette text-lg' />
                    <span className='flex-1'>Appearance</span>
                    <span className='capitalize text-sm text-textSecondary'>{settings.mode}</span>
                    <i className={expanded === 'appearance' ? 'tabler-chevron-up' : 'tabler-chevron-down'} />
                  </MenuItem>
                  <Collapse in={expanded === 'appearance'}>
                    {[
                      ['light', 'tabler-sun', 'Light'],
                      ['dark', 'tabler-moon-stars', 'Dark'],
                      ['system', 'tabler-device-laptop', 'System']
                    ].map(([mode, icon, label]) => (
                      <MenuItem key={mode} selected={settings.mode === mode} className='mis-4 gap-3' onClick={() => setMode(mode)}>
                        <i className={icon} />
                        {label}
                      </MenuItem>
                    ))}
                  </Collapse>
                </MenuList>
              </ClickAwayListener>
            </Paper>
          </Fade>
        )}
      </Popper>
    </>
  )
}

export default PreferencesDropdown
