'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatCurrency, normalizeCurrency } from '@/utils/formatCurrency'
import { getPdfBranding } from '@/utils/pdfBranding'
import { getLetterheadPagePadding } from '@/utils/letterheadLayout'
import { formatDisplayDate } from '@/utils/afghanDate'

const VAZIRMATN_REGULAR_URL =
  'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf'

const VAZIRMATN_BOLD_URL = 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf'

Font.register({
  family: 'Vazirmatn',
  fonts: [
    { src: VAZIRMATN_REGULAR_URL, fontWeight: 400 },
    { src: VAZIRMATN_BOLD_URL, fontWeight: 700 }
  ]
})

const RTL_LOCALES = new Set(['fa', 'ps'])
const DATE_LOCALES = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }
const DEFAULT_LETTERHEAD_PATH = '/images/letterhead.png'
const EMPTY_VALUE = '—'

const styles = StyleSheet.create({
  page: {
    overflow: 'visible',
    paddingTop: 0,
    paddingRight: 36,
    paddingBottom: 0,
    paddingLeft: 36,
    color: '#172033',
    fontSize: 9.5,
    lineHeight: 1.35
  },
  letterhead: { position: 'absolute', top: 0, left: 0, width: 595.28, height: 841.89, objectFit: 'fill' },
  body: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  title: { width: '62%', color: '#0f172a', fontSize: 14, fontWeight: 700, letterSpacing: 0.4 },
  headerDate: { width: '35%', color: '#000000', textAlign: 'right' },
  headerDateLocal: { fontSize: 8.5, marginBottom: 2 },
  headerDateEnglish: { fontSize: 8.5 },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: 0.5,
    borderLeftWidth: 0.5,
    borderColor: '#797e85',
    marginBottom: 12
  },
  meta: {
    width: '33.333%',
    minHeight: 34,
    padding: 5,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#797e85',
    backgroundColor: '#f8fafc'
  },
  metaLabel: { color: '#475569', fontSize: 8.5, fontWeight: 700, textTransform: 'uppercase', marginBottom: 1 },
  metaValue: { fontSize: 9, fontWeight: 700 },
  sectionTitle: {
    marginBottom: 5,
    color: '#334155',
    fontSize: 9,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 0.45
  },
  partyRow: { flexDirection: 'row', marginBottom: 13 },
  party: { width: '50%', minHeight: 93, borderWidth: 0.5, borderColor: '#797e85', padding: 7 },
  partyFirst: { borderRightWidth: 0 },
  partyName: { color: '#0f172a', fontSize: 10, fontWeight: 700, marginBottom: 4 },
  partyText: { color: '#475569', fontSize: 8.4, lineHeight: 1.45 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: '#94a3b8', marginBottom: 12 },
  tableRow: { flexDirection: 'row' },
  headerCell: {
    padding: 5,
    backgroundColor: '#e2e8f0',
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#94a3b8',
    color: '#334155',
    fontSize: 7.3,
    fontWeight: 700,
    textTransform: 'uppercase'
  },
  cell: {
    padding: 5,
    minHeight: 26,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#797e85',
    fontSize: 8.2
  },
  evenCell: { backgroundColor: '#f8fafc' },
  amount: { textAlign: 'right', fontWeight: 700 },
  summaryArea: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12 },
  summary: { width: 220, borderWidth: 0.5, borderColor: '#797e85', borderRadius: 3, overflow: 'hidden' },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderBottomWidth: 0.5,
    borderColor: '#e2e8f0'
  },
  totalRow: { backgroundColor: '#0f172a', color: '#ffffff', borderBottomWidth: 0 },
  terms: { borderWidth: 0.5, borderColor: '#cbd5e1', padding: 7, marginBottom: 12 },
  termsText: { color: '#475569', fontSize: 9.4, lineHeight: 1.5 },
  signatures: { flexDirection: 'row', paddingTop: 10, paddingBottom: 20, marginTop: 'auto' },
  signature: { width: '50%', minHeight: 45 },
  signatureFirst: { paddingRight: 18 },
  signatureSecond: { paddingLeft: 18 },
  signatureLine: { borderTopWidth: 0.5, borderColor: '#64748b', paddingTop: 4, color: '#475569', fontSize: 8.2 },
  footer: {
    position: 'absolute',
    bottom: 31,
    left: 0,
    right: 0,
    borderTopWidth: 0.5,
    borderColor: '#cbd5e1',
    paddingTop: 5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    color: '#64748b',
    fontSize: 7.8
  }
})

const display = value => (value === null || value === undefined || value === '' ? EMPTY_VALUE : String(value))

const date = (value, locale) => {
  if (!value) return EMPTY_VALUE
  const parsed = new Date(value)

  return Number.isNaN(parsed.getTime())
    ? EMPTY_VALUE
    : new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, { dateStyle: 'medium' }).format(parsed)
}

const resolveAssetUrl = value => {
  const url = typeof value === 'string' && value.trim() ? value.trim() : DEFAULT_LETTERHEAD_PATH

  if (!url.startsWith('/')) return url
  const base = typeof window !== 'undefined' ? window.location.origin : process.env.NEXT_PUBLIC_APP_URL || ''

  return base ? `${base.replace(/\/$/, '')}${url}` : url
}

export const InvoicePdfHeader = ({ title, issuedDate, rowStyle, branding }) => (
  <View style={[styles.header, rowStyle]} wrap={false}>
    <Text style={[styles.title, { color: branding.primary }]}>{title}</Text>
    <View style={styles.headerDate}>
      <Text style={[styles.headerDateLocal, { fontFamily: 'Vazirmatn', direction: 'rtl' }]}>
        {formatDisplayDate(issuedDate, 'fa', { dateStyle: 'long' })}
      </Text>
      <Text style={styles.headerDateEnglish}>{formatDisplayDate(issuedDate, 'en', { dateStyle: 'long' })}</Text>
    </View>
  </View>
)

const InvoicePdf = ({ invoice, setup = {}, locale = 'en', dictionary = {}, paymentDetails = null }) => {
  const labels = dictionary.print || {}
  const fields = dictionary.fields || {}
  const direct = dictionary.direct || {}
  const isRtl = RTL_LOCALES.has(locale)
  const direction = isRtl ? 'row-reverse' : 'row'
  const textAlign = isRtl ? 'right' : 'left'
  const invoiceType = invoice.invoice_type === 'DIRECT' ? 'DIRECT' : 'CONTRACT'

  const documentCurrency = normalizeCurrency(invoice.currency)
  const baseCurrency = normalizeCurrency(setup.currency_code)
  const remaining = invoice.status?.value === 'PAID' ? 0 : invoice.remaining_balance
  const items = invoiceType === 'DIRECT' ? invoice.items || [] : [invoice]
  const branding = getPdfBranding(setup)
  const payment = paymentDetails || invoice.payment_income || invoice.payment_incomes?.[0] || null
  const paymentMethod = payment?.payment_method?.label || payment?.payment_method?.value || EMPTY_VALUE

  const bankDetails = [
    setup.bank_name && `${labels.bankName}: ${setup.bank_name}`,
    setup.bank_account_name && `${labels.accountName}: ${setup.bank_account_name}`,
    (setup.bank_iban || setup.bank_account_number) &&
      `${labels.ibanAccountNumber}: ${setup.bank_iban || setup.bank_account_number}`
  ].filter(Boolean)

  const headers =
    invoiceType === 'DIRECT'
      ? ['#', labels.description, direct.quantity, direct.unitPrice, direct.rowTotal]
      : ['#', labels.description, fields.dueDate, fields.exchangeRate || 'USD/AFN Exchange Rate', fields.amount]

  const widths = invoiceType === 'DIRECT' ? ['8%', '44%', '12%', '18%', '18%'] : ['8%', '43%', '18%', '12%', '19%']
  const bodyDirection = { direction: isRtl ? 'rtl' : 'ltr', fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica', textAlign }
  const rowStyle = { flexDirection: direction }

  return (
    <Document
      title={`${labels.invoice || 'Invoice'} ${invoice.invoice_number || ''}`}
      author={setup.company_name || 'Company'}
      language={locale}
    >
      <Page size='A4' orientation='portrait' style={[styles.page, bodyDirection, getLetterheadPagePadding(setup)]}>
        <Image
          fixed
          src={resolveAssetUrl(setup.letterhead_url || setup.company_letterhead_url)}
          style={styles.letterhead}
        />
        <View style={styles.body}>
          <InvoicePdfHeader
            title={labels.invoice || 'INVOICE'}
            issuedDate={invoice.issued_date}
            rowStyle={rowStyle}
            branding={branding}
          />
          <View style={[styles.metaGrid, rowStyle, { borderColor: branding.primary }]} wrap={false}>
            {[
              [labels.billTo || 'Client', invoice.client?.company_name],
              [labels.contactPerson || 'Contact', invoice.client?.primary_contact_name],
              [
                labels.emailPhone || 'Email / Phone',
                [invoice.client?.email, invoice.client?.phone].filter(Boolean).join(' Â· ')
              ],
              [labels.address || 'Address', invoice.client?.address],
              [labels.taxId || 'Tax ID', invoice.client?.tax_id],
              [fields.dueDate, date(invoice.due_date, locale)],
              [fields.exchangeRate || 'USD/AFN Exchange Rate', `${display(invoice.exchange_rate)} AFN / USD`],
              [fields.amount, formatCurrency(invoice.amount, locale, documentCurrency)],
              [labels.amountDue || fields.remainingBalance, formatCurrency(remaining, locale, documentCurrency)]
            ].map(([label, value]) => (
              <View
                key={label}
                style={[styles.meta, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]}
              >
                <Text style={styles.metaLabel}>{display(label)}</Text>
                <Text style={styles.metaValue}>{display(value)}</Text>
              </View>
            ))}
          </View>
          {false && (
            <>
              <Text style={[styles.sectionTitle, { color: branding.primary }]}>
                {labels.billingInformation || labels.billTo || 'Billing Information'}
              </Text>
              <View style={[styles.partyRow, rowStyle]} wrap={false}>
                <View style={[styles.party, styles.partyFirst]}>
                  <Text style={[styles.sectionTitle, { color: branding.primary }]}>
                    {labels.billedFrom || labels.from || 'Billed From'}
                  </Text>
                  <Text style={styles.partyName}>{display(setup.company_name || setup.app_name)}</Text>
                  <Text style={styles.partyText}>{display(setup.company_address)}</Text>
                  <Text style={styles.partyText}>
                    {[setup.company_email, setup.company_phone].filter(Boolean).join(' · ') || EMPTY_VALUE}
                  </Text>
                  <Text
                    style={styles.partyText}
                  >{`${labels.taxId || 'Tax ID'}: ${display(setup.company_tax_id)}`}</Text>
                </View>
                <View style={styles.party}>
                  <Text style={[styles.sectionTitle, { color: branding.primary }]}>{labels.billTo || 'Billed To'}</Text>
                  <Text style={styles.partyName}>{display(invoice.client?.company_name)}</Text>
                  <Text style={styles.partyText}>{display(invoice.client?.primary_contact_name)}</Text>
                  <Text style={styles.partyText}>
                    {[invoice.client?.email, invoice.client?.phone].filter(Boolean).join(' · ') || EMPTY_VALUE}
                  </Text>
                  <Text style={styles.partyText}>{display(invoice.client?.address)}</Text>
                  <Text
                    style={styles.partyText}
                  >{`${labels.taxId || 'Tax ID'}: ${display(invoice.client?.tax_id)}`}</Text>
                </View>
              </View>
            </>
          )}
          <Text style={[styles.sectionTitle, { color: branding.primary }]}>
            {labels.lineItems || labels.paymentBreakdown || 'Line Items'}
          </Text>
          <View style={[styles.table, { borderColor: branding.primary }]}>
            <View style={[styles.tableRow, rowStyle]}>
              {headers.map((header, index) => (
                <Text
                  key={index}
                  style={[
                    styles.headerCell,
                    {
                      width: widths[index],
                      backgroundColor: branding.primaryTint,
                      borderColor: branding.primary,
                      color: branding.primary
                    },
                    index > 1 ? styles.amount : null
                  ]}
                >
                  {display(header)}
                </Text>
              ))}
            </View>
            {items.map((item, index) => {
              const values =
                invoiceType === 'DIRECT'
                  ? [
                      index + 1,
                      item.description,
                      item.quantity,
                      formatCurrency(item.unit_price, locale, documentCurrency),
                      formatCurrency(item.total_amount, locale, documentCurrency)
                    ]
                  : [
                      1,
                      `${invoice.contract?.title || EMPTY_VALUE} (${labels.invoiceInstallment || 'Installment'})`,
                      date(invoice.due_date, locale),
                      `${display(invoice.exchange_rate)} AFN / USD`,
                      formatCurrency(invoice.amount, locale, documentCurrency)
                    ]

              return (
                <View key={item.id || index} style={[styles.tableRow, rowStyle]} wrap={false}>
                  {values.map((value, cellIndex) => (
                    <Text
                      key={cellIndex}
                      style={[
                        styles.cell,
                        index % 2 ? styles.evenCell : null,
                        { width: widths[cellIndex] },
                        cellIndex === 0 ? { textAlign: 'center' } : cellIndex > 1 ? styles.amount : null
                      ]}
                    >
                      {display(value)}
                    </Text>
                  ))}
                </View>
              )
            })}
          </View>
          <View style={[styles.summaryArea, rowStyle]} wrap={false}>
            <View style={[styles.summary, { borderColor: branding.primary }]}>
              {[
                [
                  direct.subtotal || fields.totalInvoiceAmount,
                  formatCurrency(invoice.amount, locale, documentCurrency)
                ],
                ...(documentCurrency !== baseCurrency
                  ? [[labels.baseEquivalent, formatCurrency(invoice.amount_base, locale, baseCurrency)]]
                  : []),
                [labels.amountDue || fields.remainingBalance, formatCurrency(remaining, locale, documentCurrency)],
                [
                  direct.grandTotal || labels.total || 'Grand Total',
                  formatCurrency(invoice.amount, locale, documentCurrency)
                ]
              ].map(([label, value], index, summary) => (
                <View
                  key={label}
                  style={[
                    styles.summaryRow,
                    rowStyle,
                    index === summary.length - 1 ? [styles.totalRow, { backgroundColor: branding.primary }] : null
                  ]}
                >
                  <Text>{display(label)}</Text>
                  <Text style={styles.amount}>{value}</Text>
                </View>
              ))}
            </View>
          </View>
          {false && (
            <View
              style={[styles.terms, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]}
              wrap={false}
            >
              <Text style={[styles.sectionTitle, { color: branding.primary }]}>
                {labels.paymentInstructions || labels.paymentTerms || 'Payment Instructions'}
              </Text>
              <Text style={styles.termsText}>
                {bankDetails.length
                  ? bankDetails.join(' · ')
                  : `${labels.paymentReference || 'Please use the invoice number as your payment reference.'} ${display(invoice.invoice_number)}`}
              </Text>
            </View>
          )}
          {payment && (
            <View
              style={[styles.terms, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]}
              wrap={false}
            >
              <Text style={[styles.sectionTitle, { color: branding.primary }]}>
                {labels.transactionDetails || 'Transaction Details'}
              </Text>
              <Text
                style={styles.termsText}
              >{`${labels.paymentMethod || 'Payment Method'}: ${display(paymentMethod)} Â· ${labels.paymentDate || 'Payment Date'}: ${date(payment.payment_date || payment.created_at, locale)}`}</Text>
            </View>
          )}
          <View style={[styles.signatures, rowStyle, { borderColor: branding.primary }]} wrap={false}>
            <View style={[styles.signature, styles.signatureFirst]}>
              <Text style={styles.signatureLine}>
                {labels.authorizedSignature || labels.financeApproval || 'Authorized Signature'}
              </Text>
            </View>
            <View style={[styles.signature, styles.signatureSecond]}>
              <Text style={styles.signatureLine}>
                {labels.clientAcceptance || labels.clientAcknowledgment || 'Client Acceptance'}
              </Text>
            </View>
          </View>
        </View>
        <View style={[styles.footer, rowStyle, { borderColor: branding.primary }]} fixed>
          <Text>{labels.footer || 'Please reference the invoice number when making payment.'}</Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `${labels.page || 'Page'} ${pageNumber} ${labels.of || 'of'} ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  )
}

export const InvoicePdfDownloadLink = ({ children, fileName = 'invoice.pdf', ...props }) => (
  <PDFDownloadLink document={<InvoicePdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)

export const InvoicePdfPreview = ({ viewerStyle, onLoad, ...props }) => (
  <PDFViewer
    title={props.dictionary?.print?.invoice || 'Invoice'}
    showToolbar
    onLoad={onLoad}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <InvoicePdf {...props} />
  </PDFViewer>
)

export default InvoicePdf
