'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { toDateInputValue } from '@/utils/contractDuration'
import { convertToBaseCurrency, formatCurrency, normalizeCurrency, toFiniteNumber } from '@/utils/formatCurrency'
import { getPdfBranding } from '@/utils/pdfBranding'

const VAZIRMATN_REGULAR_URL =
  'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf'

const VAZIRMATN_BOLD_URL = 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf'
const DEFAULT_LETTERHEAD_PATH = '/images/letterhead.png'
const EMPTY_VALUE = '—'
const RTL_LOCALES = new Set(['fa', 'ps'])
const DATE_LOCALES = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

Font.register({
  family: 'Vazirmatn',
  fonts: [
    { src: VAZIRMATN_REGULAR_URL, fontWeight: 400 },
    { src: VAZIRMATN_BOLD_URL, fontWeight: 700 }
  ]
})

const styles = StyleSheet.create({
  page: {
    overflow: 'visible',
    paddingTop: 0,
    paddingRight: 36,
    paddingBottom: 0,
    paddingLeft: 36,
    color: '#1e293b',
    fontSize: 8,
    lineHeight: 1.35
  },
  letterhead: { position: 'absolute', top: 0, left: -36, width: 595.28, height: 841.89, objectFit: 'fill' },
  body: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  titleGroup: { flexDirection: 'row', alignItems: 'center' },
  logo: { width: 30, height: 25, objectFit: 'contain', marginRight: 7 },
  title: { fontSize: 15, fontWeight: 700, letterSpacing: 0.7 },
  status: { borderRadius: 3, paddingHorizontal: 7, paddingVertical: 4, fontSize: 7, fontWeight: 700 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 0.5, borderLeftWidth: 0.5, marginBottom: 12 },
  meta: { width: '25%', minHeight: 34, padding: 5, borderRightWidth: 0.5, borderBottomWidth: 0.5 },
  metaLabel: { color: '#64748b', fontSize: 6.3, fontWeight: 700, textTransform: 'uppercase', marginBottom: 2 },
  metaValue: { fontSize: 7.5, fontWeight: 700 },
  sectionTitle: { fontSize: 8, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 5 },
  partyRow: { flexDirection: 'row', marginBottom: 13 },
  party: { width: '50%', minHeight: 94, borderWidth: 0.5, padding: 7 },
  partyFirst: { borderRightWidth: 0 },
  partyName: { color: '#0f172a', fontSize: 9, fontWeight: 700, marginBottom: 4 },
  partyText: { color: '#475569', fontSize: 7.3, lineHeight: 1.45 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5, marginBottom: 12 },
  tableRow: { flexDirection: 'row' },
  headerCell: {
    padding: 5,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    fontSize: 6.3,
    fontWeight: 700,
    textTransform: 'uppercase'
  },
  cell: { padding: 5, minHeight: 29, borderRightWidth: 0.5, borderBottomWidth: 0.5, fontSize: 7.2 },
  alternateCell: { backgroundColor: '#f8fafc' },
  amount: { textAlign: 'right', fontWeight: 700 },
  summaryArea: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12 },
  summary: { width: 220, borderWidth: 0.5, borderRadius: 3, overflow: 'hidden' },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderBottomWidth: 0.5,
    borderColor: '#e2e8f0'
  },
  totalRow: { borderBottomWidth: 0 },
  terms: { borderWidth: 0.5, padding: 7, marginBottom: 12 },
  termsText: { color: '#475569', fontSize: 7.2, lineHeight: 1.45 },
  signatures: { flexDirection: 'row', marginTop: 'auto', paddingTop: 10, borderTopWidth: 0.5 },
  signature: { width: '50%', minHeight: 45 },
  signatureFirst: { paddingRight: 18 },
  signatureSecond: { paddingLeft: 18 },
  signatureLine: { borderTopWidth: 0.5, borderColor: '#64748b', paddingTop: 4, color: '#475569', fontSize: 7.2 },
  footer: {
    position: 'absolute',
    bottom: 31,
    left: 0,
    right: 0,
    borderTopWidth: 0.5,
    paddingTop: 5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    color: '#64748b',
    fontSize: 6.8
  }
})

const display = value => (value === null || value === undefined || value === '' ? EMPTY_VALUE : String(value))

const formatDate = (value, locale) => {
  if (!value) return EMPTY_VALUE
  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? EMPTY_VALUE
    : new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, { dateStyle: 'medium' }).format(date)
}

const resolveLetterhead = value => {
  const source = typeof value === 'string' && value.trim() ? value.trim() : DEFAULT_LETTERHEAD_PATH

  if (!source.startsWith('/')) return source
  const baseUrl = (typeof window !== 'undefined' ? window.location.origin : '') || process.env.NEXT_PUBLIC_APP_URL || ''

  return baseUrl ? `${baseUrl.replace(/\/$/, '')}${source}` : source
}

const parsePaymentDetails = value => {
  if (!value) return {}
  if (typeof value === 'object') return value

  try {
    const parsed = JSON.parse(value)

    return parsed && typeof parsed === 'object' ? parsed : { details: String(value) }
  } catch {
    return { details: String(value) }
  }
}

const FinanceIncomePdf = ({ income, setup = {}, locale = 'en', dictionary = {} }) => {
  const labels = dictionary.print || {}
  const fields = dictionary.fields || {}
  const isRtl = RTL_LOCALES.has(locale)
  const rowStyle = { flexDirection: isRtl ? 'row-reverse' : 'row' }

  const bodyStyle = {
    direction: isRtl ? 'rtl' : 'ltr',
    fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica',
    textAlign: isRtl ? 'right' : 'left'
  }

  const branding = getPdfBranding(setup)
  const legacyDetails = parsePaymentDetails(income.pay_details)
  const currency = normalizeCurrency(income.currency)
  const baseCurrency = normalizeCurrency(setup.currency_code)
  const paymentDate = income.payment_date || legacyDetails.payment_date || income.created_at
  const voucherYear = new Date(income.created_at || Date.now()).getUTCFullYear()

  const voucherNumber =
    income.receipt_voucher_number ||
    `RCT-${voucherYear}-${String(income.id || '')
      .slice(-8)
      .toUpperCase()}`

  const payer = income.client?.company_name || income.client?.primary_contact_name || EMPTY_VALUE
  const paymentMethod = income.payment_method?.label || legacyDetails.payment_method || EMPTY_VALUE
  const paymentNotes = income.notes || legacyDetails.notes || legacyDetails.details || EMPTY_VALUE

  const receiver = income.received_by
    ? `${income.received_by.full_name}${income.received_by.position ? ` (${income.received_by.position})` : ''}`
    : EMPTY_VALUE

  const invoiceReference = income.invoice?.invoice_number || EMPTY_VALUE

  const paymentReference = `#${String(income.id || '')
    .slice(-6)
    .toUpperCase()}`

  const receivedBase = convertToBaseCurrency(income.paid_amount, currency, income.exchange_rate, baseCurrency)
  const hasBaseEquivalent = currency !== baseCurrency
  const hasBalance = toFiniteNumber(income.remind_amount) > 0

  const itemDescription = [
    income.name,
    paymentNotes !== EMPTY_VALUE ? paymentNotes : null,
    income.project?.title,
    income.contract?.contract_number
  ]
    .filter(Boolean)
    .join(' · ')

  const metadata = [
    [labels.receiptNumber, voucherNumber],
    [labels.invoiceReference, invoiceReference],
    [labels.paymentReference, paymentReference],
    [fields.status, dictionary.status?.[income.status] || income.status]
  ]

  return (
    <Document
      title={`${labels.title || 'Payment Receipt'} ${voucherNumber}`}
      author={setup.company_name || 'Company'}
      language={locale}
    >
      <Page size='A4' orientation='portrait' style={[styles.page, bodyStyle]}>
        <Image
          fixed
          src={resolveLetterhead(setup.letterhead_url || setup.company_letterhead_url)}
          style={styles.letterhead}
        />
        <View fixed style={{ height: 112 }} />
        <View style={styles.body}>
          <View style={[styles.header, rowStyle]} wrap={false}>
            <View style={[styles.titleGroup, rowStyle]}>
              <Image src={branding.logoUrl} style={styles.logo} />
              <Text style={[styles.title, { color: branding.primary }]}>{labels.title || 'PAYMENT RECEIPT'}</Text>
            </View>
            <Text style={[styles.status, { backgroundColor: branding.secondary, color: '#ffffff' }]}>
              {display(dictionary.status?.[income.status] || income.status)}
            </Text>
          </View>

          <View style={[styles.metaGrid, rowStyle, { borderColor: branding.primary }]} wrap={false}>
            {metadata.map(([label, value]) => (
              <View
                key={label}
                style={[styles.meta, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]}
              >
                <Text style={styles.metaLabel}>{display(label)}</Text>
                <Text style={styles.metaValue}>{display(value)}</Text>
              </View>
            ))}
          </View>

          <Text style={[styles.sectionTitle, { color: branding.primary }]}>
            {labels.payerDetails || 'Payer & Collection Details'}
          </Text>
          <View style={[styles.partyRow, rowStyle]} wrap={false}>
            <View style={[styles.party, styles.partyFirst, { borderColor: branding.primary }]}>
              <Text style={[styles.sectionTitle, { color: branding.primary }]}>
                {labels.companyInformation || 'Company Information'}
              </Text>
              <Text style={styles.partyName}>{display(setup.company_name || setup.app_name)}</Text>
              <Text style={styles.partyText}>{display(setup.company_address)}</Text>
              <Text style={styles.partyText}>
                {[setup.company_email, setup.company_phone].filter(Boolean).join(' · ') || EMPTY_VALUE}
              </Text>
              <Text style={styles.partyText}>{receiver}</Text>
            </View>
            <View style={[styles.party, { borderColor: branding.primary }]}>
              <Text style={[styles.sectionTitle, { color: branding.primary }]}>
                {labels.receivedFrom || 'Received From'}
              </Text>
              <Text style={styles.partyName}>{payer}</Text>
              <Text style={styles.partyText}>{display(income.client?.primary_contact_name)}</Text>
              <Text style={styles.partyText}>
                {[income.client?.email, income.client?.phone].filter(Boolean).join(' · ') || EMPTY_VALUE}
              </Text>
              <Text style={styles.partyText}>{display(income.client?.address)}</Text>
            </View>
          </View>

          <Text style={[styles.sectionTitle, { color: branding.primary }]}>
            {labels.paymentBreakdown || 'Payment Breakdown'}
          </Text>
          <View style={[styles.table, { borderColor: branding.primary }]}>
            <View style={[styles.tableRow, rowStyle]}>
              {[
                [labels.descriptionReason || 'Description / Reason', '46%'],
                [fields.totalAmount || 'Total Amount', '18%'],
                [fields.paidAmount || 'Paid Amount', '18%'],
                [fields.remainingAmount || 'Remaining Amount', '18%']
              ].map(([label, width], index) => (
                <Text
                  key={label}
                  style={[
                    styles.headerCell,
                    {
                      width,
                      backgroundColor: branding.primaryTint,
                      borderColor: branding.primary,
                      color: branding.primary
                    },
                    index > 0 ? styles.amount : null
                  ]}
                >
                  {label}
                </Text>
              ))}
            </View>
            <View style={[styles.tableRow, rowStyle]} wrap={false}>
              {[
                itemDescription,
                formatCurrency(income.total_amount, locale, currency),
                formatCurrency(income.paid_amount, locale, currency),
                formatCurrency(income.remind_amount, locale, currency)
              ].map((value, index) => (
                <Text
                  key={index}
                  style={[
                    styles.cell,
                    index % 2 ? styles.alternateCell : null,
                    { width: ['46%', '18%', '18%', '18%'][index], borderColor: '#cbd5e1' },
                    index > 0 ? styles.amount : null
                  ]}
                >
                  {display(value)}
                </Text>
              ))}
            </View>
          </View>

          <View style={[styles.summaryArea, rowStyle]} wrap={false}>
            <View style={[styles.summary, { borderColor: branding.primary }]}>
              {[
                [labels.totalReceived || 'Total Received Amount', formatCurrency(income.paid_amount, locale, currency)],
                ...(hasBaseEquivalent
                  ? [[labels.baseEquivalent || 'Base Equivalent', formatCurrency(receivedBase, locale, baseCurrency)]]
                  : []),
                [
                  labels.remainingBalance || fields.remainingAmount || 'Remaining Balance',
                  formatCurrency(income.remind_amount, locale, currency)
                ]
              ].map(([label, value], index, rows) => (
                <View
                  key={label}
                  style={[
                    styles.summaryRow,
                    rowStyle,
                    index === rows.length - 1
                      ? [styles.totalRow, { backgroundColor: branding.primary, color: '#ffffff' }]
                      : null
                  ]}
                >
                  <Text>{label}</Text>
                  <Text style={styles.amount}>{value}</Text>
                </View>
              ))}
            </View>
          </View>

          <View
            style={[styles.terms, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]}
            wrap={false}
          >
            <Text style={[styles.sectionTitle, { color: branding.primary }]}>
              {labels.transactionDetails || 'Transaction Details'}
            </Text>
            <Text style={styles.termsText}>
              {`${labels.paymentMethod || fields.paymentMethod || 'Payment Method'}: ${display(paymentMethod)} · ${labels.paymentDate || fields.paymentDate || 'Payment Date'}: ${formatDate(paymentDate, locale)}${hasBalance ? ` · ${labels.nextPaymentDue || 'Next Payment Due'}: ${toDateInputValue(income.remind_date) || EMPTY_VALUE}` : ''}`}
            </Text>
          </View>

          <View style={[styles.signatures, rowStyle, { borderColor: branding.primary }]} wrap={false}>
            <View style={[styles.signature, styles.signatureFirst]}>
              <Text style={styles.signatureLine}>
                {labels.cashierSignature || 'Received By Signature & Cashier Stamp'}
              </Text>
            </View>
            <View style={[styles.signature, styles.signatureSecond]}>
              <Text style={styles.signatureLine}>{labels.payerSignature || 'Payer Signature / Stamp'}</Text>
            </View>
          </View>
        </View>
        <View fixed style={{ height: 96 }} />
        <View style={[styles.footer, rowStyle, { borderColor: branding.primary }]} fixed>
          <Text>{labels.receiptMessage || 'Keep this receipt as proof of payment.'}</Text>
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

export const FinanceIncomePdfDownloadLink = ({ children, fileName = 'payment-receipt.pdf', ...props }) => (
  <PDFDownloadLink document={<FinanceIncomePdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)

export const FinanceIncomePdfPreview = ({ viewerStyle, onLoad, ...props }) => (
  <PDFViewer
    title={props.dictionary?.print?.title || 'Payment Receipt'}
    showToolbar
    onLoad={onLoad}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <FinanceIncomePdf {...props} />
  </PDFViewer>
)

export default FinanceIncomePdf
