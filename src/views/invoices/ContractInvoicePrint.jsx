import PrintLayout from '@/components/print/PrintLayout'
import PhoneNumber from '@/components/common/PhoneNumber'
import { toDateInputValue } from '@/utils/contractDuration'
import { formatCurrency } from '@/utils/formatCurrency'

const Detail = ({ label, value }) => (
  <div>
    <dt className='text-[10px] font-semibold uppercase tracking-wide text-gray-500'>{label}</dt>
    <dd className='mt-1 text-xs font-bold text-gray-800'>{value || 'N/A'}</dd>
  </div>
)

const ContractInvoicePrint = ({ invoice, setup, locale, dictionary }) => {
  const print = dictionary.print
  const statusLabel = invoice.is_overdue ? dictionary.status.OVERDUE : invoice.status.label
  const baseCurrency = setup.currency_code || 'AFN'
  const remainingBalance = invoice.status.value === 'PAID' ? 0 : invoice.remaining_balance
  const payments = invoice.payment_incomes || []

  const labels = {
    reference: dictionary.fields.invoiceNumber,
    issuedDate: dictionary.fields.issueDate,
    signatures: print.signatures,
    recipientSignature: print.clientAcknowledgment,
    authorizedRepresentative: print.financeApproval,
    employeeSignatureLine: print.clientAcknowledgment,
    employerSignatureLine: print.financeApproval,
    date: print.date,
    officialSeal: print.officialSeal,
    confidentiality: print.confidentiality,
    page: print.page,
    of: print.of,
    taxId: print.taxId
  }

  return (
    <PrintLayout
      title={print.commercialInvoice}
      documentNumber={invoice.invoice_number}
      date={toDateInputValue(invoice.issued_date)}
      setup={setup}
      labels={labels}
      metadata={[
        { label: dictionary.fields.dueDate, value: toDateInputValue(invoice.due_date) },
        { label: dictionary.fields.status, value: statusLabel }
      ]}
      recipientLabel={print.clientAcknowledgment}
      recipientName={invoice.client.primary_contact_name}
      authorizedTitle={print.financeApproval}
    >
      <div className='flex flex-col gap-6 pb-2'>
        <section className='grid grid-cols-2 gap-4'>
          <section className='rounded border border-gray-200 bg-gray-50/50 p-3'>
            <h2 className='enterprise-section-title'>{print.billTo}</h2>
            <dl className='grid gap-3'>
              <Detail label={dictionary.filters.client} value={invoice.client.company_name} />
              <Detail label={print.contactPerson} value={invoice.client.primary_contact_name} />
              <Detail
                label={print.emailPhone}
                value={
                  <>
                    {invoice.client.email}
                    {invoice.client.email && invoice.client.phone ? ' · ' : null}
                    <PhoneNumber value={invoice.client.phone} withActions={false} />
                  </>
                }
              />
              <Detail label={print.taxId} value={invoice.client.tax_id} />
            </dl>
          </section>
          <section className='rounded border border-gray-200 bg-gray-50/50 p-3'>
            <h2 className='enterprise-section-title'>
              {invoice.invoice_type === 'DIRECT' ? dictionary.types.directBadge : dictionary.fields.contract}
            </h2>
            <dl className='grid gap-3'>
              <Detail
                label={print.associatedContract}
                value={
                  invoice.contract
                    ? `${invoice.contract.contract_number} — ${invoice.contract.title}`
                    : dictionary.types.directSales
                }
              />
              <Detail
                label={print.service}
                value={invoice.contract?.contract_type?.label || invoice.items[0]?.description}
              />
              <Detail label={dictionary.fields.status} value={statusLabel} />
            </dl>
          </section>
        </section>
        <section>
          <h2 className='enterprise-section-title'>{print.paymentBreakdown}</h2>
          <table className='w-full border-collapse text-xs'>
            <thead className='bg-gray-100 text-[10px] uppercase tracking-wide text-gray-600'>
              <tr>
                <th className='w-12 border border-gray-200 px-3 py-2'>#</th>
                <th className='border border-gray-200 px-3 py-2 text-start'>{print.description}</th>
                {invoice.invoice_type === 'DIRECT' ? (
                  <>
                    <th className='border border-gray-200 px-3 py-2 text-end'>{dictionary.direct.quantity}</th>
                    <th className='border border-gray-200 px-3 py-2 text-end'>{dictionary.direct.unitPrice}</th>
                  </>
                ) : (
                  <th className='border border-gray-200 px-3 py-2 text-start'>{dictionary.fields.dueDate}</th>
                )}
                <th className='border border-gray-200 px-3 py-2 text-end'>{dictionary.fields.amount}</th>
              </tr>
            </thead>
            <tbody>
              {invoice.invoice_type === 'DIRECT' ? (
                invoice.items.map((item, index) => (
                  <tr key={item.id}>
                    <td className='border border-gray-200 px-3 py-2 text-center'>{index + 1}</td>
                    <td className='border border-gray-200 px-3 py-2 font-semibold'>{item.description}</td>
                    <td className='border border-gray-200 px-3 py-2 text-end'>{item.quantity}</td>
                    <td className='border border-gray-200 px-3 py-2 text-end'>
                      {formatCurrency(item.unit_price, locale, invoice.currency)}
                    </td>
                    <td className='border border-gray-200 px-3 py-2 text-end font-semibold'>
                      {formatCurrency(item.total_amount, locale, invoice.currency)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className='border border-gray-200 px-3 py-2 text-center'>1</td>
                  <td className='border border-gray-200 px-3 py-2 font-semibold'>
                    {invoice.contract?.title} ({print.invoiceInstallment})
                  </td>
                  <td className='border border-gray-200 px-3 py-2'>{toDateInputValue(invoice.due_date)}</td>
                  <td className='border border-gray-200 px-3 py-2 text-end font-semibold'>
                    {formatCurrency(invoice.amount, locale, invoice.currency)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div className='ms-auto mt-4 max-w-[340px] text-xs'>
            <div className='flex justify-between border-b border-gray-200 py-2'>
              <span>{dictionary.fields.totalInvoiceAmount}</span>
              <strong>{formatCurrency(invoice.amount, locale, invoice.currency)}</strong>
            </div>
            <div className='flex justify-between border-b border-gray-200 py-2'>
              <span>{dictionary.fields.totalAmountPaid}</span>
              <strong className='text-green-700'>
                {formatCurrency(invoice.paid_amount, locale, invoice.currency)}
              </strong>
            </div>
            <div className='flex justify-between border-b-2 border-gray-700 py-2.5 text-sm'>
              <strong>{dictionary.fields.remainingBalance}</strong>
              <strong>{formatCurrency(remainingBalance, locale, invoice.currency)}</strong>
            </div>
            {invoice.currency !== baseCurrency && (
              <div className='flex justify-between py-2 text-gray-500'>
                <span>{print.baseEquivalent}</span>
                <strong>{formatCurrency(invoice.amount_base, locale, baseCurrency)}</strong>
              </div>
            )}
          </div>
        </section>
        {payments.length > 0 && (
          <section>
            <h2 className='enterprise-section-title'>{dictionary.payment.history}</h2>
            <table className='w-full border-collapse text-xs'>
              <thead className='bg-gray-100 text-[10px] uppercase tracking-wide text-gray-600'>
                <tr>
                  <th className='border border-gray-200 px-3 py-2 text-start'>{dictionary.payment.date}</th>
                  <th className='border border-gray-200 px-3 py-2 text-start'>{dictionary.payment.method}</th>
                  <th className='border border-gray-200 px-3 py-2 text-end'>{dictionary.payment.amount}</th>
                  <th className='border border-gray-200 px-3 py-2 text-start'>{dictionary.payment.notes}</th>
                </tr>
              </thead>
              <tbody>
                {payments.map(payment => (
                  <tr key={payment.id}>
                    <td className='border border-gray-200 px-3 py-2'>{toDateInputValue(payment.payment_date)}</td>
                    <td className='border border-gray-200 px-3 py-2'>{payment.payment_method?.label || '—'}</td>
                    <td className='border border-gray-200 px-3 py-2 text-end font-semibold'>
                      {formatCurrency(payment.paid_amount, locale, payment.currency)}
                    </td>
                    <td className='border border-gray-200 px-3 py-2'>{payment.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </PrintLayout>
  )
}

export default ContractInvoicePrint
