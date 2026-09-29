'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatCurrency, normalizeCurrency } from '@/utils/formatCurrency'
import { toDateInputValue } from '@/utils/contractDuration'
import { getPdfBranding } from '@/utils/pdfBranding'

const REGULAR_FONT = 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf'
const BOLD_FONT = 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf'
const EMPTY = '—'
const LETTERHEAD = '/images/letterhead.png'
const RTL = new Set(['fa', 'ps'])
const DATE_LOCALES = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

Font.register({ family: 'Vazirmatn', fonts: [{ src: REGULAR_FONT }, { src: BOLD_FONT, fontWeight: 700 }] })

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
  party: { width: '50%', minHeight: 92, borderWidth: 0.5, padding: 7 },
  partyFirst: { borderRightWidth: 0 },
  partyName: { color: '#0f172a', fontSize: 9, fontWeight: 700, marginBottom: 4 },
  partyText: { color: '#475569', fontSize: 7.3, lineHeight: 1.45 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5, marginBottom: 12 },
  row: { flexDirection: 'row' },
  headerCell: {
    padding: 5,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    fontSize: 6.3,
    fontWeight: 700,
    textTransform: 'uppercase'
  },
  cell: { padding: 5, minHeight: 29, borderRightWidth: 0.5, borderBottomWidth: 0.5, fontSize: 7.2 },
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
  terms: { borderWidth: 0.5, padding: 7, marginBottom: 12 },
  termsText: { color: '#475569', fontSize: 7.2, lineHeight: 1.45 },
  signatures: { flexDirection: 'row', marginTop: 'auto', paddingTop: 10, borderTopWidth: 0.5 },
  signature: { width: '33.333%', minHeight: 45 },
  signatureMiddle: { paddingHorizontal: 9 },
  signatureLast: { paddingLeft: 18 },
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

const display = value => (value === null || value === undefined || value === '' ? EMPTY : String(value))

const date = (value, locale) => {
  if (!value) return EMPTY
  const parsed = new Date(value)

  return Number.isNaN(parsed.getTime())
    ? EMPTY
    : new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, { dateStyle: 'medium' }).format(parsed)
}

const asset = value => {
  const source = typeof value === 'string' && value.trim() ? value.trim() : LETTERHEAD

  if (!source.startsWith('/')) return source
  const base = (typeof window !== 'undefined' ? window.location.origin : '') || process.env.NEXT_PUBLIC_APP_URL || ''

  return base ? `${base.replace(/\/$/, '')}${source}` : source
}

const FinanceExpensePdf = ({ expense, setup = {}, locale = 'en', dictionary = {} }) => {
  const print = dictionary.print || {}
  const fields = dictionary.fields || {}
  const branding = getPdfBranding(setup)
  const isRtl = RTL.has(locale)
  const rowStyle = { flexDirection: isRtl ? 'row-reverse' : 'row' }

  const bodyStyle = {
    direction: isRtl ? 'rtl' : 'ltr',
    fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica',
    textAlign: isRtl ? 'right' : 'left'
  }

  const currency = normalizeCurrency(expense.currency)
  const baseCurrency = normalizeCurrency(setup.currency_code)
  const year = new Date(expense.expense_date || expense.created_at || Date.now()).getUTCFullYear()

  const voucherNumber =
    expense.voucher_number ||
    `EXP-${year}-${String(expense.id || '')
      .slice(-8)
      .toUpperCase()}`

  const status = dictionary.status?.[expense.approval_status] || expense.approval_status
  const scope = expense.project?.title || dictionary.common?.generalOverhead || EMPTY
  const approver = expense.approved_by?.full_name || setup.signatory_name || EMPTY
  const prepared = expense.spent_by?.full_name || EMPTY
  const processed = expense.processed_by?.full_name || EMPTY
  const expenseDate = expense.paid_at || expense.expense_date || expense.created_at

  const metadata = [
    [fields.voucherNumber || 'Voucher Number', voucherNumber],
    [print.approvalStatus || fields.approvalStatus || 'Approval Status', status],
    [print.projectScope || 'Project Scope', scope],
    [fields.expenseDate || 'Expense Date', date(expenseDate, locale)]
  ]

  const widths = ['46%', '15%', '19%', '20%']

  return (
    <Document
      title={`${print.title || 'Expense Voucher'} ${voucherNumber}`}
      author={setup.company_name || 'Company'}
      language={locale}
    >
      <Page size='A4' orientation='portrait' style={[styles.page, bodyStyle]}>
        <Image fixed src={asset(setup.letterhead_url || setup.company_letterhead_url)} style={styles.letterhead} />
        <View fixed style={{ height: 112 }} />
        <View style={styles.body}>
          <View style={[styles.header, rowStyle]} wrap={false}>
            <View style={[styles.titleGroup, rowStyle]}>
              <Image src={branding.logoUrl} style={styles.logo} />
              <Text style={[styles.title, { color: branding.primary }]}>
                {print.title || 'PAYMENT / EXPENSE VOUCHER'}
              </Text>
            </View>
            <Text style={[styles.status, { backgroundColor: branding.secondary, color: '#ffffff' }]}>
              {display(status)}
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
            {print.disbursementDetails || 'Disbursement Details'}
          </Text>
          <View style={[styles.partyRow, rowStyle]} wrap={false}>
            <View style={[styles.party, styles.partyFirst, { borderColor: branding.primary }]}>
              <Text style={[styles.sectionTitle, { color: branding.primary }]}>
                {fields.vendorPayee || 'Vendor / Payee'}
              </Text>
              <Text style={styles.partyName}>{display(expense.vendor_payee)}</Text>
              <Text style={styles.partyText}>{display(expense.details)}</Text>
              <Text
                style={styles.partyText}
              >{`${fields.paymentMethod || 'Payment Method'}: ${display(expense.payment_method?.label || print.pendingPayment)}`}</Text>
              <Text
                style={styles.partyText}
              >{`${fields.expenseType || 'Expense Type'}: ${display(expense.expense_type?.label)}`}</Text>
            </View>
            <View style={[styles.party, { borderColor: branding.primary }]}>
              <Text style={[styles.sectionTitle, { color: branding.primary }]}>
                {print.projectScope || 'Project Scope'}
              </Text>
              <Text style={styles.partyName}>{display(scope)}</Text>
              <Text style={styles.partyText}>{`${fields.spentBy || 'Spent By'}: ${prepared}`}</Text>
              <Text style={styles.partyText}>{`${fields.processedBy || 'Processing Officer'}: ${processed}`}</Text>
              <Text style={styles.partyText}>{`${fields.approvedBy || 'Approved By'}: ${approver}`}</Text>
            </View>
          </View>
          <Text style={[styles.sectionTitle, { color: branding.primary }]}>
            {print.lineItems || 'Line Item Particulars'}
          </Text>
          <View style={[styles.table, { borderColor: branding.primary }]}>
            <View style={[styles.row, rowStyle]}>
              {[
                [print.itemDescription || fields.details || 'Item Description', widths[0]],
                [fields.quantity || 'Quantity', widths[1]],
                [fields.unitPrice || 'Unit Price', widths[2]],
                [fields.subtotal || 'Subtotal', widths[3]]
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
            <View style={[styles.row, rowStyle]} wrap={false}>
              {[
                expense.details,
                display(expense.quantity),
                formatCurrency(expense.unit_price, locale, currency),
                formatCurrency(expense.sub_total, locale, currency)
              ].map((value, index) => (
                <Text
                  key={index}
                  style={[
                    styles.cell,
                    { width: widths[index], borderColor: '#cbd5e1' },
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
              <View style={[styles.summaryRow, rowStyle]}>
                <Text>{fields.subtotal || 'Subtotal'}</Text>
                <Text style={styles.amount}>{formatCurrency(expense.sub_total, locale, currency)}</Text>
              </View>
              <View style={[styles.summaryRow, rowStyle]}>
                <Text>{print.baseEquivalent || 'Base Equivalent'}</Text>
                <Text style={styles.amount}>
                  {formatCurrency(expense.amount_base, locale, baseCurrency)} ({print.rate || 'Rate'}:{' '}
                  {display(expense.exchange_rate)})
                </Text>
              </View>
              <View
                style={[
                  styles.summaryRow,
                  rowStyle,
                  { backgroundColor: branding.primary, color: '#ffffff', borderBottomWidth: 0 }
                ]}
              >
                <Text>{print.totalDisbursed || 'TOTAL DISBURSED'}</Text>
                <Text style={styles.amount}>{formatCurrency(expense.sub_total, locale, currency)}</Text>
              </View>
            </View>
          </View>
          <View
            style={[styles.terms, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]}
            wrap={false}
          >
            <Text style={[styles.sectionTitle, { color: branding.primary }]}>
              {print.transactionDetails || 'Transaction Details'}
            </Text>
            <Text
              style={styles.termsText}
            >{`${fields.expenseDate || 'Expense Date'}: ${date(expenseDate, locale)} · ${fields.paymentMethod || 'Payment Method'}: ${display(expense.payment_method?.label || print.pendingPayment)} · ${fields.currency || 'Currency'}: ${currency}`}</Text>
          </View>
          <View style={[styles.signatures, rowStyle, { borderColor: branding.primary }]} wrap={false}>
            <View style={styles.signature}>
              <Text style={styles.signatureLine}>
                {print.preparedBy || 'Prepared By'}: {prepared}
              </Text>
            </View>
            <View style={[styles.signature, styles.signatureMiddle]}>
              <Text style={styles.signatureLine}>
                {print.processedBy || 'Processed By'}: {processed}
              </Text>
            </View>
            <View style={[styles.signature, styles.signatureLast]}>
              <Text style={styles.signatureLine}>
                {print.financeApproval || fields.approvedBy || 'Approved By'}: {approver}
              </Text>
            </View>
          </View>
        </View>
        <View fixed style={{ height: 96 }} />
        <View style={[styles.footer, rowStyle, { borderColor: branding.primary }]} fixed>
          <Text>{print.receiptMessage || 'Retain this voucher for your records.'}</Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `${print.page || 'Page'} ${pageNumber} ${print.of || 'of'} ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  )
}

export const FinanceExpensePdfDownloadLink = ({ children, fileName = 'expense-voucher.pdf', ...props }) => (
  <PDFDownloadLink document={<FinanceExpensePdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)

export const FinanceExpensePdfPreview = ({ viewerStyle, onLoad, ...props }) => (
  <PDFViewer
    title={props.dictionary?.print?.title || 'Expense Voucher'}
    showToolbar
    onLoad={onLoad}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <FinanceExpensePdf {...props} />
  </PDFViewer>
)

export default FinanceExpensePdf
