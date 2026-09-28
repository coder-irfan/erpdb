import PrintLayout from '@/components/print/PrintLayout'
import PhoneNumber from '@/components/common/PhoneNumber'
import { toDateInputValue } from '@/utils/contractDuration'
import { formatCurrency } from '@/utils/formatCurrency'

const EMPTY_VALUE = '—'

const Detail = ({ label, children }) => (
  <div>
    <dt className='text-[9px] font-semibold uppercase tracking-wide text-slate-500'>{label}</dt>
    <dd className='mt-1 text-xs font-semibold text-slate-800'>{children || EMPTY_VALUE}</dd>
  </div>
)

const InvoiceParty = ({ title, children }) => (
  <section className='invoice-print-party border border-slate-200 bg-slate-50/50 p-4'>
    <h2 className='enterprise-section-title'>{title}</h2>
    <dl className='grid gap-3'>{children}</dl>
  </section>
)

const ContractInvoicePrint = ({ invoice, setup = {}, locale, dictionary }) => {
  const print = dictionary.print || {}
  const fields = dictionary.fields || {}
  const direct = dictionary.direct || {}
  const isDirect = invoice.invoice_type === 'DIRECT'
  const client = invoice.client || {}
  const statusLabel = invoice.is_overdue ? dictionary.status?.OVERDUE : invoice.status?.label
  const baseCurrency = setup.currency_code || 'AFN'
  const remainingBalance = invoice.status?.value === 'PAID' ? 0 : invoice.remaining_balance
  const items = isDirect ? invoice.items || [] : [invoice]

  const bankDetails = [
    setup.bank_name && `${print.bankName}: ${setup.bank_name}`,
    setup.bank_account_name && `${print.accountName}: ${setup.bank_account_name}`,
    (setup.bank_iban || setup.bank_account_number) &&
      `${print.ibanAccountNumber}: ${setup.bank_iban || setup.bank_account_number}`
  ].filter(Boolean)

  const labels = {
    reference: fields.invoiceNumber,
    issuedDate: fields.issueDate,
    signatures: print.signatures,
    recipientSignature: print.clientAcceptance || print.clientAcknowledgment,
    authorizedRepresentative: print.authorizedSignature || print.financeApproval,
    employeeSignatureLine: print.clientAcceptance || print.clientAcknowledgment,
    employerSignatureLine: print.authorizedSignature || print.financeApproval,
    date: print.date,
    officialSeal: print.officialSeal,
    confidentiality: print.confidentiality,
    page: print.page,
    of: print.of,
    taxId: print.taxId
  }

  const metadata = [
    { label: fields.dueDate, value: toDateInputValue(invoice.due_date) },
    { label: fields.status, value: statusLabel },
    ...(isDirect ? [] : [{ label: print.associatedContract, value: invoice.contract?.contract_number }])
  ]

  return (
    <PrintLayout
      title={print.invoice || print.commercialInvoice || 'INVOICE'}
      documentNumber={invoice.invoice_number}
      date={toDateInputValue(invoice.issued_date)}
      setup={setup}
      labels={labels}
      metadata={metadata}
      recipientLabel={print.clientAcceptance || print.clientAcknowledgment}
      recipientName={client.primary_contact_name || client.company_name}
      authorizedTitle={print.authorizedSignature || print.financeApproval}
    >
      <div className='invoice-print-content flex flex-col gap-6 pb-2'>
        <section className='grid grid-cols-2 gap-4' dir={locale === 'fa' || locale === 'ps' ? 'rtl' : 'ltr'}>
          <InvoiceParty title={print.billedFrom || print.from}>
            <Detail label={print.companyName || print.from}>{setup.company_name || setup.app_name}</Detail>
            <Detail label={print.address || 'Address'}>{setup.company_address}</Detail>
            <Detail label={print.emailPhone}>
              {setup.company_email}
              {setup.company_email && setup.company_phone ? ' · ' : null}
              <PhoneNumber value={setup.company_phone} withActions={false} />
            </Detail>
            <Detail label={print.taxId}>{setup.company_tax_id}</Detail>
          </InvoiceParty>
          <InvoiceParty title={print.billTo}>
            <Detail label={dictionary.filters?.client || fields.client}>{client.company_name}</Detail>
            <Detail label={print.contactPerson}>{client.primary_contact_name}</Detail>
            <Detail label={print.emailPhone}>
              {client.email}
              {client.email && client.phone ? ' · ' : null}
              <PhoneNumber value={client.phone} withActions={false} />
            </Detail>
            <Detail label={print.address || 'Address'}>{client.address}</Detail>
            <Detail label={print.taxId}>{client.tax_id}</Detail>
          </InvoiceParty>
        </section>

        <section>
          <h2 className='enterprise-section-title'>{print.lineItems || print.paymentBreakdown}</h2>
          <table className='invoice-print-table w-full border-collapse text-xs'>
            <thead className='bg-slate-100 text-[10px] uppercase tracking-wide text-slate-600'>
              <tr>
                <th className='w-10 border border-slate-200 px-3 py-2'>#</th>
                <th className='border border-slate-200 px-3 py-2 text-start'>{print.description}</th>
                {isDirect ? (
                  <>
                    <th className='w-20 border border-slate-200 px-3 py-2 text-end'>{direct.quantity}</th>
                    <th className='w-28 border border-slate-200 px-3 py-2 text-end'>{direct.unitPrice}</th>
                    <th className='w-32 border border-slate-200 px-3 py-2 text-end'>{direct.rowTotal}</th>
                  </>
                ) : (
                  <>
                    <th className='w-28 border border-slate-200 px-3 py-2 text-start'>{fields.dueDate}</th>
                    <th className='w-20 border border-slate-200 px-3 py-2 text-end'>{fields.currency}</th>
                    <th className='w-32 border border-slate-200 px-3 py-2 text-end'>{fields.amount}</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={item.id || index} className={index % 2 ? 'bg-slate-50' : 'bg-white'}>
                  <td className='border border-slate-200 px-3 py-2 text-center'>{index + 1}</td>
                  <td className='border border-slate-200 px-3 py-2 font-semibold'>
                    {isDirect
                      ? item.description
                      : `${invoice.contract?.title || EMPTY_VALUE} (${print.invoiceInstallment})`}
                  </td>
                  {isDirect ? (
                    <>
                      <td className='border border-slate-200 px-3 py-2 text-end'>{item.quantity}</td>
                      <td className='border border-slate-200 px-3 py-2 text-end'>
                        {formatCurrency(item.unit_price, locale, invoice.currency)}
                      </td>
                      <td className='border border-slate-200 px-3 py-2 text-end font-semibold'>
                        {formatCurrency(item.total_amount, locale, invoice.currency)}
                      </td>
                    </>
                  ) : (
                    <>
                      <td className='border border-slate-200 px-3 py-2'>{toDateInputValue(invoice.due_date)}</td>
                      <td className='border border-slate-200 px-3 py-2 text-end'>{invoice.currency}</td>
                      <td className='border border-slate-200 px-3 py-2 text-end font-semibold'>
                        {formatCurrency(invoice.amount, locale, invoice.currency)}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className='flex justify-end'>
          <div className='invoice-print-summary w-full max-w-[350px] overflow-hidden rounded border border-slate-200 text-xs'>
            <div className='flex justify-between border-b border-slate-200 px-3 py-2'>
              <span>{direct.subtotal || fields.totalInvoiceAmount}</span>
              <strong>{formatCurrency(invoice.amount, locale, invoice.currency)}</strong>
            </div>
            {invoice.currency !== baseCurrency && (
              <div className='flex justify-between border-b border-slate-200 px-3 py-2 text-slate-600'>
                <span>{print.baseEquivalent}</span>
                <strong>{formatCurrency(invoice.amount_base, locale, baseCurrency)}</strong>
              </div>
            )}
            <div className='flex justify-between border-b border-slate-200 px-3 py-2'>
              <span>{direct.grandTotal || print.total}</span>
              <strong>{formatCurrency(invoice.amount, locale, invoice.currency)}</strong>
            </div>
            <div className='flex justify-between bg-slate-900 px-3 py-2.5 text-sm text-white'>
              <strong>{print.amountDue || fields.remainingBalance}</strong>
              <strong>{formatCurrency(remainingBalance, locale, invoice.currency)}</strong>
            </div>
          </div>
        </section>

        <section className='invoice-print-terms rounded border border-slate-200 bg-slate-50/50 p-4'>
          <h2 className='enterprise-section-title'>{print.paymentInstructions || print.paymentTerms}</h2>
          <p className='m-0 text-xs leading-5 text-slate-600'>
            {bankDetails.length
              ? bankDetails.join(' · ')
              : `${print.paymentReference || print.footer} ${invoice.invoice_number}`}
          </p>
        </section>
      </div>
    </PrintLayout>
  )
}

export default ContractInvoicePrint
