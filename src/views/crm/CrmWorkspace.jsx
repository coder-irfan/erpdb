'use client'

import { useEffect, useState } from 'react'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { createPortal } from 'react-dom'

import { useTopLoader } from 'nextjs-toploader'
import Button from '@mui/material/Button'

import ClientsView from './ClientsView'
import CrmOverview from './CrmOverview'
import LeadsView from './LeadsView'
import VisitorsView from './VisitorsView'

const TAB_CONFIG = [
  {
    key: 'overview',
    icon: 'tabler-layout-dashboard',
    color: 'var(--mui-palette-primary-main)',
    contrastColor: 'var(--mui-palette-primary-contrastText)'
  },
  {
    key: 'visitors',
    icon: 'tabler-users',
    color: 'var(--mui-palette-info-main)',
    contrastColor: 'var(--mui-palette-info-contrastText)'
  },
  {
    key: 'leads',
    icon: 'tabler-target-arrow',
    color: 'var(--mui-palette-secondary-main)',
    contrastColor: 'var(--mui-palette-secondary-contrastText)'
  },
  {
    key: 'clients',
    icon: 'tabler-building-community',
    color: 'var(--mui-palette-success-main)',
    contrastColor: 'var(--mui-palette-success-contrastText)'
  }
]

const CrmWorkspace = ({ locale, currencyCode, dictionary, moduleDictionaries, permissions, setup }) => {
  const [tabsTarget, setTabsTarget] = useState(null)
  const router = useRouter()
  const topLoader = useTopLoader()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const availableTabs = TAB_CONFIG.filter(item => item.key === 'overview' || permissions[item.key].read)
  const availableTabKeys = availableTabs.map(item => item.key)
  const requestedTab = searchParams.get('tab') || 'overview'
  const activeTab = availableTabKeys.includes(requestedTab) ? requestedTab : 'overview'

  const navigate = tab => {
    if (tab === activeTab) return

    const params = new URLSearchParams(searchParams.toString())

    if (tab === 'overview') params.delete('tab')
    else params.set('tab', tab)

    const query = params.toString()

    topLoader.start()
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  useEffect(() => {
    setTabsTarget(document.getElementById('crm-workspace-tabs'))
  }, [])

  useEffect(() => {
    if (requestedTab === activeTab) return

    const params = new URLSearchParams(searchParams.toString())

    params.delete('tab')
    router.replace(params.toString() ? `${pathname}?${params}` : pathname, { scroll: false })
  }, [activeTab, pathname, requestedTab, router, searchParams])

  const tabNavigation = (
    <div className='no-scrollbar w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain'>
      <nav
        className='flex w-max min-w-max flex-row flex-nowrap items-center gap-2 scroll-smooth'
        aria-label={dictionary.tabsLabel}
      >
        {availableTabs.map(item => {
          const selected = activeTab === item.key
          const textColor = selected ? item.contrastColor : item.color

          const tabStyle = {
            color: textColor,
            backgroundColor: selected
              ? item.color
              : `color-mix(in srgb, ${item.color} 12%, var(--mui-palette-background-paper))`,
            borderColor: selected ? item.color : `color-mix(in srgb, ${item.color} 36%, var(--mui-palette-divider))`
          }

          return (
            <Button
              key={item.key}
              size='small'
              startIcon={<i className={`${item.icon} text-lg`} />}
              onClick={() => navigate(item.key)}
              aria-current={selected ? 'page' : undefined}
              className='h-10 shrink-0 whitespace-nowrap rounded-xl border px-3 font-semibold normal-case transition-[filter,background-color] hover:brightness-95'
              style={tabStyle}
            >
              {dictionary.tabs[item.key]}
            </Button>
          )
        })}
      </nav>
    </div>
  )

  return (
    <div className='flex flex-col gap-6'>
      {tabsTarget ? createPortal(tabNavigation, tabsTarget) : tabNavigation}

      {activeTab === 'overview' && (
        <CrmOverview
          locale={locale}
          currencyCode={currencyCode}
          dictionary={dictionary}
          moduleDictionaries={moduleDictionaries}
          permissions={permissions}
          onNavigate={navigate}
        />
      )}
      {activeTab === 'visitors' && (
        <VisitorsView
          locale={locale}
          dictionary={moduleDictionaries.visitors}
          setup={setup}
          {...permissions.visitors}
        />
      )}
      {activeTab === 'leads' && (
        <LeadsView
          locale={locale}
          dictionary={moduleDictionaries.leads}
          currencyCode={currencyCode}
          setup={setup}
          {...permissions.leads}
        />
      )}
      {activeTab === 'clients' && (
        <ClientsView
          locale={locale}
          dictionary={moduleDictionaries.clients}
          currencyCode={currencyCode}
          setup={setup}
          {...permissions.clients}
        />
      )}
    </div>
  )
}

export default CrmWorkspace
