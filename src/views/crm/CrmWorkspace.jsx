'use client'

import { useEffect } from 'react'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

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
    activeClass: 'bg-primary text-white'
  },
  {
    key: 'visitors',
    icon: 'tabler-users',
    inactiveClass: 'bg-infoLighter text-info',
    activeClass: 'bg-info text-white'
  },
  {
    key: 'leads',
    icon: 'tabler-target-arrow',
    inactiveClass: 'bg-warningLighter text-warning',
    activeClass: 'bg-warning text-white'
  },
  {
    key: 'clients',
    icon: 'tabler-building-community',
    inactiveClass: 'bg-successLighter text-success',
    activeClass: 'bg-success text-white'
  }
]

const CrmWorkspace = ({ locale, currencyCode, dictionary, moduleDictionaries, permissions }) => {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const availableTabs = TAB_CONFIG.filter(item => item.key === 'overview' || permissions[item.key].read)
  const requestedTab = searchParams.get('tab') || 'overview'
  const activeTab = availableTabs.includes(requestedTab) ? requestedTab : 'overview'

  const navigate = tab => {
    const params = new URLSearchParams(searchParams.toString())

    if (tab === 'overview') params.delete('tab')
    else params.set('tab', tab)

    const query = params.toString()

    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  useEffect(() => {
    if (requestedTab === activeTab) return

    const params = new URLSearchParams(searchParams.toString())

    params.delete('tab')
    router.replace(params.toString() ? `${pathname}?${params}` : pathname, { scroll: false })
  }, [activeTab, pathname, requestedTab, router, searchParams])

  return (
    <div className='flex flex-col gap-5'>
      <nav className='grid grid-cols-2 gap-2 sm:flex sm:flex-wrap items-end' aria-label={dictionary.tabsLabel}>
        {availableTabs.map(item => {
          const selected = activeTab === item.key

          return (
            <Card
              key={item.key}
              className={`h-16 w-full max-w-none overflow-hidden border shadow-none transition-colors sm:w-40 ${selected ? item.activeClass : `${item.inactiveClass} border-transparent hover:border-current`}`}
            >
              <CardActionArea
                className='h-full'
                onClick={() => navigate(item.key)}
                aria-current={selected ? 'page' : undefined}
              >
                <CardContent className='flex h-full items-center gap-2.5 p-3'>
                  <i className={`${item.icon} text-xl`} />
                  <Typography className='truncate text-sm font-semibold'>{dictionary.tabs[item.key]}</Typography>
                </CardContent>
              </CardActionArea>
            </Card>
          )
        })}
      </nav>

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
        <VisitorsView locale={locale} dictionary={moduleDictionaries.visitors} {...permissions.visitors} />
      )}
      {activeTab === 'leads' && (
        <LeadsView
          locale={locale}
          dictionary={moduleDictionaries.leads}
          currencyCode={currencyCode}
          {...permissions.leads}
        />
      )}
      {activeTab === 'clients' && (
        <ClientsView
          locale={locale}
          dictionary={moduleDictionaries.clients}
          currencyCode={currencyCode}
          {...permissions.clients}
        />
      )}
    </div>
  )
}

export default CrmWorkspace
