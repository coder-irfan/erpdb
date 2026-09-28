'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatCurrency } from '@/utils/formatCurrency'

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
const EMPTY_VALUE = '—'

const styles = StyleSheet.create({
  page: { padding: 28, color: '#172033', fontSize: 7.2, lineHeight: 1.3 },
  receipt: { minHeight: 347, borderWidth: 0.7, borderColor: '#94a3b8', borderRadius: 3, padding: 12 },
  copyTag: {
    alignSelf: 'flex-start',
    borderRadius: 2,
    backgroundColor: '#e2e8f0',
    color: '#334155',
    paddingHorizontal: 5,
    paddingVertical: 2,
    fontSize: 6.5,
    fontWeight: 700,
    letterSpacing: 0.45
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginTop: 5,
    marginBottom: 7
  },
  company: { flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 10 },
  logo: { width: 37, height: 32, objectFit: 'contain', marginRight: 6 },
  companyName: { color: '#0f172a', fontSize: 10, fontWeight: 700 },
  companyText: { color: '#475569', fontSize: 6.4, lineHeight: 1.35 },
  documentTitle: { color: '#0f172a', fontSize: 13, fontWeight: 700, textAlign: 'right', letterSpacing: 0.5 },
  metadata: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: 0.5,
    borderLeftWidth: 0.5,
    borderColor: '#cbd5e1'
  },
  metaCell: {
    width: '20%',
    minHeight: 27,
    padding: 4,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc'
  },
  metaLabel: { color: '#64748b', fontSize: 5.5, fontWeight: 700, textTransform: 'uppercase', marginBottom: 1.5 },
  metaValue: { color: '#1e293b', fontSize: 6.8, fontWeight: 700 },
  informationRow: { flexDirection: 'row', marginTop: 8 },
  informationColumn: { width: '50%', minHeight: 84, padding: 6, borderWidth: 0.5, borderColor: '#cbd5e1' },
  informationFirst: { borderRightWidth: 0 },
  sectionTitle: {
    color: '#334155',
    fontSize: 6.4,
    fontWeight: 700,
    letterSpacing: 0.35,
    textTransform: 'uppercase',
    marginBottom: 4
  },
  keyValue: { flexDirection: 'row', marginBottom: 2 },
  key: { color: '#64748b', width: '42%', fontSize: 6 },
  value: { color: '#1e293b', width: '58%', fontSize: 6.4, fontWeight: 700 },
  bottom: { flexDirection: 'row', marginTop: 8, alignItems: 'stretch' },
  terms: {
    flex: 1,
    minHeight: 54,
    borderWidth: 0.5,
    borderColor: '#cbd5e1',
    borderRadius: 2,
    padding: 5,
    backgroundColor: '#f8fafc'
  },
  termsText: { color: '#64748b', fontSize: 5.6, lineHeight: 1.35 },
  signature: {
    width: 150,
    minHeight: 54,
    marginLeft: 10,
    borderWidth: 0.5,
    borderColor: '#cbd5e1',
    borderRadius: 2,
    padding: 6,
    justifyContent: 'flex-end'
  },
  signatureLine: {
    borderTopWidth: 0.5,
    borderColor: '#64748b',
    paddingTop: 3,
    color: '#475569',
    fontSize: 6.2,
    textAlign: 'center'
  },
  divider: { height: 46, justifyContent: 'center', alignItems: 'center' },
  dividerLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 23,
    borderTopWidth: 0.7,
    borderColor: '#64748b',
    borderStyle: 'dashed'
  },
  cutLabel: { backgroundColor: '#ffffff', paddingHorizontal: 8, color: '#64748b', fontSize: 7, fontWeight: 700 }
})

const display = value => (value === null || value === undefined || value === '' ? EMPTY_VALUE : String(value))

const formatDate = (value, locale) => {
  if (!value) return EMPTY_VALUE
  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? EMPTY_VALUE
    : new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, { dateStyle: 'medium' }).format(date)
}

const resolveAssetUrl = value => {
  if (!value || typeof value !== 'string') return null
  if (!value.startsWith('/')) return value

  const base = typeof window !== 'undefined' ? window.location.origin : process.env.NEXT_PUBLIC_APP_URL || ''

  return base ? `${base.replace(/\/$/, '')}${value}` : value
}

const KeyValue = ({ label, value, isRtl }) => (
  <View style={[styles.keyValue, { flexDirection: isRtl ? 'row-reverse' : 'row' }]}>
    <Text style={[styles.key, { textAlign: isRtl ? 'right' : 'left' }]}>{label}</Text>
    <Text style={[styles.value, { textAlign: isRtl ? 'right' : 'left' }]}>{display(value)}</Text>
  </View>
)

const ReceiptCopy = ({ copyLabel, receipt, locale, dictionary }) => {
  const { invoice, payment, setup, legalClauses = [] } = receipt
  const labels = dictionary.receipt || {}
  const isRtl = RTL_LOCALES.has(locale)
  const rowStyle = { flexDirection: isRtl ? 'row-reverse' : 'row' }
  const textAlign = isRtl ? 'right' : 'left'

  const service =
    invoice.invoice_type === 'DIRECT'
      ? (invoice.items || [])
          .map(item => item.description)
          .filter(Boolean)
          .join(' · ')
      : [invoice.contract?.contract_number, invoice.contract?.title].filter(Boolean).join(' — ')

  const method = payment.payment_method?.label || payment.payment_method?.value || EMPTY_VALUE

  const legalTerms = legalClauses.length
    ? legalClauses.map(clause => [clause.label, clause.description].filter(Boolean).join(': ')).join('\n')
    : labels.noTerms

  const logoUrl = resolveAssetUrl(setup.company_logo || setup.lightLogoUrl)

  return (
    <View
      style={[styles.receipt, { direction: isRtl ? 'rtl' : 'ltr', fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica' }]}
      wrap={false}
    >
      <Text style={[styles.copyTag, { alignSelf: isRtl ? 'flex-end' : 'flex-start' }]}>{copyLabel}</Text>
      <View style={[styles.header, rowStyle]}>
        <View style={[styles.company, rowStyle]}>
          {logoUrl && <Image src={logoUrl} style={styles.logo} />}
          <View>
            <Text style={[styles.companyName, { textAlign }]}>{display(setup.company_name || setup.app_name)}</Text>
            <Text style={[styles.companyText, { textAlign }]}>{display(setup.company_address)}</Text>
            <Text style={[styles.companyText, { textAlign }]}>
              {[setup.company_phone, setup.company_email].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </View>
        <Text style={[styles.documentTitle, { textAlign }]}>{labels.title || 'PAYMENT RECEIPT'}</Text>
      </View>
      <View style={[styles.metadata, rowStyle]}>
        {[
          [labels.receiptNumber, payment.receipt_number],
          [labels.paymentDate, formatDate(payment.payment_date, locale)],
          [labels.paymentMethod, method],
          [labels.invoiceCode, invoice.invoice_number],
          [labels.transactionReference, payment.transaction_reference]
        ].map(([label, value]) => (
          <View key={label} style={styles.metaCell}>
            <Text style={[styles.metaLabel, { textAlign }]}>{display(label)}</Text>
            <Text style={[styles.metaValue, { textAlign }]}>{display(value)}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.informationRow, rowStyle]}>
        <View style={[styles.informationColumn, styles.informationFirst]}>
          <Text style={[styles.sectionTitle, { textAlign }]}>{labels.clientProfile}</Text>
          <KeyValue isRtl={isRtl} label={labels.clientCompany} value={invoice.client?.company_name} />
          <KeyValue isRtl={isRtl} label={labels.contactPerson} value={invoice.client?.primary_contact_name} />
          <KeyValue isRtl={isRtl} label={labels.phone} value={invoice.client?.phone} />
          <KeyValue isRtl={isRtl} label={labels.email} value={invoice.client?.email} />
        </View>
        <View style={styles.informationColumn}>
          <Text style={[styles.sectionTitle, { textAlign }]}>{labels.programService}</Text>
          <KeyValue isRtl={isRtl} label={labels.serviceProgram} value={service} />
          <KeyValue
            isRtl={isRtl}
            label={labels.invoiceFee}
            value={formatCurrency(invoice.amount, locale, invoice.currency)}
          />
          <KeyValue
            isRtl={isRtl}
            label={labels.amountPaid}
            value={formatCurrency(payment.paid_amount, locale, payment.currency)}
          />
          <KeyValue
            isRtl={isRtl}
            label={labels.remainingBalance}
            value={formatCurrency(invoice.remaining_balance, locale, invoice.currency)}
          />
        </View>
      </View>
      <View style={[styles.bottom, rowStyle]}>
        <View style={styles.terms}>
          <Text style={[styles.sectionTitle, { textAlign }]}>{labels.termsConditions}</Text>
          <Text style={[styles.termsText, { textAlign }]}>{display(legalTerms)}</Text>
        </View>
        <View style={styles.signature}>
          <Text style={[styles.signatureLine, { textAlign }]}>{labels.financeOfficerStamp}</Text>
        </View>
      </View>
    </View>
  )
}

const PaymentReceiptPdf = ({ receipt, locale = 'en', dictionary = {} }) => {
  const labels = dictionary.receipt || {}
  const isRtl = RTL_LOCALES.has(locale)

  return (
    <Document
      title={`${labels.title || 'Payment Receipt'} ${receipt.payment?.receipt_number || ''}`}
      author={receipt.setup?.company_name || 'Company'}
      language={locale}
    >
      <Page size='A4' orientation='portrait' style={[styles.page, { direction: isRtl ? 'rtl' : 'ltr' }]}>
        <ReceiptCopy copyLabel={labels.clientCopy} receipt={receipt} locale={locale} dictionary={dictionary} />
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.cutLabel}>{labels.cutHere}</Text>
        </View>
        <ReceiptCopy copyLabel={labels.companyCopy} receipt={receipt} locale={locale} dictionary={dictionary} />
      </Page>
    </Document>
  )
}

export const PaymentReceiptPdfPreview = ({ viewerStyle, ...props }) => (
  <PDFViewer
    title={props.dictionary?.receipt?.title || 'Payment Receipt'}
    showToolbar
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <PaymentReceiptPdf {...props} />
  </PDFViewer>
)

export const PaymentReceiptPdfDownloadLink = ({ children, fileName = 'payment-receipt.pdf', ...props }) => (
  <PDFDownloadLink document={<PaymentReceiptPdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)

export default PaymentReceiptPdf
