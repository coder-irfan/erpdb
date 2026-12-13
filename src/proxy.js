// Next Imports
import { NextResponse } from 'next/server'

// Third-party Imports
import { match } from '@formatjs/intl-localematcher'
import Negotiator from 'negotiator'
import { getToken } from 'next-auth/jwt'

// Config Imports
import { i18n } from '@/configs/i18n'
import { USER_DEACTIVATED_CODE, USER_DEACTIVATED_MESSAGE } from '@/libs/authDeactivation'
import { SESSION_REVOKED_CODE, SESSION_REVOKED_MESSAGE } from '@/libs/authSession'
import { hasAgencyServices } from '@/libs/appMode'
import { hasPermission } from '@/utils/rbac'

const publicRoutes = new Set([
  '/login',
  '/forgot-password',
  '/reset-password',
  '/auth/accept-invite',
  '/auth/confirm-email-change'
])

const cronWebhookRoutes = new Set([
  '/api/contracts/cron/check-expirations',
  '/api/hrm/contracts/cron/check-expirations',
  '/api/hrm/leaves/cron/expire-pending',
  '/api/notifications/cron/sync'
])

const routeMatches = (routePath, basePath) => routePath === basePath || routePath.startsWith(`${basePath}/`)
const agencyOnlyRoutes = ['/options/contract-management/hosting-domain', '/options/contract-management/graphic-design']
const isAgencyOnlyRoute = routePath => agencyOnlyRoutes.some(basePath => routeMatches(routePath, basePath))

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
  {
    matches: routePath => routeMatches(routePath, '/options/hrm/off-days'),
    permissions: ['options_hrm_off_days:read', 'hrm:read']
  },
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
  {
    matches: routePath => routeMatches(routePath, '/finance/loans'),
    permissions: [
      'finance_loan:read',
      'finance_loan_staff:read',
      'finance_loan_corporate:read',
      'finance_loan_amounts:read',
      'finance_loan_repayment_schedule:read'
    ]
  },
  {
    matches: routePath => routeMatches(routePath, '/finance/reports'),
    permissions: [
      'finance_reports:read',
      'finance_reports_cashflow:read',
      'finance_reports_income_statement:read',
      'finance_reports_expenses:read',
      'finance_reports_receivables:read',
      'finance_reports_payroll_cost:read',
      'finance_reports_loan_exposure:read',
      'finance_reports_inventory_valuation:read',
      'finance_reports_project_profitability:read'
    ]
  },
  {
    matches: routePath => routeMatches(routePath, '/finance/income') || routeMatches(routePath, '/finance/incomes'),
    permissions: [
      'finance_income:read',
      'finance_income_amounts:read',
      'finance_income_receipts:read',
      'finance_income_payment_details:read'
    ]
  },
  {
    matches: routePath => routeMatches(routePath, '/finance/expenses'),
    permissions: [
      'finance_expense:read',
      'finance_expense:read_own',
      'finance_expense:read_team',
      'finance_expense_amounts:read',
      'finance_expense_receipts:read'
    ]
  },
  {
    matches: routePath => routeMatches(routePath, '/finance/salary'),
    permissions: [
      'finance_salary:read',
      'finance_salary_amounts:read',
      'finance_salary_deductions:read',
      'finance_salary_bank_details:read',
      'payroll_run:read',
      'payroll_employee_amounts:read',
      'payroll_payslip:read_all'
    ]
  },
  {
    matches: routePath => routeMatches(routePath, '/finance'),
    permissions: [
      'finance:read',
      'finance_income:read',
      'finance_expense:read',
      'finance_salary:read',
      'finance_loan:read',
      'finance_inventory:read',
      'finance_reports:read',
      'finance_income_amounts:read',
      'finance_income_receipts:read',
      'finance_income_payment_details:read',
      'finance_expense:read_own',
      'finance_expense:read_team',
      'finance_expense_amounts:read',
      'finance_expense_receipts:read',
      'finance_salary_amounts:read',
      'finance_salary_deductions:read',
      'finance_salary_bank_details:read',
      'payroll_run:read',
      'payroll_employee_amounts:read',
      'finance_loan_staff:read',
      'finance_loan_corporate:read',
      'finance_loan_amounts:read',
      'finance_loan_repayment_schedule:read',
      'finance_reports_cashflow:read',
      'finance_reports_income_statement:read',
      'finance_reports_expenses:read',
      'finance_reports_receivables:read',
      'finance_reports_payroll_cost:read',
      'finance_reports_loan_exposure:read',
      'finance_reports_inventory_valuation:read',
      'finance_reports_project_profitability:read'
    ]
  },
  {
    matches: routePath => routeMatches(routePath, '/hrm/staff') || routeMatches(routePath, '/hrm/staff-list'),
    permissions: ['hrm_staff:read']
  },
  { matches: routePath => routeMatches(routePath, '/hrm/contracts'), permissions: ['hrm_contract:read'] },
  { matches: routePath => routeMatches(routePath, '/hrm/leaves'), permissions: ['hrm_leave:read'] },
  { matches: routePath => routeMatches(routePath, '/hrm/timesheets'), permissions: ['hrm_timesheet:read'] },
  { matches: routePath => routeMatches(routePath, '/hrm/reports'), permissions: ['hrm_reports:read'] },
  {
    matches: routePath => routeMatches(routePath, '/hrm'),
    permissions: [
      'hrm:read',
      'hrm_staff:read',
      'hrm_contract:read',
      'hrm_leave:read',
      'hrm_timesheet:read',
      'hrm_reports:read'
    ]
  },
  {
    matches: routePath => routeMatches(routePath, '/projects'),
    permissions: ['projects:read', 'projects:read_assigned', 'projects:read_managed']
  },
  {
    matches: routePath => routeMatches(routePath, '/tasks'),
    permissions: ['tasks:read', 'tasks:read_assigned', 'tasks:read_own', 'tasks:read_project']
  },
  { matches: routePath => routeMatches(routePath, '/crm/leads'), permissions: ['crm_lead:read'] },
  { matches: routePath => routeMatches(routePath, '/crm/clients'), permissions: ['crm_client:read'] },
  { matches: routePath => routeMatches(routePath, '/crm/visitors'), permissions: ['crm_visitor:read'] },
  {
    matches: routePath => routeMatches(routePath, '/crm'),
    permissions: ['crm_overview:read', 'crm_visitor:read', 'crm_lead:read', 'crm_client:read']
  },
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
  if (token?.all_permissions === true || token?.roles?.some(role => ['system_owner', 'super_admin'].includes(role))) return true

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

    if (!token) return { token: null, deactivated: false, sessionRevoked: false }

    const deactivated =
      token.error === USER_DEACTIVATED_CODE ||
      token.error === SESSION_REVOKED_CODE ||
      token.accountStatus !== 'ACTIVE' ||
      (token.staffStatus && token.staffStatus !== 'ACTIVE')

    return { token: deactivated ? null : token, deactivated, sessionRevoked: token.error === SESSION_REVOKED_CODE }
  } catch {
    return { token: null, deactivated: false, sessionRevoked: false }
  }
}

export async function proxy(request) {
  const { pathname } = request.nextUrl

  if (pathname === '/uploads' || pathname.startsWith('/uploads/')) {
    const uploadUrl = request.nextUrl.clone()

    uploadUrl.pathname = `/api/uploads${pathname.slice('/uploads'.length)}`

    return NextResponse.rewrite(uploadUrl)
  }

  if (pathname === '/api/uploads' || pathname.startsWith('/api/uploads/')) {
    return NextResponse.next()
  }

  if (pathname.startsWith('/api/auth') || cronWebhookRoutes.has(pathname)) {
    return NextResponse.next()
  }

  if (pathname.startsWith('/api/')) {
    const { token, deactivated, sessionRevoked } = await getTokenState(request)

    if (token) return NextResponse.next()

    return NextResponse.json(
      deactivated
        ? {
            success: false,
            error: sessionRevoked ? SESSION_REVOKED_MESSAGE : USER_DEACTIVATED_MESSAGE,
            code: sessionRevoked ? SESSION_REVOKED_CODE : USER_DEACTIVATED_CODE
          }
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

    const { token, deactivated, sessionRevoked } = await getTokenState(request)

    if (token) {
      if (!hasAgencyServices() && isAgencyOnlyRoute(routePath)) {
        const notFoundUrl = request.nextUrl.clone()

        notFoundUrl.pathname = `/${leadingLocales[0]}/404`
        notFoundUrl.search = ''

        return NextResponse.rewrite(notFoundUrl, { status: 404 })
      }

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

    if (deactivated) loginUrl.searchParams.set('error', sessionRevoked ? SESSION_REVOKED_CODE : USER_DEACTIVATED_CODE)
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
    '/api/uploads/:path*',
    '/((?!images|uploads|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\..*).*)'
  ]
}
