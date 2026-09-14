// Next Imports
import { NextResponse } from 'next/server'

// Third-party Imports
import { match } from '@formatjs/intl-localematcher'
import Negotiator from 'negotiator'
import { getToken } from 'next-auth/jwt'

// Config Imports
import { i18n } from '@/configs/i18n'
import { getConfidentialUploadPolicy, isPublicUploadDirectory } from '@/configs/uploadAccess'
import { USER_DEACTIVATED_CODE, USER_DEACTIVATED_MESSAGE } from '@/libs/authDeactivation'
import { hasPermission } from '@/utils/rbac'

const publicRoutes = new Set(['/login', '/forgot-password', '/reset-password', '/auth/accept-invite'])

const cronWebhookRoutes = new Set([
  '/api/contracts/cron/check-expirations',
  '/api/hrm/contracts/cron/check-expirations',
  '/api/notifications/cron/sync'
])

const routeMatches = (routePath, basePath) => routePath === basePath || routePath.startsWith(`${basePath}/`)

const routePermissionRules = [
  {
    matches: routePath =>
      routeMatches(routePath, '/setup/audit-logs') ||
      routeMatches(routePath, '/options/audit-logs') ||
      routeMatches(routePath, '/settings/audit-logs'),
    permissions: ['audit:read']
  },
  {
    matches: routePath => routeMatches(routePath, '/setup/roles') || routeMatches(routePath, '/settings/roles'),
    permissions: ['settings_roles:read', 'settings_users:read']
  },
  { matches: routePath => routeMatches(routePath, '/setup/company-setup'), permissions: ['setup_company:read'] },
  { matches: routePath => routeMatches(routePath, '/setup/email-settings'), permissions: ['setup_email:read'] },
  { matches: routePath => routeMatches(routePath, '/setup/support'), permissions: ['support.tickets.view'] },
  {
    matches: routePath => routeMatches(routePath, '/setup'),
    permissions: ['setup_company:read', 'setup_email:read', 'support.tickets.view']
  },
  {
    matches: routePath => routeMatches(routePath, '/options/hrm/positions'),
    permissions: ['options_hrm_positions:read']
  },
  {
    matches: routePath => routeMatches(routePath, '/options/hrm/leave-types'),
    permissions: ['options_hrm_leave_types:read']
  },
  { matches: routePath => routeMatches(routePath, '/options/hrm/payroll'), permissions: ['options_hrm_payroll:read'] },
  { matches: routePath => routeMatches(routePath, '/options/crm/leads'), permissions: ['options_crm_leads:read'] },
  {
    matches: routePath => routeMatches(routePath, '/options/crm/visitors'),
    permissions: ['options_crm_visitors:read']
  },
  {
    matches: routePath => routeMatches(routePath, '/options/contract-management/contract-types'),
    permissions: ['options_contract_types:read']
  },
  {
    matches: routePath => routeMatches(routePath, '/options/contract-management/contract-templates'),
    permissions: ['options_contract_templates:read']
  },
  {
    matches: routePath => routeMatches(routePath, '/options/contract-management/contracts'),
    permissions: ['options_contract_policies:read']
  },
  {
    matches: routePath => routeMatches(routePath, '/options/contract-management/countries'),
    permissions: ['options_contract_countries:read']
  },
  {
    matches: routePath => routeMatches(routePath, '/options/contract-management/invoices'),
    permissions: ['options_invoices:read']
  },
  {
    matches: routePath => routeMatches(routePath, '/options/finance-management/inventory-categories'),
    permissions: ['options_inventory_categories:read']
  },
  {
    matches: routePath => routeMatches(routePath, '/options/finance/income-categories'),
    permissions: ['options_income_categories:read']
  },
  {
    matches: routePath => routeMatches(routePath, '/options/finance-management/expense-categories'),
    permissions: ['options_expense_categories:read']
  },
  { matches: routePath => routeMatches(routePath, '/options'), permissions: ['options:read'] },
  { matches: routePath => routeMatches(routePath, '/finance/inventory'), permissions: ['finance_inventory:read'] },
  { matches: routePath => routeMatches(routePath, '/finance/loans'), permissions: ['finance_loan:read'] },
  { matches: routePath => routeMatches(routePath, '/finance/reports'), permissions: ['finance_reports:read'] },
  {
    matches: routePath => routeMatches(routePath, '/finance/income') || routeMatches(routePath, '/finance/incomes'),
    permissions: ['finance_income:read']
  },
  { matches: routePath => routeMatches(routePath, '/finance/expenses'), permissions: ['finance_expense:read'] },
  { matches: routePath => routeMatches(routePath, '/finance/salary'), permissions: ['finance_salary:read'] },
  { matches: routePath => routeMatches(routePath, '/finance'), permissions: ['finance:read'] },
  {
    matches: routePath => routeMatches(routePath, '/hrm/staff') || routeMatches(routePath, '/hrm/staff-list'),
    permissions: ['hrm_staff:read']
  },
  { matches: routePath => routeMatches(routePath, '/hrm/contracts'), permissions: ['hrm_contract:read'] },
  { matches: routePath => routeMatches(routePath, '/hrm/leaves'), permissions: ['hrm_leave:read'] },
  { matches: routePath => routeMatches(routePath, '/hrm/timesheets'), permissions: ['hrm_timesheet:read'] },
  {
    matches: routePath => routeMatches(routePath, '/hrm/payroll'),
    permissions: ['hrm_payroll:read', 'finance_salary:read']
  },
  { matches: routePath => routeMatches(routePath, '/hrm/reports'), permissions: ['hrm_reports:read'] },
  { matches: routePath => routeMatches(routePath, '/projects'), permissions: ['projects:read'] },
  { matches: routePath => routeMatches(routePath, '/tasks'), permissions: ['tasks:read', 'tasks:read_assigned'] },
  { matches: routePath => routeMatches(routePath, '/crm/leads'), permissions: ['crm_lead:read'] },
  { matches: routePath => routeMatches(routePath, '/crm/clients'), permissions: ['crm_client:read'] },
  { matches: routePath => routeMatches(routePath, '/crm/visitors'), permissions: ['crm_visitor:read'] },
  { matches: routePath => routeMatches(routePath, '/contracts/invoices'), permissions: ['contracts_invoice:read'] },
  { matches: routePath => routeMatches(routePath, '/contracts/others'), permissions: ['contracts_other:read'] },
  {
    matches: routePath => routeMatches(routePath, '/contracts') || routeMatches(routePath, '/contract'),
    permissions: ['contracts:read']
  },
  { matches: routePath => routeMatches(routePath, '/dashboard'), permissions: ['dashboard:read'] }
]

export const isRouteAuthorized = (routePath, token) => {
  const rule = routePermissionRules.find(candidate => candidate.matches(routePath))

  if (!rule) return true

  if (rule.roles && !rule.roles.some(role => token?.roles?.includes(role))) return false
  if (token?.all_permissions === true || token?.roles?.includes('super_admin')) return true

  return rule.permissions.some(permission => hasPermission(token, permission))
}

const getPreferredLocale = request => {
  const acceptLanguage = request.headers.get('accept-language') || ''

  try {
    const languages = new Negotiator({ headers: { 'accept-language': acceptLanguage } }).languages()

    return match(languages, i18n.locales, i18n.defaultLocale)
  } catch {
    return i18n.defaultLocale
  }
}

const getTokenState = async request => {
  try {
    const token = await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET
    })

    if (!token) return { token: null, deactivated: false }

    const deactivated =
      token.error === USER_DEACTIVATED_CODE ||
      token.accountStatus !== 'ACTIVE' ||
      (token.staffStatus && token.staffStatus !== 'ACTIVE')

    return { token: deactivated ? null : token, deactivated }
  } catch {
    return { token: null, deactivated: false }
  }
}

export async function proxy(request) {
  const { pathname } = request.nextUrl

  if (pathname === '/uploads' || pathname.startsWith('/uploads/')) {
    const [, , directory] = pathname.split('/')

    if (directory && isPublicUploadDirectory(directory)) return NextResponse.next()

    const { token, deactivated } = await getTokenState(request)

    if (!token) {
      return NextResponse.json(
        deactivated
          ? { success: false, error: USER_DEACTIVATED_MESSAGE, code: USER_DEACTIVATED_CODE }
          : { success: false, error: 'Unauthorized', code: 'UNAUTHENTICATED' },
        { status: 401 }
      )
    }

    if (!getConfidentialUploadPolicy(directory)) {
      return NextResponse.json(
        { success: false, error: 'Access to this upload location is forbidden.', code: 'FORBIDDEN' },
        { status: 403 }
      )
    }

    const protectedUrl = request.nextUrl.clone()

    protectedUrl.pathname = `/api/protected-uploads${pathname.slice('/uploads'.length)}`

    return NextResponse.rewrite(protectedUrl)
  }

  if (pathname.startsWith('/api/auth') || cronWebhookRoutes.has(pathname)) {
    return NextResponse.next()
  }

  if (pathname.startsWith('/api/')) {
    const { token, deactivated } = await getTokenState(request)

    if (token) return NextResponse.next()

    return NextResponse.json(
      deactivated
        ? { success: false, error: USER_DEACTIVATED_MESSAGE, code: USER_DEACTIVATED_CODE }
        : { success: false, error: 'Unauthorized', code: 'UNAUTHENTICATED' },
      { status: 401 }
    )
  }

  const segments = pathname.split('/').filter(Boolean)
  const leadingLocales = []

  while (i18n.locales.includes(segments[0])) {
    leadingLocales.push(segments.shift())
  }

  if (leadingLocales.length > 1) {
    const normalizedUrl = request.nextUrl.clone()
    const activeLocale = leadingLocales.at(-1)

    normalizedUrl.pathname = `/${[activeLocale, ...segments].join('/')}`

    return NextResponse.redirect(normalizedUrl)
  }

  if (leadingLocales.length === 1) {
    const routePath = `/${segments.join('/')}`

    if (publicRoutes.has(routePath)) {
      return NextResponse.next()
    }

    const { token, deactivated } = await getTokenState(request)

    if (token) {
      if (!isRouteAuthorized(routePath, token)) {
        const forbiddenUrl = request.nextUrl.clone()

        forbiddenUrl.pathname = `/${leadingLocales[0]}/403`
        forbiddenUrl.search = ''

        return NextResponse.rewrite(forbiddenUrl, { status: 403 })
      }

      return NextResponse.next()
    }

    const loginUrl = request.nextUrl.clone()

    loginUrl.pathname = `/${leadingLocales[0]}/login`
    loginUrl.search = ''

    if (deactivated) loginUrl.searchParams.set('error', USER_DEACTIVATED_CODE)
    else loginUrl.searchParams.set('callbackUrl', `${pathname}${request.nextUrl.search}`)

    return NextResponse.redirect(loginUrl)
  }

  const localizedUrl = request.nextUrl.clone()
  const locale = getPreferredLocale(request)

  localizedUrl.pathname = pathname === '/' ? `/${locale}` : `/${locale}${pathname}`

  return NextResponse.redirect(localizedUrl)
}

export const config = {
  matcher: [
    '/uploads/:path*',
    '/((?!images|uploads|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\..*).*)'
  ]
}
