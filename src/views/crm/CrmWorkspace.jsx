'use client'

import { useEffect } from 'react'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import CardContent from '@mui/material/CardContent'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'

import ClientsView from './ClientsView'
import CrmOverview from './CrmOverview'
import LeadsView from './LeadsView'
import VisitorsView from './VisitorsView'

const MODULE_CONFIG = [
  { key: 'visitors', icon: 'tabler-users' },
  { key: 'leads', icon: 'tabler-target-arrow' },
  { key: 'clients', icon: 'tabler-building-community' }
]

const CrmWorkspace = ({ locale, currencyCode, dictionary, moduleDictionaries, permissions }) => {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const availableModules = MODULE_CONFIG.filter(item => permissions[item.key].read)
  const availableTabs = ['overview', ...availableModules.map(item => item.key)]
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
      <Card className='border border-divider/70 shadow-sm'>
        <CardContent className='flex flex-col gap-4 p-3 sm:p-4'>
          <div className='flex flex-wrap items-center justify-between gap-3 px-1'>
            <div>
              <Typography variant='h5'>{dictionary.title}</Typography>
              <Typography variant='body2' color='text.secondary'>
                {dictionary.description}
              </Typography>
            </div>
            <Tabs
              value={activeTab}
              variant='scrollable'
              scrollButtons='auto'
              onChange={(_, value) => navigate(value)}
              aria-label={dictionary.tabsLabel}
            >
              <Tab
                value='overview'
                label={dictionary.tabs.overview}
                icon={<i className='tabler-layout-dashboard' />}
                iconPosition='start'
              />
              {availableModules.map(item => (
                <Tab
                  key={item.key}
                  value={item.key}
                  label={dictionary.tabs[item.key]}
                  icon={<i className={item.icon} />}
                  iconPosition='start'
                />
              ))}
            </Tabs>
          </div>

          <div className='grid grid-cols-1 gap-3 md:grid-cols-3'>
            {availableModules.map(item => (
              <Card
                key={item.key}
                variant='outlined'
                className={
                  activeTab === item.key ? 'border-primary bg-primaryLighter' : 'border-divider bg-actionHover'
                }
              >
                <CardActionArea onClick={() => navigate(item.key)}>
                  <CardContent className='flex items-center gap-3 p-3 sm:p-4'>
                    <span
                      className={`flex size-10 shrink-0 items-center justify-center rounded ${activeTab === item.key ? 'bg-primary text-primaryContrast' : 'bg-paper text-primary'}`}
                    >
                      <i className={`${item.icon} text-xl`} />
                    </span>
                    <Typography className='font-semibold'>{dictionary.tabs[item.key]}</Typography>
                    <i className='tabler-chevron-right ms-auto text-textSecondary' />
                  </CardContent>
                </CardActionArea>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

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
