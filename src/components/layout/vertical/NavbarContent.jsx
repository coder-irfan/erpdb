'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'

import classnames from 'classnames'

import NotificationsDropdown from '@components/layout/shared/NotificationsDropdown'
import NavSearch from '@components/layout/shared/search'
import UserDropdown from '@components/layout/shared/UserDropdown'
import PreferencesDropdown from '@components/layout/shared/PreferencesDropdown'
import Logo from '@components/layout/shared/Logo'
import LanguageDropdown from '@components/layout/shared/LanguageDropdown'
import GuideButton from '@components/layout/shared/GuideButton'
import { SidebarCollapseToggle } from '@components/layout/shared/LayoutControls'

import { getLocalizedUrl } from '@/utils/i18n'
import { verticalLayoutClasses } from '@layouts/utils/layoutClasses'

import NavToggle from './NavToggle'

const NavbarContent = ({ dictionary }) => {
  const { lang: locale } = useParams()

  return (
    <div
      className={classnames(
        verticalLayoutClasses.navbarContent,
        'flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap sm:gap-4 is-full'
      )}
    >
      <div className='topbar-utility-bar'>
        <NavToggle />
        <Link className='flex lg:hidden' href={getLocalizedUrl('/dashboard', locale)}>
          <Logo className='mobile-header-logo' />
        </Link>
        <GuideButton />
        <SidebarCollapseToggle />
      </div>
      <div className='topbar-action-bar'>
        <LanguageDropdown />
        <NavSearch dictionary={dictionary} />
        <PreferencesDropdown />
        <NotificationsDropdown dictionary={dictionary?.notifications} />
        <UserDropdown dictionary={dictionary} />
      </div>
    </div>
  )
}

export default NavbarContent
