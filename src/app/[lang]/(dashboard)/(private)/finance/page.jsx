import { getServerSession } from 'next-auth'

import { getFinanceExpenseDictionary } from '@/data/dictionaries/financeExpense'
import { getFinanceIncomeDictionary } from '@/data/dictionaries/financeIncome'
import { getFinanceLoanDictionary } from '@/data/dictionaries/financeLoan'
import { getFinanceSalaryDictionary } from '@/data/dictionaries/financeSalary'
import { authOptions } from '@/libs/auth'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { serializeData } from '@/libs/serialize'
import { getDictionary } from '@/utils/getDictionary'
import { hasAllPermissions, hasAnyPermission } from '@/utils/rbac'
import FinanceWorkspace from '@/views/finance/FinanceWorkspace'

const FinancePage = async props => {
  const { lang } = await props.params

  const [dictionary, session, setup] = await Promise.all([
    getDictionary(lang),
    getServerSession(authOptions),
    getCompanySetupRecord()
  ])

  const permissions = {
    income: {
      read: hasAnyPermission(session, [
        'finance_income:read',
        'finance_income_amounts:read',
        'finance_income_receipts:read',
        'finance_income_payment_details:read'
      ]),
      canCreate: hasAnyPermission(session, ['finance_income:create']),
      canUpdate: hasAnyPermission(session, ['finance_income:update']),
      canMarkPaid: hasAnyPermission(session, ['finance_income:mark_paid']),
      canReverse: hasAnyPermission(session, ['finance_income:reverse']),
      canDelete: hasAnyPermission(session, ['finance_income:delete']),
      canPrint: hasAnyPermission(session, ['finance_income:print']),
      canViewAmounts: hasAnyPermission(session, ['finance:read', 'finance_income_amounts:read'])
    },
    expenses: {
      read: hasAnyPermission(session, [
        'finance_expense:read',
        'finance_expense:read_own',
        'finance_expense:read_team',
        'finance_expense_amounts:read',
        'finance_expense_receipts:read'
      ]),
      canCreate: hasAnyPermission(session, ['finance_expense:create']),
      canUpdate: hasAnyPermission(session, ['finance_expense:update']),
      canDelete: hasAnyPermission(session, ['finance_expense:delete']),
      canApprove: hasAnyPermission(session, ['finance_expense:approve']),
      canReject: hasAnyPermission(session, ['finance_expense:reject']),
      canPay: hasAnyPermission(session, ['finance_expense:pay']),
      canReverse: hasAnyPermission(session, ['finance_expense:reverse']),
      canPrint: hasAnyPermission(session, ['finance_expense:print']),
      canDownloadAttachment: hasAnyPermission(session, ['finance_expense:download_attachment']),
      canViewAmounts: hasAnyPermission(session, ['finance:read', 'finance_expense_amounts:read'])
    },
    salary: {
      read: hasAnyPermission(session, [
        'finance_salary:read',
        'finance_salary_amounts:read',
        'finance_salary_deductions:read',
        'finance_salary_bank_details:read',
        'payroll_run:read',
        'payroll_employee_amounts:read',
        'payroll_payslip:read_all'
      ]),
      canForecast: hasAnyPermission(session, [
        'finance_salary:read',
        'payroll_run:read',
        'payroll_employee_amounts:read'
      ]),
      canGenerate: hasAnyPermission(session, ['finance_salary:generate']),
      canCreate: hasAnyPermission(session, ['finance_salary:create']),
      canUpdate: hasAnyPermission(session, ['finance_salary:update']),
      canFinalize: hasAnyPermission(session, ['finance_salary:finalize']),
      canPay: hasAnyPermission(session, ['finance_salary:pay']),
      canReverse: hasAnyPermission(session, ['finance_salary:reverse']),
      canDelete: hasAnyPermission(session, ['finance_salary:delete']),
      canPrint: hasAnyPermission(session, ['finance_salary:print'])
    },
    loans: {
      read: hasAnyPermission(session, [
        'finance_loan:read',
        'finance_loan_staff:read',
        'finance_loan_corporate:read',
        'finance_loan_amounts:read',
        'finance_loan_repayment_schedule:read'
      ]),
      canCreate: hasAnyPermission(session, ['finance_loan:create']),
      canUpdate: hasAnyPermission(session, ['finance_loan:update']),
      canChangeStatus: hasAnyPermission(session, ['finance_loan:change_status']),
      canApproveAndDisburse: hasAnyPermission(session, ['finance_loan:approve_disburse']),
      canRepay: hasAnyPermission(session, ['finance_loan:repay']),
      canPrint: hasAnyPermission(session, ['finance_loan:print'])
    },
    inventory: {
      read: hasAnyPermission(session, ['finance_inventory:read']),
      canCreate: hasAnyPermission(session, ['finance_inventory:create']),
      canUpdate: hasAnyPermission(session, ['finance_inventory:update']),
      canCreateMovement: hasAnyPermission(session, ['finance_inventory_movements:create']),
      canViewMovements: hasAnyPermission(session, ['finance_inventory_movements:read']),
      canPrint: hasAnyPermission(session, ['finance_inventory_handovers:print']),
      canAllocateExpense: hasAllPermissions(session, ['finance_expense:create', 'finance_expense:pay']),
      canDelete: hasAnyPermission(session, ['finance_inventory:delete'])
    },
    reports: {
      read: hasAnyPermission(session, [
        'finance_reports:read',
        'finance_reports_cashflow:read',
        'finance_reports_income_statement:read',
        'finance_reports_expenses:read',
        'finance_reports_receivables:read',
        'finance_reports_payroll_cost:read',
        'finance_reports_loan_exposure:read',
        'finance_reports_inventory_valuation:read',
        'finance_reports_project_profitability:read'
      ]),
      allowedTabs: [
        hasAnyPermission(session, [
          'finance_reports:read',
          'finance_reports_cashflow:read',
          'finance_reports_income_statement:read',
          'finance_reports_receivables:read'
        ]) && 'income',
        hasAnyPermission(session, [
          'finance_reports:read',
          'finance_reports_cashflow:read',
          'finance_reports_expenses:read'
        ]) && 'expenses',
        hasAnyPermission(session, ['finance_reports:read', 'finance_reports_payroll_cost:read']) && 'salary',
        hasAnyPermission(session, ['finance_reports:read', 'finance_reports_inventory_valuation:read']) && 'inventory',
        hasAnyPermission(session, ['finance_reports:read', 'finance_reports_loan_exposure:read']) && 'loans'
      ].filter(Boolean),
      canExportCsv: hasAnyPermission(session, ['finance_reports:export_csv']),
      canPrint: hasAnyPermission(session, ['finance_reports:print'])
    }
  }

  return (
    <FinanceWorkspace
      locale={lang}
      labels={dictionary.navigation}
      dictionaries={{
        income: getFinanceIncomeDictionary(lang),
        invoices: dictionary.contractInvoices,
        expenses: getFinanceExpenseDictionary(lang),
        salary: getFinanceSalaryDictionary(lang),
        loans: getFinanceLoanDictionary(lang),
        inventory: dictionary.inventoryManagement,
        reports: dictionary.financeReports
      }}
      setup={serializeData(setup)}
      permissions={permissions}
      generatedAt={new Date().toISOString()}
    />
  )
}

export default FinancePage
