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
      read: hasAnyPermission(session, ['finance_income:read']),
      canCreate: hasAnyPermission(session, ['finance_income:create']),
      canUpdate: hasAnyPermission(session, ['finance_income:update']),
      canMarkPaid: hasAnyPermission(session, ['finance_income:mark_paid']),
      canReverse: hasAnyPermission(session, ['finance_income:reverse']),
      canDelete: hasAnyPermission(session, ['finance_income:delete']),
      canPrint: hasAnyPermission(session, ['finance_income:print'])
    },
    expenses: {
      read: hasAnyPermission(session, ['finance_expense:read']),
      canCreate: hasAnyPermission(session, ['finance_expense:create']),
      canUpdate: hasAnyPermission(session, ['finance_expense:update']),
      canDelete: hasAnyPermission(session, ['finance_expense:delete']),
      canApprove: hasAnyPermission(session, ['finance_expense:approve']),
      canReject: hasAnyPermission(session, ['finance_expense:reject']),
      canPay: hasAnyPermission(session, ['finance_expense:pay']),
      canReverse: hasAnyPermission(session, ['finance_expense:reverse']),
      canPrint: hasAnyPermission(session, ['finance_expense:print']),
      canDownloadAttachment: hasAnyPermission(session, ['finance_expense:download_attachment'])
    },
    salary: {
      read: hasAnyPermission(session, ['finance_salary:read']),
      canForecast: hasAnyPermission(session, ['finance_salary:read']),
      canGenerate: hasAnyPermission(session, ['finance_salary:generate']),
      canUpdate: hasAnyPermission(session, ['finance_salary:update']),
      canFinalize: hasAnyPermission(session, ['finance_salary:finalize']),
      canPay: hasAnyPermission(session, ['finance_salary:pay']),
      canReverse: hasAnyPermission(session, ['finance_salary:reverse']),
      canDelete: hasAnyPermission(session, ['finance_salary:delete']),
      canPrint: hasAnyPermission(session, ['finance_salary:print'])
    },
    loans: {
      read: hasAnyPermission(session, ['finance_loan:read']),
      canCreate: hasAnyPermission(session, ['finance_loan:create']),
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
      canAllocateExpense: hasAllPermissions(session, ['finance_expense:create', 'finance_expense:pay']),
      canDelete: hasAnyPermission(session, ['finance_inventory:delete'])
    },
    reports: {
      read: hasAnyPermission(session, ['finance_reports:read']),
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
