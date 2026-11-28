'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatCurrency, normalizeCurrency, toFiniteNumber } from '@/utils/formatCurrency'
import { formatPaymentMethod } from '@/utils/ledgerDisplay'
import { getLetterheadPagePadding } from '@/utils/letterheadLayout'
import { getPdfBranding, resolvePdfAssetUrl } from '@/utils/pdfBranding'

const REGULAR_FONT = 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf'
const BOLD_FONT = 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf'
const EMPTY = '—'
const RTL = new Set(['fa', 'ps'])

Font.register({ family: 'Vazirmatn', fonts: [{ src: REGULAR_FONT }, { src: BOLD_FONT, fontWeight: 700 }] })

const styles = StyleSheet.create({
  page: { paddingHorizontal: 36, color: '#0f172a', fontSize: 9, lineHeight: 1.35 },
  letterhead: { position: 'absolute', top: 0, left: 0, width: 595.28, height: 841.89, objectFit: 'fill' },
  body: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  title: { fontSize: 15, fontWeight: 700, letterSpacing: 0.55, maxWidth: '78%' },
  status: { borderRadius: 3, paddingHorizontal: 7, paddingVertical: 4, fontSize: 8, fontWeight: 700 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 0.5, borderLeftWidth: 0.5, marginBottom: 12 },
  gridCell: { width: '25%', minHeight: 36, padding: 5, borderRightWidth: 0.5, borderBottomWidth: 0.5 },
  label: { color: '#475569', fontSize: 7.2, fontWeight: 700, textTransform: 'uppercase', marginBottom: 2 },
  value: { fontSize: 8.4, fontWeight: 700 },
  sectionTitle: { fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 5 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5, marginBottom: 12 },
  row: { flexDirection: 'row' },
  headerCell: {
    padding: 4.5,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    fontSize: 7.1,
    fontWeight: 700,
    textTransform: 'uppercase'
  },
  cell: { padding: 4.5, minHeight: 23, borderRightWidth: 0.5, borderBottomWidth: 0.5, fontSize: 8 },
  amount: { textAlign: 'right', fontWeight: 700 },
  summaryArea: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12 },
  summary: { width: 220, borderWidth: 0.5, borderRadius: 3, overflow: 'hidden' },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderBottomWidth: 0.5
  },
  note: { borderWidth: 0.5, padding: 7, marginBottom: 12, color: '#334155', fontSize: 8.2 },
  signatures: { flexDirection: 'row', marginTop: 'auto', paddingTop: 14 },
  signature: { width: '50%', minHeight: 44 },
  signatureFirst: { paddingRight: 18 },
  signatureLast: { paddingLeft: 18 },
  signatureLine: { borderTopWidth: 0.5, paddingTop: 4, color: '#475569', fontSize: 8.2 },
  footer: {
    position: 'absolute',
    bottom: 31,
    left: 0,
    right: 0,
    borderTopWidth: 0.5,
    paddingTop: 5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    color: '#475569',
    fontSize: 7.8
  }
})

const display = value => (value === null || value === undefined || value === '' ? EMPTY : String(value))

const formatDate = (value, locale) => {
  if (!value) return EMPTY

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? EMPTY
    : new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : `${locale}-AF`, { dateStyle: 'medium' }).format(date)
}

const CorporateLoanPdf = ({ loan, setup = {}, locale = 'en', dictionary = {} }) => {
  const print = dictionary.print || {}
  const fields = dictionary.liabilityFields || dictionary.fields || {}
  const statuses = dictionary.statuses || {}
  const isRtl = RTL.has(locale)
  const rowStyle = { flexDirection: isRtl ? 'row-reverse' : 'row' }

  const bodyStyle = {
    direction: isRtl ? 'rtl' : 'ltr',
    fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica',
    textAlign: isRtl ? 'right' : 'left'
  }

  const branding = getPdfBranding(setup)
  const currency = normalizeCurrency(loan.currency)
  const schedule = loan.repayment_schedule || []
  const totalProfit = schedule.reduce((total, item) => total + toFiniteNumber(item.interest_amount), 0)
  const totalPayable = schedule.reduce((total, item) => total + toFiniteNumber(item.payment_amount), 0)

  const repayments = [...(loan.repayments || [])].sort(
    (a, b) => new Date(a.repayment_date) - new Date(b.repayment_date)
  )

  let balance = totalPayable

  const ledger = repayments.map(repayment => {
    balance = Math.max(0, balance - toFiniteNumber(repayment.amount))

    return { ...repayment, balance }
  })

  const metadata = [
    [dictionary.fields?.loanNumber || 'Loan Number', loan.loan_number],
    [fields.issueDate || 'Loan Date', formatDate(loan.issue_date, locale)],
    [dictionary.fields?.currency || 'Currency', currency],
    [dictionary.fields?.status || 'Status', statuses[loan.status?.value] || loan.status?.label]
  ]

  const terms = [
    [fields.lenderName || 'Lender', loan.entity_name],
    [fields.lenderType || 'Lender Type', loan.lender_type?.replaceAll('_', ' ')],
    [print.profitRate || 'Profit Rate', `${loan.annual_interest_rate || 0}%`],
    [fields.tenureMonths || 'Months', loan.tenure_months]
  ]

  const summary = [
    [fields.total || 'Amount', formatCurrency(loan.total_amount, locale, currency)],
    [dictionary.form?.totalProfit || 'Total Profit', formatCurrency(totalProfit, locale, currency)],
    [dictionary.form?.totalPayable || 'Total Payable', formatCurrency(totalPayable, locale, currency)],
    [dictionary.table?.monthlyPayment || 'Monthly Payment', formatCurrency(loan.monthly_deduction, locale, currency)]
  ]

  return (
    <Document
      title={`${print.corporateTitle || 'Liability Voucher'} ${loan.loan_number || ''}`}
      author={setup.company_name || 'Company'}
      language={locale}
    >
      <Page size='A4' orientation='portrait' style={[styles.page, bodyStyle, getLetterheadPagePadding(setup)]}>
        <Image
          fixed
          src={resolvePdfAssetUrl(setup.letterhead_url || setup.company_letterhead_url || '/images/letterhead.png')}
          style={styles.letterhead}
        />
        <View style={styles.body}>
          <View style={[styles.header, rowStyle]} wrap={false}>
            <Text style={[styles.title, { color: branding.primary }]}>
              {print.corporateTitle || 'CORPORATE LIABILITY VOUCHER'}
            </Text>
            <Text style={[styles.status, { backgroundColor: branding.secondary, color: '#ffffff' }]}>
              {display(statuses[loan.status?.value] || loan.status?.label)}
            </Text>
          </View>
          <View style={[styles.grid, rowStyle, { borderColor: branding.primary }]} wrap={false}>
            {metadata.map(([label, value]) => (
              <View
                key={label}
                style={[styles.gridCell, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]}
              >
                <Text style={styles.label}>{display(label)}</Text>
                <Text style={styles.value}>{display(value)}</Text>
              </View>
            ))}
          </View>
          <Text style={[styles.sectionTitle, { color: branding.primary }]}>{print.lenderTerms || 'Lender Terms'}</Text>
          <View style={[styles.grid, rowStyle, { borderColor: branding.primary }]} wrap={false}>
            {terms.map(([label, value]) => (
              <View key={label} style={[styles.gridCell, { borderColor: branding.primary }]}>
                <Text style={styles.label}>{display(label)}</Text>
                <Text style={styles.value}>{display(value)}</Text>
              </View>
            ))}
          </View>
          {schedule.length > 0 && (
            <>
              <Text style={[styles.sectionTitle, { color: branding.primary }]}>
                {print.amortizationSchedule || 'Payment Schedule'}
              </Text>
              <View style={[styles.table, { borderColor: branding.primary }]}>
                <View style={[styles.row, rowStyle]}>
                  {[
                    ['#', '9%'],
                    [print.dueDate || 'Due Date', '21%'],
                    [print.principal || 'Principal', '18%'],
                    [print.profit || 'Profit', '17%'],
                    [print.payment || 'Payment', '18%'],
                    [print.principalBalance || 'Principal Balance', '17%']
                  ].map(([label, width], index) => (
                    <Text
                      key={label}
                      style={[
                        styles.headerCell,
                        {
                          width,
                          borderColor: branding.primary,
                          backgroundColor: branding.primaryTint,
                          color: branding.primary
                        },
                        index > 1 ? styles.amount : null
                      ]}
                    >
                      {label}
                    </Text>
                  ))}
                </View>
                {schedule.map((row, index) => (
                  <View key={row.id || row.installment_number} style={[styles.row, rowStyle]} wrap={false}>
                    <Text style={[styles.cell, { width: '9%', borderColor: '#cbd5e1' }]}>{row.installment_number}</Text>
                    <Text style={[styles.cell, { width: '21%', borderColor: '#cbd5e1' }]}>
                      {formatDate(row.due_date, locale)}
                    </Text>
                    {[row.principal_amount, row.interest_amount, row.payment_amount, row.remaining_principal].map(
                      (amount, amountIndex) => (
                        <Text
                          key={amountIndex}
                          style={[
                            styles.cell,
                            styles.amount,
                            { width: ['18%', '17%', '18%', '17%'][amountIndex], borderColor: '#cbd5e1' }
                          ]}
                        >
                          {formatCurrency(amount, locale, currency)}
                        </Text>
                      )
                    )}
                  </View>
                ))}
              </View>
            </>
          )}
          <View style={[styles.summaryArea, rowStyle]} wrap={false}>
            <View style={[styles.summary, { borderColor: branding.primary }]}>
              {summary.map(([label, value], index) => (
                <View
                  key={label}
                  style={[
                    styles.summaryRow,
                    rowStyle,
                    { borderColor: branding.primary },
                    index === summary.length - 1
                      ? { backgroundColor: branding.primary, color: '#ffffff', borderBottomWidth: 0 }
                      : null
                  ]}
                >
                  <Text>{label}</Text>
                  <Text style={styles.amount}>{value}</Text>
                </View>
              ))}
            </View>
          </View>
          {loan.reason && (
            <View
              style={[styles.note, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]}
              wrap={false}
            >
              <Text style={[styles.sectionTitle, { color: branding.primary }]}>{fields.reason || 'Notes'}</Text>
              <Text>{loan.reason}</Text>
            </View>
          )}
          <View style={[styles.signatures, rowStyle]} wrap={false}>
            <View style={styles.signature}>
              <Text style={[styles.signatureLine, styles.signatureFirst, { borderColor: branding.primary }]}>
                {print.lenderSignature || 'Lender Signature'}
              </Text>
            </View>
            <View style={styles.signature}>
              <Text style={[styles.signatureLine, styles.signatureLast, { borderColor: branding.primary }]}>
                {print.financeApproval || 'Approved By'}
              </Text>
            </View>
          </View>
        </View>
        <View style={[styles.footer, rowStyle, { borderColor: branding.primary }]} fixed>
          <Text>{loan.loan_number || EMPTY}</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}

export const CorporateLoanPdfDownloadLink = ({ children, fileName = 'liability-voucher.pdf', ...props }) => (
  <PDFDownloadLink document={<CorporateLoanPdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)

export const CorporateLoanPdfPreview = ({ viewerStyle, onLoad, ...props }) => (
  <PDFViewer
    title={props.dictionary?.print?.corporateTitle || 'Liability Voucher'}
    showToolbar
    onLoad={onLoad}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <CorporateLoanPdf {...props} />
  </PDFViewer>
)

export default CorporateLoanPdf
