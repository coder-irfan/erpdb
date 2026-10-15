'use client'

import classnames from 'classnames'

import NotificationsDropdown from '@components/layout/shared/NotificationsDropdown'
import NavSearch from '@components/layout/shared/search'
import UserDropdown from '@components/layout/shared/UserDropdown'
import PreferencesDropdown from '@components/layout/shared/PreferencesDropdown'
import LanguageDropdown from '@components/layout/shared/LanguageDropdown'
import GuideButton from '@components/layout/shared/GuideButton'
import { SidebarCollapseToggle } from '@components/layout/shared/LayoutControls'

import { verticalLayoutClasses } from '@layouts/utils/layoutClasses'

import NavToggle from './NavToggle'

const NavbarContent = ({ dictionary }) => {
  return (
    <div
      className={classnames(
        verticalLayoutClasses.navbarContent,
        'flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap sm:gap-4 is-full'
      )}
    >
      <div className='topbar-utility-bar'>
        <NavToggle />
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
