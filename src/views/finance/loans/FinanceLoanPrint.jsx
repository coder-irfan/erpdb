import PrintLayout from '@/components/print/PrintLayout'
import { toDateInputValue } from '@/utils/contractDuration'
import { convertAfnToUsd, formatCurrency, normalizeToAfn, toFiniteNumber } from '@/utils/formatCurrency'
import { formatLedgerText, formatPaymentMethod } from '@/utils/ledgerDisplay'

import { StaffLoanPdfPreview } from './StaffLoanPdf'

const Money = ({ amount, loan, locale }) => {
  const afn = normalizeToAfn(amount, loan.currency, loan.exchange_rate)
  const usd = loan.currency === 'USD' ? toFiniteNumber(amount) : convertAfnToUsd(afn, loan.exchange_rate)

  return (
    <>
      <span className='font-semibold'>{formatCurrency(afn, locale, 'AFN')}</span>
      <br />
      <span className='text-[10px] text-gray-500'>{formatCurrency(usd, locale, 'USD')}</span>
    </>
  )
}

const FinanceLoanPrint = ({ loan, setup, locale, dictionary }) => {
  if (loan.loan_type === 'STAFF') {
    return (
      <StaffLoanPdfPreview
        loan={loan}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        viewerStyle={{ minHeight: '100vh' }}
      />
    )
  }

  const print = dictionary.print

  const isStaff = loan.loan_type === 'STAFF'

  const counterparty = loan.staff?.full_name || loan.entity_name || dictionary.common.notAvailable

  const repayments = [...(loan.repayments || [])].sort(
    (a, b) => new Date(a.repayment_date) - new Date(b.repayment_date)
  )

  let runningBalance = isStaff
    ? toFiniteNumber(loan.total_amount)
    : toFiniteNumber(loan.contractual_outstanding) + toFiniteNumber(loan.repaid_amount)

  const ledger = repayments.map(repayment => {
    runningBalance = Math.max(0, runningBalance - toFiniteNumber(repayment.amount))

    return { ...repayment, runningBalance }
  })

  return (
    <PrintLayout
      title={isStaff ? print.staffTitle : print.corporateTitle}
      documentNumber={loan.loan_number}
      date={toDateInputValue(loan.issue_date)}
      setup={setup}
      metadata={[
        { label: dictionary.fields.status, value: loan.status?.label },
        { label: isStaff ? print.employee : print.lender, value: counterparty }
      ]}
      recipientLabel={isStaff ? print.employeeBorrowerSignature : print.lenderRepresentative}
      recipientName={counterparty}
      authorizedName={loan.approved_by?.full_name || setup?.signatory_name}
      authorizedTitle={print.financeApproval}
      labels={{
        authorizedRepresentative: print.financeApproval,
        recipientSignature: isStaff ? print.employeeSignature : print.lenderSignature
      }}
    >
      <div className='flex flex-col gap-5 pb-2 text-xs'>
        <section>
          <h2 className='enterprise-section-title'>{isStaff ? print.employeeTerms : print.lenderTerms}</h2>
          <div className='grid grid-cols-2 gap-3'>
            {[
              [isStaff ? dictionary.fields.staff : dictionary.fields.lenderName, counterparty],
              [
                isStaff ? print.position : dictionary.fields.lenderType,
                isStaff ? loan.staff?.position : loan.lender_type?.replaceAll('_', ' ')
              ],
              [print.currencyRate, `${loan.currency} / ${loan.exchange_rate} ${print.afnPerUsd}`],
              [
                isStaff ? dictionary.fields.repaymentStartDate : dictionary.fields.issueDate,
                toDateInputValue(isStaff ? loan.repayment_start_date : loan.issue_date)
              ],
              ...(isStaff ? [[print.payslipDeduction, loan.auto_deduct ? print.authorized : print.notAuthorized]] : []),
              ...(isStaff
                ? [[dictionary.fields.reason, loan.reason]]
                : [
                    [print.profitRate, `${loan.annual_interest_rate}%`],
                    [print.months, loan.tenure_months]
                  ])
            ].map(([label, value]) => (
              <div key={label} className='rounded border border-gray-200 bg-gray-50/50 p-3'>
                <p className='text-[10px] font-semibold uppercase text-gray-500'>{label}</p>
                <p className='mt-1 font-semibold text-gray-800'>{value || dictionary.common.notAvailable}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className='enterprise-section-title'>{print.financialSummary}</h2>
          <table className='w-full border-collapse'>
            <thead>
              <tr className='bg-gray-50'>
                {[
                  dictionary.fields.total,
                  isStaff ? dictionary.fields.monthly : print.monthlyRepayment,
                  dictionary.fields.repaid,
                  dictionary.fields.remaining
                ].map(label => (
                  <th key={label} className='border border-gray-200 p-2 text-end'>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                {[loan.total_amount, loan.monthly_deduction, loan.repaid_amount, loan.remaining_balance].map(
                  (amount, index) => (
                    <td key={index} className='border border-gray-200 p-2 text-end'>
                      <Money amount={amount} loan={loan} locale={locale} />
                    </td>
                  )
                )}
              </tr>
            </tbody>
          </table>
        </section>

        <section>
          <h2 className='enterprise-section-title'>{print.repaymentHistory}</h2>
          <table className='w-full border-collapse'>
            <thead>
              <tr className='bg-gray-50'>
                {[print.paymentDate, print.method, print.amount, print.runningBalance].map((label, index) => (
                  <th key={label} className={`border border-gray-200 p-2 ${index > 1 ? 'text-end' : 'text-start'}`}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ledger.length ? (
                ledger.map(row => (
                  <tr key={row.id}>
                    <td className='border border-gray-200 p-2'>{toDateInputValue(row.repayment_date)}</td>
                    <td className='border border-gray-200 p-2'>
                      {formatPaymentMethod(row.payment_method || row.source)}
                    </td>
                    <td className='border border-gray-200 p-2 text-end'>
                      <Money amount={row.amount} loan={loan} locale={locale} />
                    </td>
                    <td className='border border-gray-200 p-2 text-end'>
                      <Money amount={row.runningBalance} loan={loan} locale={locale} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan='4' className='border border-gray-200 p-4 text-center text-gray-500'>
                    {print.noRepayments}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        {!isStaff && loan.repayment_schedule?.length > 0 && (
          <section>
            <h2 className='enterprise-section-title'>{print.amortizationSchedule}</h2>
            <table className='w-full border-collapse text-[10px]'>
              <thead>
                <tr className='bg-gray-50'>
                  {['#', print.dueDate, print.principal, print.profit, print.payment, print.principalBalance].map(
                    label => (
                      <th key={label} className='border border-gray-200 p-1.5 text-end'>
                        {label}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {loan.repayment_schedule.map(row => (
                  <tr key={row.id}>
                    <td className='border border-gray-200 p-1.5 text-end'>{row.installment_number}</td>
                    <td className='border border-gray-200 p-1.5 text-end'>{toDateInputValue(row.due_date)}</td>
                    {[row.principal_amount, row.interest_amount, row.payment_amount, row.remaining_principal].map(
                      (amount, index) => (
                        <td key={index} className='border border-gray-200 p-1.5 text-end'>
                          {formatCurrency(amount, locale, loan.currency)}
                        </td>
                      )
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {isStaff && (
          <section className='rounded border-s-4 border-primary bg-gray-50 p-3 leading-relaxed'>
            {print.acknowledgment}
          </section>
        )}
      </div>
    </PrintLayout>
  )
}

export default FinanceLoanPrint
