'use client'

import { useEffect, useState } from 'react'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { createPortal } from 'react-dom'

import { useTopLoader } from 'nextjs-toploader'

import Button from '@mui/material/Button'

import InvoicesView from '@/views/invoices/InvoicesView'

import ContractsOverview from './ContractsOverview'
import ContractsView from './ContractsView'
import CancelledContractsView from './CancelledContractsView'
import DatabaseContractsView from './DatabaseContractsView'
import ExpiringContractsView from './ExpiringContractsView'
import GraphicDesignContractsView from './GraphicDesignContractsView'
import WebsiteContractsView from './WebsiteContractsView'
import HostingContractsView from './HostingContractsView'

const TAB_STYLES = [
  ['tabler-layout-dashboard', 'var(--mui-palette-primary-main)', 'var(--mui-palette-primary-contrastText)'],
  ['tabler-world-code', 'var(--mui-palette-info-main)', 'var(--mui-palette-info-contrastText)'],
  ['tabler-brush', 'var(--mui-palette-secondary-main)', 'var(--mui-palette-secondary-contrastText)'],
  ['tabler-server', 'var(--mui-palette-warning-main)', 'var(--mui-palette-warning-contrastText)'],
  ['tabler-database', 'var(--mui-palette-success-main)', 'var(--mui-palette-success-contrastText)'],
  ['tabler-building-store', '#7C3AED', '#FFFFFF'],
  ['tabler-clock-exclamation', 'var(--mui-palette-warning-main)', 'var(--mui-palette-warning-contrastText)'],
  ['tabler-file-x', 'var(--mui-palette-error-main)', 'var(--mui-palette-error-contrastText)'],
  ['tabler-receipt', '#0891B2', '#FFFFFF']
]

const AGENCY_TABS = [
  'overview',
  'website-development',
  'graphic-design',
  'hosting-domain',
  'database',
  'others',
  'expiring',
  'cancelled',
  'invoices'
]

const GENERIC_TABS = ['overview', 'clients', 'others', 'expiring', 'cancelled', 'invoices']

const ContractsWorkspace = ({ locale, mode, dictionaries, setup, permissions }) => {
  const [tabsTarget, setTabsTarget] = useState(null)
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const topLoader = useTopLoader()
  const labels = dictionaries.workspace
  const configuredTabs = mode === 'GENERIC' ? GENERIC_TABS : AGENCY_TABS

  const availableTabs = configuredTabs.filter(tab => {
    if (tab === 'others') return permissions.others.read
    if (tab === 'invoices') return permissions.invoices.read
    if (tab === 'cancelled') return permissions.customer.read || permissions.others.read

    return permissions.customer.read
  })

  const requestedTab = searchParams.get('tab') || 'overview'
  const activeTab = availableTabs.includes(requestedTab) ? requestedTab : availableTabs[0] || 'overview'

  const navigate = tab => {
    if (tab === activeTab) return

    const params = new URLSearchParams(searchParams.toString())

    if (tab === 'overview') params.delete('tab')
    else params.set('tab', tab)

    topLoader.start()
    router.push(params.toString() ? `${pathname}?${params}` : pathname, { scroll: false })
  }

  useEffect(() => {
    setTabsTarget(document.getElementById('contracts-workspace-tabs'))
  }, [])

  useEffect(() => {
    if (requestedTab === activeTab || (requestedTab === 'overview' && !searchParams.has('tab'))) return

    const params = new URLSearchParams(searchParams.toString())

    if (activeTab === 'overview') params.delete('tab')
    else params.set('tab', activeTab)

    router.replace(params.toString() ? `${pathname}?${params}` : pathname, { scroll: false })
  }, [activeTab, pathname, requestedTab, router, searchParams])

  const customerProps = {
    locale,
    dictionary: dictionaries.contracts,
    setup,
    ...permissions.customer,
    scope: 'CUSTOMER',
    contractContext: 'CUSTOMER'
  }

  const tabNavigation = (
    <div className='no-scrollbar w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain'>
      <nav
        className='flex w-max min-w-max flex-row flex-nowrap items-center gap-2 scroll-smooth'
        aria-label={labels.tabsLabel}
      >
        {availableTabs.map((tab, index) => {
          const selected = tab === activeTab
          const [icon, color, contrastColor] = TAB_STYLES[index % TAB_STYLES.length]

          const tabStyle = {
            color: selected ? contrastColor : color,
            backgroundColor: selected ? color : `color-mix(in srgb, ${color} 12%, var(--mui-palette-background-paper))`,
            borderColor: selected ? color : `color-mix(in srgb, ${color} 36%, var(--mui-palette-divider))`
          }

          return (
            <Button
              key={tab}
              size='small'
              startIcon={<i className={`${icon} text-lg`} />}
              onClick={() => navigate(tab)}
              aria-current={selected ? 'page' : undefined}
              className='h-10 w-auto shrink-0 justify-start whitespace-nowrap rounded-xl border px-3 font-semibold normal-case transition-[filter,background-color] hover:brightness-95'
              style={tabStyle}
            >
              {labels[tab]}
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
        <ContractsOverview locale={locale} dictionary={dictionaries.contracts} permissions={permissions} />
      )}
      {activeTab === 'clients' && <ContractsView {...customerProps} showStats={false} />}
      {activeTab === 'expiring' && (
        <ExpiringContractsView
          {...customerProps}
          expiringDictionary={dictionaries.expiring}
          serviceDictionaries={{
            website: dictionaries.website,
            hosting: dictionaries.hosting,
            database: dictionaries.database,
            graphic: dictionaries.graphic
          }}
        />
      )}
      {activeTab === 'cancelled' && (
        <CancelledContractsView
          locale={locale}
          dictionary={dictionaries.contracts}
          workspaceDictionary={dictionaries.workspace}
          setup={setup}
          permissions={permissions}
          serviceDictionaries={{
            website: dictionaries.website,
            hosting: dictionaries.hosting,
            database: dictionaries.database,
            graphic: dictionaries.graphic
          }}
        />
      )}
      {activeTab === 'website-development' && mode === 'AGENCY' && (
        <WebsiteContractsView {...customerProps} websiteDictionary={dictionaries.website} />
      )}
      {activeTab === 'hosting-domain' && mode === 'AGENCY' && (
        <HostingContractsView {...customerProps} hostingDictionary={dictionaries.hosting} />
      )}
      {activeTab === 'database' && mode === 'AGENCY' && (
        <DatabaseContractsView {...customerProps} databaseDictionary={dictionaries.database} />
      )}
      {activeTab === 'graphic-design' && mode === 'AGENCY' && (
        <GraphicDesignContractsView {...customerProps} graphicDictionary={dictionaries.graphic} />
      )}
      {activeTab === 'others' && (
        <ContractsView
          locale={locale}
          dictionary={dictionaries.contracts}
          setup={setup}
          {...permissions.others}
          scope='OTHERS'
          contractContext='OTHERS'
          showStats={false}
        />
      )}
      {activeTab === 'invoices' && (
        <InvoicesView
          locale={locale}
          dictionary={dictionaries.invoices}
          setup={setup}
          {...permissions.invoices}
          showStats={false}
        />
      )}
    </div>
  )
}

export default ContractsWorkspace
