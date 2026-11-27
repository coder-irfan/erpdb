import { hasAgencyServices } from '@/libs/appMode'

const horizontalMenuData = dictionary => {
  const menuItems = [
    {
      label: dictionary.navigation.dashboard,
      icon: 'tabler-smart-home',
      href: '/dashboard',
      permission: 'dashboard:read'
    },
    {
      label: dictionary.navigation.hrm,
      icon: 'tabler-users',
      href: '/hrm',
      anyOf: [
        'hrm:read',
        'hrm_staff:read',
        'hrm_contract:read',
        'hrm_leave:read',
        'hrm_timesheet:read',
        'hrm_reports:read'
      ]
    },
    {
      label: dictionary.navigation.projects,
      icon: 'tabler-briefcase',
      anyOf: ['projects:read', 'projects:read_assigned', 'projects:read_managed'],
      href: '/projects'
    },
    {
      label: dictionary.navigation.contractModule,
      icon: 'tabler-file-text',
      permission: 'contracts:read',
      href: '/contracts'
    },
    {
      label: dictionary.navigation.crm,
      icon: 'tabler-user-check',
      href: '/crm',
      anyOf: ['crm_overview:read', 'crm_visitor:read', 'crm_lead:read', 'crm_client:read']
    },
    {
      label: dictionary.navigation.tasks,
      icon: 'tabler-checkbox',
      href: '/tasks',
      anyOf: ['tasks:read', 'tasks:read_assigned', 'tasks:read_own', 'tasks:read_project']
    },
    {
      label: dictionary.navigation.finance,
      icon: 'tabler-currency-dollar',
      href: '/finance',
      anyOf: [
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
      label: dictionary.navigation.options,
      icon: 'tabler-list-details',
      permission: 'options:read',
      children: [
        {
          label: dictionary.navigation.hrManagement,
          icon: 'tabler-users-group',
          permission: 'options:read',
          children: [
            {
              label: dictionary.navigation.staffPositions,
              href: '/options/hrm/positions',
              permission: 'options_hrm_positions:read'
            },
            {
              label: dictionary.navigation.leaveTypes,
              href: '/options/hrm/leave-types',
              permission: 'options_hrm_leave_types:read'
            },
            {
              label: dictionary.navigation.payrollOptions,
              href: '/options/hrm/payroll',
              permission: 'options_hrm_payroll:read'
            },
            {
              label: dictionary.navigation.offDays,
              href: '/options/hrm/off-days',
              anyOf: ['options_hrm_off_days:read', 'hrm:read']
            }
          ]
        },
        {
          label: dictionary.navigation.crmManagement,
          icon: 'tabler-user-check',
          permission: 'options:read',
          children: [
            {
              label: dictionary.navigation.crmLeadOptions,
              href: '/options/crm/leads',
              permission: 'options_crm_leads:read'
            },
            {
              label: dictionary.navigation.crmVisitorOptions,
              href: '/options/crm/visitors',
              permission: 'options_crm_visitors:read'
            }
          ]
        },
        {
          label: dictionary.navigation.contractManagement,
          icon: 'tabler-file-settings',
          permission: 'options:read',
          children: [
            {
              label: dictionary.navigation.contractTypes,
              href: '/options/contract-management/contract-types',
              permission: 'options_contract_types:read'
            },
            {
              label: dictionary.navigation.contractTemplates,
              href: '/options/contract-management/contract-templates',
              permission: 'options_contract_templates:read'
            },
            {
              label: dictionary.navigation.contractOptions,
              href: '/options/contract-management/contracts',
              permission: 'options_contract_policies:read'
            },
            {
              label: dictionary.navigation.contractCountries,
              href: '/options/contract-management/countries',
              permission: 'options_contract_countries:read'
            },
            {
              label: dictionary.navigation.hostingDomainOptions,
              href: '/options/contract-management/hosting-domain',
              permission: 'options_hosting_domain:read'
            },
            {
              label: dictionary.navigation.graphicDesignOptions,
              href: '/options/contract-management/graphic-design',
              permission: 'options_graphic_design:read'
            },
            {
              label: dictionary.navigation.invoiceOptions,
              href: '/options/contract-management/invoices',
              permission: 'options_invoices:read'
            }
          ]
        },
        {
          label: dictionary.navigation.financeManagement,
          icon: 'tabler-cash-banknote',
          permission: 'options:read',
          children: [
            {
              label: dictionary.navigation.inventoryCategories,
              href: '/options/finance-management/inventory-categories',
              permission: 'options_inventory_categories:read'
            },
            {
              label: dictionary.navigation.incomeCategories,
              href: '/options/finance/income-categories',
              permission: 'options_income_categories:read'
            },
            {
              label: dictionary.navigation.expenseCategories,
              href: '/options/finance-management/expense-categories',
              permission: 'options_expense_categories:read'
            }
          ]
        }
      ]
    },
    {
      label: dictionary.navigation.setupSettings,
      icon: 'tabler-building',
      permission: 'settings:manage',
      children: [
        {
          label: dictionary.navigation.companySetup,
          href: '/setup/company-setup',
          permission: 'setup_company:read'
        },
        {
          label: dictionary.emailSettings.menuTitle,
          href: '/setup/email-settings',
          permission: 'setup_email:read'
        },
        {
          label: dictionary.navigation.rolesPermissions,
          href: '/setup/roles',
          permission: 'settings_roles:read'
        },
        {
          label: dictionary.navigation.systemAuditLogs,
          href: '/setup/audit-logs',
          permission: 'audit:read'
        },
        {
          label: dictionary.navigation.supportFeedback,
          href: '/setup/support',
          permission: 'support.tickets.view'
        }
      ]
    }
  ]

  if (!hasAgencyServices()) {
    const contractManagement = menuItems[7].children.find(
      item => item.label === dictionary.navigation.contractManagement
    )

    if (contractManagement) {
      const agencyOnlyOptions = new Set([
        '/options/contract-management/hosting-domain',
        '/options/contract-management/graphic-design'
      ])

      contractManagement.children = contractManagement.children.filter(item => !agencyOnlyOptions.has(item.href))
    }
  }

  // Business navigation order: Dashboard, CRM, Contracts, Projects, Tasks, HRM, Finance, Options, Setup.
  return [
    menuItems[0],
    menuItems[4],
    menuItems[3],
    menuItems[2],
    menuItems[5],
    menuItems[1],
    menuItems[6],
    menuItems[7],
    menuItems[8]
  ]
}

export default horizontalMenuData
