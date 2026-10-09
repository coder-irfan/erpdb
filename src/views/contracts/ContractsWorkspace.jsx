'use client'

import { useEffect, useState } from 'react'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { useTopLoader } from 'nextjs-toploader'
import { createPortal } from 'react-dom'

import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'

import InvoicesView from '@/views/invoices/InvoicesView'

import ContractServicePlaceholder from './ContractServicePlaceholder'
import ContractsOverview from './ContractsOverview'
import ContractsView from './ContractsView'
import WebsiteContractsView from './WebsiteContractsView'

const TAB_LABELS = {
  en: {
    overview: 'Overview',
    'website-development': 'Website Dev',
    'graphic-design': 'Graphic Design',
    'hosting-domain': 'Hosting & Domain',
    database: 'Database',
    clients: 'Clients',
    others: 'Others',
    expiring: 'Expiring Soon',
    invoices: 'Invoices'
  },
  fa: {
    overview: 'نمای کلی',
    'website-development': 'توسعه وب‌سایت',
    'graphic-design': 'طراحی گرافیک',
    'hosting-domain': 'هاست و دامنه',
    database: 'دیتابیس',
    clients: 'مشتریان',
    others: 'سایر',
    expiring: 'در حال انقضا',
    invoices: 'صورت‌حساب‌ها'
  },
  ps: {
    overview: 'عمومي کتنه',
    'website-development': 'وېب پراختیا',
    'graphic-design': 'ګرافیک ډیزاین',
    'hosting-domain': 'هوسټ او ډومېن',
    database: 'ډیټابیس',
    clients: 'پېرودونکي',
    others: 'نور',
    expiring: 'ژر پای ته رسېږي',
    invoices: 'صورتحسابونه'
  }
}

const TAB_STYLES = [
  ['tabler-layout-dashboard', 'var(--mui-palette-primary-main)', 'var(--mui-palette-primary-contrastText)'],
  ['tabler-world-code', 'var(--mui-palette-info-main)', 'var(--mui-palette-info-contrastText)'],
  ['tabler-brush', 'var(--mui-palette-secondary-main)', 'var(--mui-palette-secondary-contrastText)'],
  ['tabler-server', 'var(--mui-palette-warning-main)', 'var(--mui-palette-warning-contrastText)'],
  ['tabler-database', 'var(--mui-palette-success-main)', 'var(--mui-palette-success-contrastText)'],
  ['tabler-users', 'var(--mui-palette-info-main)', 'var(--mui-palette-info-contrastText)'],
  ['tabler-file-text', 'var(--mui-palette-secondary-main)', 'var(--mui-palette-secondary-contrastText)'],
  ['tabler-clock-exclamation', 'var(--mui-palette-warning-main)', 'var(--mui-palette-warning-contrastText)'],
  ['tabler-receipt', 'var(--mui-palette-success-main)', 'var(--mui-palette-success-contrastText)']
]

const AGENCY_TABS = [
  'overview',
  'website-development',
  'graphic-design',
  'hosting-domain',
  'database',
  'others',
  'expiring',
  'invoices'
]

const GENERIC_TABS = ['overview', 'clients', 'others', 'expiring', 'invoices']
const SERVICE_TABS = new Set(['graphic-design', 'hosting-domain', 'database'])

const ContractsWorkspace = ({ locale, mode, dictionaries, setup, permissions }) => {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const topLoader = useTopLoader()
  const [headerActions, setHeaderActions] = useState(null)
  const labels = TAB_LABELS[locale] || TAB_LABELS.en
  const configuredTabs = mode === 'GENERIC' ? GENERIC_TABS : AGENCY_TABS

  const availableTabs = configuredTabs.filter(tab => {
    if (tab === 'others') return permissions.others.read
    if (tab === 'invoices') return permissions.invoices.read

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
    setHeaderActions(document.getElementById('contracts-workspace-tabs'))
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
    <nav className='grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap' aria-label='Contracts workspace'>
      {availableTabs.map((tab, index) => {
        const selected = tab === activeTab
        const [icon, color, contrastColor] = TAB_STYLES[index % TAB_STYLES.length]

        const tabStyle = {
          color: selected ? contrastColor : color,
          backgroundColor: selected
            ? color
            : `color-mix(in srgb, ${color} 12%, var(--mui-palette-background-paper))`,
          borderColor: selected ? color : `color-mix(in srgb, ${color} 36%, var(--mui-palette-divider))`
        }

        return (
          <Card
            key={tab}
            className='h-11 w-full overflow-hidden rounded-md border shadow-none transition-colors hover:brightness-95 sm:w-auto sm:min-w-28'
            style={tabStyle}
          >
            <CardActionArea className='h-full' onClick={() => navigate(tab)} aria-current={selected ? 'page' : undefined}>
              <CardContent className='flex h-full items-center justify-center gap-1.5 px-3 py-2'>
                <i className={`${icon} text-lg`} />
                <Typography className='whitespace-nowrap text-sm font-semibold' color='inherit'>
                  {labels[tab]}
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

      {activeTab === 'overview' && <ContractsOverview {...customerProps} />}
      {activeTab === 'clients' && <ContractsView {...customerProps} />}
      {activeTab === 'expiring' && <ContractsView {...customerProps} initialStatusFilter='EXPIRING' />}
      {activeTab === 'website-development' && mode === 'AGENCY' && (
        <WebsiteContractsView {...customerProps} websiteDictionary={dictionaries.website} />
      )}
      {SERVICE_TABS.has(activeTab) && (
        <ContractServicePlaceholder
          title={labels[activeTab]}
          description='The service workspace is ready. Service-specific fields and workflows will be added in a later step.'
        />
      )}
      {activeTab === 'others' && (
        <ContractsView
          locale={locale}
          dictionary={dictionaries.contracts}
          setup={setup}
          {...permissions.others}
          scope='OTHERS'
          contractContext='OTHERS'
        />
      )}
      {activeTab === 'invoices' && (
        <InvoicesView locale={locale} dictionary={dictionaries.invoices} setup={setup} {...permissions.invoices} />
      )}
    </div>
  )
}

export default ContractsWorkspace
