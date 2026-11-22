'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import MuiBreadcrumbs from '@mui/material/Breadcrumbs'

import en from '@/data/dictionaries/en.json'
import fa from '@/data/dictionaries/fa.json'
import ps from '@/data/dictionaries/ps.json'

const LOCALES = new Set(['en', 'fa', 'ps'])
const DICTIONARIES = { en, fa, ps }

const SEGMENT_KEYS = {
  crm: 'crm',
  clients: 'crmClients',
  leads: 'crmLeads',
  visitors: 'visitors',
  contracts: 'contractModule',
  projects: 'projects',
  tasks: 'tasks',
  hrm: 'hrm',
  staff: 'staffList',
  leaves: 'leaves',
  timesheets: 'timesheets',
  payroll: 'payroll',
  finance: 'finance',
  income: 'incomes',
  expenses: 'expenses',
  salary: 'salary',
  loans: 'loans',
  inventory: 'inventory',
  options: 'options',
  setup: 'setupSettings',
  roles: 'rolesPermissions',
  support: 'supportFeedback',
  'audit-logs': 'systemAuditLogs',
  'company-setup': 'companySetup',
  'email-settings': 'emailSettings',
  'contract-management': 'contractManagement',
  'contract-templates': 'contractTemplates',
  'contract-types': 'contractTypes',
  'off-days': 'offDays'
}

const formatSegment = segment =>
  decodeURIComponent(segment)
    .replaceAll('-', ' ')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, character => character.toUpperCase())

const Breadcrumbs = () => {
  const pathname = usePathname()
  const segments = pathname.split('/').filter(Boolean)
  const locale = LOCALES.has(segments[0]) ? segments.shift() : 'en'
  const navigation = DICTIONARIES[locale].navigation

  if (segments[0] === 'dashboard') segments.shift()

  if (segments.at(-1) === 'print') return null
  if (segments.length === 0) return null

  const isCrmWorkspace = segments.length === 1 && segments[0] === 'crm'
  const isContractsWorkspace = segments.length === 1 && segments[0] === 'contracts'
  const isHrmWorkspace = segments.length === 1 && segments[0] === 'hrm'
  const isFinanceWorkspace = segments.length === 1 && segments[0] === 'finance'
  const isRolesPage = segments.length === 2 && segments[0] === 'setup' && segments[1] === 'roles'
  const hasHeaderAction = isCrmWorkspace || isContractsWorkspace || isHrmWorkspace || isFinanceWorkspace || isRolesPage

  return (
    <div
      className={`mb-4 ${hasHeaderAction ? 'flex w-full flex-col items-start justify-between gap-3 sm:flex-row sm:items-center' : ''}`}
    >
      <MuiBreadcrumbs
        data-tour='page-header'
        separator={<span aria-hidden='true'>/</span>}
        aria-label={navigation.breadcrumb || navigation.dashboard}
        className='shrink-0 text-xs text-muted-foreground text-textSecondary md:text-sm'
        sx={{ '& .MuiBreadcrumbs-ol, & .MuiBreadcrumbs-li': { alignItems: 'flex-start' } }}
      >
        <Link href={`/${locale}/dashboard`} className='inline-flex items-start gap-1 text-inherit hover:text-primary'>
          <i className='tabler-home text-base' aria-hidden='true' />
          <span>{navigation.dashboard}</span>
        </Link>
        {segments.map((segment, index) => {
          const isActive = index === segments.length - 1
          const key = segments.slice(0, index + 1).join('/')
          const label = navigation[SEGMENT_KEYS[segment]] || formatSegment(segment)

          return isActive ? (
            <span key={key} className='font-semibold text-foreground text-textPrimary' aria-current='page'>
              {label}
            </span>
          ) : (
            <span key={key} className='text-muted-foreground text-textSecondary'>
              {label}
            </span>
          )
        })}
      </MuiBreadcrumbs>
      {isCrmWorkspace && (
        <div
          id='crm-workspace-tabs'
          className='w-full min-w-0 max-w-full overflow-hidden sm:ms-auto sm:w-auto sm:max-w-[70%]'
        />
      )}
      {isContractsWorkspace && (
        <div
          id='contracts-workspace-tabs'
          className='w-full min-w-0 max-w-full overflow-hidden sm:ms-auto sm:w-auto sm:max-w-[70%]'
        />
      )}
      {isHrmWorkspace && (
        <div
          id='hrm-workspace-tabs'
          className='w-full min-w-0 max-w-full overflow-hidden sm:ms-auto sm:w-auto sm:max-w-[70%]'
        />
      )}
      {isFinanceWorkspace && (
        <div
          id='finance-workspace-tabs'
          className='w-full min-w-0 max-w-full overflow-hidden sm:ms-auto sm:w-auto sm:max-w-[70%]'
        />
      )}
      {isRolesPage && <div id='roles-page-action' className='shrink-0' />}
    </div>
  )
}

export default Breadcrumbs
