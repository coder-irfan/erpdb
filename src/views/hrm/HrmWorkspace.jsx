'use client'

import { useEffect, useState } from 'react'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { createPortal } from 'react-dom'

import { useTopLoader } from 'nextjs-toploader'
import Button from '@mui/material/Button'

import StaffListTable from './staff/StaffListTable'
import StaffContractsView from './contracts/StaffContractsView'
import StaffLeavesView from './leaves/StaffLeavesView'
import TimesheetsView from './timesheets/TimesheetsView'
import HrmReportsView from './reports/HrmReportsView'
import TeamsView from './teams/TeamsView'

const TAB_CONFIG = [
  {
    key: 'staff',
    label: 'staffList',
    icon: 'tabler-users',
    color: 'var(--mui-palette-primary-main)',
    contrastColor: 'var(--mui-palette-primary-contrastText)'
  },
  {
    key: 'contracts',
    label: 'staffContracts',
    icon: 'tabler-file-text',
    color: 'var(--mui-palette-info-main)',
    contrastColor: 'var(--mui-palette-info-contrastText)'
  },
  {
    key: 'teams',
    label: 'teams',
    icon: 'tabler-users-group',
    color: 'var(--mui-palette-primary-main)',
    contrastColor: 'var(--mui-palette-primary-contrastText)'
  },
  {
    key: 'leaves',
    label: 'leaves',
    icon: 'tabler-calendar-time',
    color: 'var(--mui-palette-secondary-main)',
    contrastColor: 'var(--mui-palette-secondary-contrastText)'
  },
  {
    key: 'timesheets',
    label: 'timesheets',
    icon: 'tabler-clock',
    color: 'var(--mui-palette-warning-main)',
    contrastColor: 'var(--mui-palette-warning-contrastText)'
  },
  {
    key: 'reports',
    label: 'hrmReports',
    icon: 'tabler-chart-bar',
    color: 'var(--mui-palette-success-main)',
    contrastColor: 'var(--mui-palette-success-contrastText)'
  }
]

const DEFAULT_TAB = 'staff'

const HrmWorkspace = ({ locale, labels, dictionaries, setup, initialData, permissions, timesheetOptions }) => {
  const [tabsTarget, setTabsTarget] = useState(null)
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const topLoader = useTopLoader()
  const availableTabs = TAB_CONFIG.filter(item => permissions[item.key].read)
  const availableTabKeys = availableTabs.map(item => item.key)
  const requestedTab = searchParams.get('tab') || DEFAULT_TAB
  const fallbackTab = availableTabKeys.includes(DEFAULT_TAB) ? DEFAULT_TAB : availableTabKeys[0]
  const activeTab = availableTabKeys.includes(requestedTab) ? requestedTab : fallbackTab

  const navigate = tab => {
    if (tab === activeTab) return

    const params = new URLSearchParams(searchParams.toString())

    if (tab === DEFAULT_TAB) params.delete('tab')
    else params.set('tab', tab)

    topLoader.start()
    router.push(params.toString() ? `${pathname}?${params}` : pathname, { scroll: false })
  }

  useEffect(() => {
    setTabsTarget(document.getElementById('hrm-workspace-tabs'))
  }, [])

  useEffect(() => {
    if (!activeTab || (requestedTab === activeTab && (requestedTab !== DEFAULT_TAB || !searchParams.has('tab')))) return

    const params = new URLSearchParams(searchParams.toString())

    if (activeTab === DEFAULT_TAB) params.delete('tab')
    else params.set('tab', activeTab)

    router.replace(params.toString() ? `${pathname}?${params}` : pathname, { scroll: false })
  }, [activeTab, pathname, requestedTab, router, searchParams])

  const tabNavigation = (
    <div className='no-scrollbar w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain'>
      <nav
        className='flex w-max min-w-max flex-row flex-nowrap items-center gap-2 scroll-smooth'
        aria-label={labels.hrm}
      >
        {availableTabs.map(item => {
          const selected = activeTab === item.key

          const tabStyle = {
            color: selected ? item.contrastColor : item.color,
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
              className='h-10 w-auto shrink-0 justify-start whitespace-nowrap rounded-md border px-3 font-semibold normal-case transition-[filter,background-color] hover:brightness-95'
              style={tabStyle}
            >
              {labels[item.label] || dictionaries.teams?.title || item.label}
            </Button>
          )
        })}
      </nav>
    </div>
  )

  return (
    <div className='flex flex-col gap-5'>
      {tabsTarget ? createPortal(tabNavigation, tabsTarget) : tabNavigation}

      {activeTab === 'staff' && (
        <StaffListTable
          {...initialData.staff}
          {...permissions.staff}
          locale={locale}
          dictionary={dictionaries.staff}
          contractDictionary={dictionaries.contracts}
          contractFormDictionary={dictionaries.contractsMain}
          baseCurrency={setup.currency_code}
        />
      )}
      {activeTab === 'teams' && <TeamsView locale={locale} dictionary={dictionaries.teams} {...permissions.teams} />}
      {activeTab === 'contracts' && (
        <StaffContractsView
          {...initialData.contracts}
          {...permissions.contracts}
          locale={locale}
          dictionary={dictionaries.contracts}
          contractDictionary={dictionaries.contractsMain}
        />
      )}
      {activeTab === 'leaves' && <StaffLeavesView locale={locale} dictionary={dictionaries.leaves} />}
      {activeTab === 'timesheets' && (
        <TimesheetsView {...timesheetOptions} locale={locale} dictionary={dictionaries.timesheets} />
      )}
      {activeTab === 'reports' && (
        <HrmReportsView
          {...initialData.reports}
          {...permissions.reports}
          locale={locale}
          dictionary={dictionaries.reports}
          contractDictionary={dictionaries.contractsMain}
          setup={setup}
        />
      )}
    </div>
  )
}

export default HrmWorkspace
