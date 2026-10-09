'use client'

import { useEffect, useState } from 'react'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { useTopLoader } from 'nextjs-toploader'
import { createPortal } from 'react-dom'

import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

import ClientsView from './ClientsView'
import CrmOverview from './CrmOverview'
import LeadsView from './LeadsView'
import VisitorsView from './VisitorsView'

const TAB_CONFIG = [
  {
    key: 'overview',
    icon: 'tabler-layout-dashboard',
    inactiveClass: 'bg-primaryLighter text-primary',
    activeClass: 'bg-primary',
    inactiveColor: 'var(--mui-palette-primary-main)',
    activeColor: 'var(--mui-palette-primary-contrastText)'
  },
  {
    key: 'visitors',
    icon: 'tabler-users',
    inactiveClass: 'bg-infoLighter text-info',
    activeClass: 'bg-info',
    inactiveColor: 'var(--mui-palette-info-main)',
    activeColor: 'var(--mui-palette-primary-contrastText)'
  },
  {
    key: 'leads',
    icon: 'tabler-target-arrow',
    inactiveClass: 'bg-secondaryLighter text-secondary',
    activeClass: 'bg-secondary',
    inactiveColor: 'var(--mui-palette-secondary-main)',
    activeColor: 'var(--mui-palette-primary-contrastText)'
  },
  {
    key: 'clients',
    icon: 'tabler-building-community',
    inactiveClass: 'bg-successLighter text-success',
    activeClass: 'bg-success',
    inactiveColor: 'var(--mui-palette-success-main)',
    activeColor: 'var(--mui-palette-primary-contrastText)'
  }
]

const CrmWorkspace = ({ locale, currencyCode, dictionary, moduleDictionaries, permissions, setup }) => {
  const router = useRouter()
  const topLoader = useTopLoader()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [headerActions, setHeaderActions] = useState(null)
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
    if (requestedTab === activeTab) return

    const params = new URLSearchParams(searchParams.toString())

    params.delete('tab')
    router.replace(params.toString() ? `${pathname}?${params}` : pathname, { scroll: false })
  }, [activeTab, pathname, requestedTab, router, searchParams])

  useEffect(() => {
    setHeaderActions(document.getElementById('crm-workspace-tabs'))
  }, [])

  const tabNavigation = (
    <nav className='grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap' aria-label={dictionary.tabsLabel}>
      {availableTabs.map(item => {
        const selected = activeTab === item.key
        const textColor = selected ? item.activeColor : item.inactiveColor

        return (
          <Card
            key={item.key}
            className={`h-11 w-full max-w-none overflow-hidden rounded-md border shadow-none transition-colors sm:w-28 ${selected ? item.activeClass : `${item.inactiveClass} border-transparent hover:border-current`}`}
            style={{ color: textColor }}
          >
            <CardActionArea
              className='h-full'
              onClick={() => navigate(item.key)}
              aria-current={selected ? 'page' : undefined}
            >
              <CardContent className='flex h-full items-center justify-center gap-1.5 p-2' style={{ color: textColor }}>
                <i className={`${item.icon} text-lg`} />
                <Typography className='truncate text-base font-semibold' style={{ color: textColor }}>
                  {dictionary.tabs[item.key]}
                </Typography>
              </CardContent>
            </CardActionArea>
          </Card>
        )
      })}
    </nav>
  )

  return (
    <div className='flex flex-col gap-5'>
      {headerActions && createPortal(tabNavigation, headerActions)}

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
        <VisitorsView locale={locale} dictionary={moduleDictionaries.visitors} setup={setup} {...permissions.visitors} />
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
