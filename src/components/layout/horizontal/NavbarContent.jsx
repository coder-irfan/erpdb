'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'

import classnames from 'classnames'

import Logo from '@components/layout/shared/Logo'
import NotificationsDropdown from '@components/layout/shared/NotificationsDropdown'
import NavSearch from '@components/layout/shared/search'
import UserDropdown from '@components/layout/shared/UserDropdown'
import PreferencesDropdown from '@components/layout/shared/PreferencesDropdown'
import LanguageDropdown from '@components/layout/shared/LanguageDropdown'
import GuideButton from '@components/layout/shared/GuideButton'
import { horizontalLayoutClasses } from '@layouts/utils/layoutClasses'
import { getLocalizedUrl } from '@/utils/i18n'

import NavToggle from './NavToggle'

const NavbarContent = ({ dictionary }) => {
  const { lang: locale } = useParams()

  return (
    <div
      className={classnames(
        horizontalLayoutClasses.navbarContent,
        'flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap sm:gap-4 is-full'
      )}
    >
      <div className='topbar-utility-bar'>
        <NavToggle />
        <div className='flex items-center gap-3'>
          <Link className='hidden lg:flex' href={getLocalizedUrl('/dashboard', locale)}>
            <Logo className='mobile-header-logo' />
          </Link>
          <GuideButton />
        </div>
      </div>
      <div className='topbar-action-bar'>
        <LanguageDropdown />
        <NavSearch dictionary={dictionary} />
        <PreferencesDropdown />
        <NotificationsDropdown dictionary={dictionary.notifications} />
        <UserDropdown dictionary={dictionary} />
      </div>
    </div>
  )
}

export default NavbarContent
