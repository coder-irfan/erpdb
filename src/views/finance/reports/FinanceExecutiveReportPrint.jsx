import PrintLayout from '@/components/print/PrintLayout'
import { formatCurrency } from '@/utils/formatCurrency'

const getReportConfig = dictionary => ({
  income: {
    title: dictionary.tabs.income.tableTitle,
    metrics: [[dictionary.kpis.grossIncome, 'gross_income', true], [dictionary.kpis.totalTransactions, 'transaction_count'], [dictionary.kpis.averageTransaction, 'average_transaction', true]],
    columns: [[dictionary.table.date, 'date'], [dictionary.table.reference, 'reference'], [dictionary.table.sourceCategory, 'source'], [dictionary.table.amountLocal, 'amount_display'], [dictionary.table.status, 'status']]
  },
  expenses: {
    title: dictionary.tabs.expenses.tableTitle,
    metrics: [[dictionary.kpis.operationalExpense, 'operational_expense', true], [dictionary.kpis.topExpenseCategory, 'top_expense_category'], [dictionary.kpis.recordedExpenses, 'approved_count']],
    columns: [[dictionary.table.date, 'date'], [dictionary.table.expenseTitle, 'title'], [dictionary.table.category, 'category'], [dictionary.table.vendorPayee, 'payee'], [dictionary.table.amount, 'amount_display']]
  },
  loans: {
    title: dictionary.tabs.loans.tableTitle,
    metrics: [[dictionary.kpis.activeLoanBalance, 'active_loan_balance', true], [dictionary.kpis.totalRepaid, 'total_repaid', true], [dictionary.kpis.monthlyRecovery, 'monthly_recovery', true]],
    columns: [[dictionary.table.loanNumber, 'loan_number'], [dictionary.table.borrower, 'borrower'], [dictionary.table.loanType, 'type'], [dictionary.table.totalLoan, 'total'], [dictionary.table.repaid, 'repaid'], [dictionary.table.remainingBalance, 'remaining']]
  },
  inventory: {
    title: dictionary.tabs.inventory.tableTitle,
    metrics: [[dictionary.kpis.stockValuation, 'stock_valuation', true], [dictionary.kpis.skuCount, 'sku_count'], [dictionary.kpis.lowStockCount, 'low_stock_count']],
    columns: [[dictionary.table.sku, 'sku'], [dictionary.table.itemName, 'name'], [dictionary.table.category, 'category'], [dictionary.table.inStockQty, 'quantity'], [dictionary.table.unitCost, 'unit_cost'], [dictionary.table.totalAssetValue, 'total_value']]
  },
  salary: {
    title: dictionary.tabs.salary.tableTitle,
    metrics: [[dictionary.kpis.payrollDisbursed, 'payroll_disbursed', true], [dictionary.kpis.totalDeductions, 'total_deductions', true], [dictionary.kpis.activeStaffPaid, 'active_staff_paid']],
    columns: [[dictionary.table.staffName, 'staff_name'], [dictionary.table.designation, 'designation'], [dictionary.table.month, 'month'], [dictionary.table.baseSalary, 'base_salary'], [dictionary.table.deductions, 'deductions'], [dictionary.table.netPaid, 'net_paid']]
  }
})

const FinanceExecutiveReportPrint = ({ tab, data, setup, locale, startDate, endDate, dictionary, reportTitle }) => {
  const config = getReportConfig(dictionary)[tab]
  const currency = data.display_currency || setup?.currency_code || 'AFN'
  const value = (raw, monetary = false) => monetary && typeof raw === 'number' ? formatCurrency(raw, locale, currency) : raw ?? '—'

  return (
    <PrintLayout title={reportTitle || config.title} documentNumber={`${startDate} — ${endDate}`} date={endDate} setup={setup} metadata={[{ label: dictionary.print.reportPeriod, value: `${startDate} — ${endDate}` }, { label: dictionary.filters.currency, value: currency }]} recipientLabel={dictionary.print.preparedBy} authorizedName={setup?.signatory_name} authorizedTitle={dictionary.print.financeOfficer} labels={{ authorizedRepresentative: dictionary.print.approvedBy, recipientSignature: dictionary.print.preparedBy }}>
      <div className='flex flex-col gap-5 pb-2 text-xs'>
        <section className='grid grid-cols-3 gap-3'>
          {config.metrics.map(([label, key, monetary]) => <div key={key} className='rounded border border-gray-300 bg-gray-50 p-3'><p className='text-[10px] font-semibold uppercase text-gray-500'>{label}</p><p className='mt-1 text-sm font-bold text-gray-800'>{value(data.summary?.[key], monetary)}</p></div>)}
        </section>
        <section>
          <h2 className='enterprise-section-title'>{dictionary.print.executiveRegister}</h2>
          <table className='w-full border-collapse'><thead><tr className='bg-gray-50'>{config.columns.map(([label]) => <th key={label} className='border border-gray-300 p-2 text-start'>{label}</th>)}</tr></thead><tbody>{data.rows?.length ? data.rows.map(row => <tr key={row.id}>{config.columns.map(([, key]) => <td key={key} className='border border-gray-300 p-2'>{value(row[key])}</td>)}</tr>) : <tr><td colSpan={config.columns.length} className='border border-gray-300 p-4 text-center text-gray-500'>{dictionary.print.noRecords}</td></tr>}</tbody></table>
        </section>
      </div>
    </PrintLayout>
  )
}

export default FinanceExecutiveReportPrint
