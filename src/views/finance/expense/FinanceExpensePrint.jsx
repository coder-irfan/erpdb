import PrintLayout from '@/components/print/PrintLayout'
import { toDateInputValue } from '@/utils/contractDuration'
import { formatCurrency } from '@/utils/formatCurrency'

const FinanceExpensePrint = ({ expense, setup, locale, dictionary }) => {
  const print = dictionary.print
  const year = new Date(expense.expense_date || expense.created_at).getUTCFullYear()
  const voucherNumber = expense.voucher_number || `EXP-${year}-${expense.id.slice(-8).toUpperCase()}`
  const scope = expense.project?.title || dictionary.common.generalOverhead
  const approver = expense.approved_by?.full_name || setup?.signatory_name
  const approverTitle = expense.approved_by?.position || print.financeDirector

  return (
    <PrintLayout
      title={print.title}
      documentNumber={voucherNumber}
      date={toDateInputValue(expense.paid_at || expense.expense_date)}
      setup={setup}
      metadata={[
        { label: print.approvalStatus, value: expense.approval_status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase()) },
        { label: print.projectScope, value: scope }
      ]}
      recipientLabel={print.vendorSignature}
      recipientName={expense.vendor_payee}
      authorizedName={approver}
      authorizedTitle={approverTitle}
      labels={{ authorizedRepresentative: print.financeApproval, recipientSignature: print.vendorSignature }}
    >
      <div className='flex flex-col gap-5 pb-2 text-xs'>
        <section className='rounded border-s-4 border-primary bg-gray-50 p-4'>
          <p className='text-[10px] font-semibold uppercase text-gray-500'>{dictionary.fields.vendorPayee}</p>
          <p className='mt-1 text-lg font-bold text-gray-900'>{expense.vendor_payee}</p>
        </section>

        <section>
          <h2 className='enterprise-section-title'>{print.disbursementDetails}</h2>
          <div className='grid grid-cols-2 gap-4'>
            {[
              [print.projectScope, scope],
              [dictionary.fields.paymentMethod, expense.payment_method?.label || print.pendingPayment],
              [dictionary.fields.expenseType, expense.expense_type?.label || dictionary.common.notAvailable],
              [dictionary.fields.processedBy, expense.processed_by?.full_name || expense.spent_by?.full_name || dictionary.common.notAvailable]
            ].map(([label, value]) => (
              <div key={label} className='rounded border border-gray-200 bg-gray-50/50 p-3'>
                <p className='text-[10px] font-semibold uppercase text-gray-500'>{label}</p>
                <p className='mt-1 font-semibold text-gray-800'>{value}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className='enterprise-section-title'>{print.lineItems}</h2>
          <table className='w-full border-collapse'>
            <thead>
              <tr className='bg-gray-50'>
                <th className='border border-gray-200 p-2 text-start'>{print.itemDescription}</th>
                <th className='border border-gray-200 p-2 text-end'>{dictionary.fields.quantity}</th>
                <th className='border border-gray-200 p-2 text-end'>{dictionary.fields.unitPrice}</th>
                <th className='border border-gray-200 p-2 text-end'>{dictionary.fields.subtotal}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className='border border-gray-200 p-2'>{expense.details}</td>
                <td className='border border-gray-200 p-2 text-end'>{expense.quantity}</td>
                <td className='border border-gray-200 p-2 text-end'>{formatCurrency(expense.unit_price, locale, expense.currency)}</td>
                <td className='border border-gray-200 p-2 text-end font-semibold'>{formatCurrency(expense.sub_total, locale, expense.currency)}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className='ms-auto w-full max-w-[92mm] rounded border border-gray-200 text-xs'>
          <div className='flex justify-between border-b border-gray-200 p-2'><span>{dictionary.fields.subtotal}</span><strong>{formatCurrency(expense.sub_total, locale, expense.currency)}</strong></div>
          <div className='flex justify-between border-b border-gray-200 p-2'><span>{print.baseEquivalent}</span><strong>{formatCurrency(expense.amount_base, locale, setup?.currency_code || 'AFN')} ({print.rate}: {expense.exchange_rate})</strong></div>
          <div className='flex justify-between p-2 text-sm'><strong>{print.totalDisbursed}</strong><strong>{formatCurrency(expense.sub_total, locale, expense.currency)}</strong></div>
        </section>

        <section className='grid grid-cols-3 gap-3 text-center text-[11px]'>
          <div className='border border-gray-200 p-3'>{print.preparedBy}<br /><strong>{expense.spent_by?.full_name || '—'}</strong></div>
          <div className='border border-gray-200 p-3'>{print.processedBy}<br /><strong>{expense.processed_by?.full_name || '—'}</strong></div>
          <div className='border border-gray-200 p-3'>{dictionary.fields.approvedBy}<br /><strong>{approver || '—'}</strong></div>
        </section>
      </div>
    </PrintLayout>
  )
}

export default FinanceExpensePrint
