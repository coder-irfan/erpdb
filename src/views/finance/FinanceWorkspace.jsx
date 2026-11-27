'use client'

import { useEffect, useState } from 'react'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { createPortal } from 'react-dom'

import { useTopLoader } from 'nextjs-toploader'
import Button from '@mui/material/Button'

import FinanceIncomeView from './income/FinanceIncomeView'
import FinanceExpenseView from './expense/FinanceExpenseView'
import FinanceSalaryView from './salary/FinanceSalaryView'
import FinanceLoansView from './loans/FinanceLoansView'
import InventoryManagementView from './inventory/InventoryManagementView'
import FinanceReportsView from './reports/FinanceReportsView'

const TAB_CONFIG = [
  {
    key: 'income',
    label: 'incomes',
    icon: 'tabler-cash',
    color: 'var(--mui-palette-primary-main)',
    contrastColor: 'var(--mui-palette-primary-contrastText)'
  },
  {
    key: 'expenses',
    label: 'expenses',
    icon: 'tabler-receipt-2',
    color: 'var(--mui-palette-error-main)',
    contrastColor: 'var(--mui-palette-error-contrastText)'
  },
  {
    key: 'salary',
    label: 'salary',
    icon: 'tabler-wallet',
    color: 'var(--mui-palette-secondary-main)',
    contrastColor: 'var(--mui-palette-secondary-contrastText)'
  },
  {
    key: 'loans',
    label: 'loans',
    icon: 'tabler-hand-holding-dollar',
    color: 'var(--mui-palette-warning-main)',
    contrastColor: 'var(--mui-palette-warning-contrastText)'
  },
  {
    key: 'inventory',
    label: 'inventory',
    icon: 'tabler-package',
    color: 'var(--mui-palette-success-main)',
    contrastColor: 'var(--mui-palette-success-contrastText)'
  },
  { key: 'reports', label: 'financeReports', icon: 'tabler-chart-bar', color: '#0891B2', contrastColor: '#FFFFFF' }
]

const DEFAULT_TAB = 'income'

const FinanceWorkspace = ({ locale, labels, dictionaries, setup, permissions, generatedAt }) => {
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
    setTabsTarget(document.getElementById('finance-workspace-tabs'))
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
        aria-label={labels.finance}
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
              className='h-10 w-auto shrink-0 justify-start whitespace-nowrap rounded-xl border px-3 font-semibold normal-case transition-[filter,background-color] hover:brightness-95'
              style={tabStyle}
            >
              {labels[item.label]}
            </Button>
          )
        })}
      </nav>
    </div>
  )

  return (
    <div className='flex flex-col gap-6'>
      {tabsTarget ? createPortal(tabNavigation, tabsTarget) : tabNavigation}

      {activeTab === 'income' && (
        <FinanceIncomeView
          {...permissions.income}
          locale={locale}
          dictionary={dictionaries.income}
          invoiceDictionary={dictionaries.invoices}
          setup={setup}
        />
      )}
      {activeTab === 'expenses' && (
        <FinanceExpenseView
          {...permissions.expenses}
          locale={locale}
          dictionary={dictionaries.expenses}
          setup={setup}
        />
      )}
      {activeTab === 'salary' && (
        <FinanceSalaryView {...permissions.salary} locale={locale} dictionary={dictionaries.salary} />
      )}
      {activeTab === 'loans' && (
        <FinanceLoansView {...permissions.loans} locale={locale} dictionary={dictionaries.loans} setup={setup} />
      )}
      {activeTab === 'inventory' && (
        <InventoryManagementView
          {...permissions.inventory}
          locale={locale}
          dictionary={dictionaries.inventory}
          setup={setup}
        />
      )}
      {activeTab === 'reports' && (
        <FinanceReportsView
          {...permissions.reports}
          locale={locale}
          dictionary={dictionaries.reports}
          setup={setup}
          generatedAt={generatedAt}
        />
      )}
    </div>
  )
}

export default FinanceWorkspace
