'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatCurrency, normalizeCurrency, toFiniteNumber } from '@/utils/formatCurrency'
import { formatPaymentMethod } from '@/utils/ledgerDisplay'
import { getPdfBranding } from '@/utils/pdfBranding'
import { getLetterheadPagePadding } from '@/utils/letterheadLayout'

const REGULAR_FONT = 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf'
const BOLD_FONT = 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf'
const LETTERHEAD = '/images/letterhead.png'
const EMPTY = '—'
const RTL = new Set(['fa', 'ps'])
const DATE_LOCALES = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

Font.register({ family: 'Vazirmatn', fonts: [{ src: REGULAR_FONT }, { src: BOLD_FONT, fontWeight: 700 }] })

const styles = StyleSheet.create({
  page: { overflow: 'visible', paddingTop: 0, paddingRight: 36, paddingBottom: 0, paddingLeft: 36, color: '#1e293b', fontSize: 9, lineHeight: 1.35 },
  letterhead: { position: 'absolute', top: 0, left: 0, width: 595.28, height: 841.89, objectFit: 'fill' },
  body: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  title: { fontSize: 15, fontWeight: 700, letterSpacing: 0.65, maxWidth: '78%' },
  status: { borderRadius: 3, paddingHorizontal: 7, paddingVertical: 4, fontSize: 8, fontWeight: 700 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 0.5, borderLeftWidth: 0.5, marginBottom: 12 },
  meta: { width: '25%', minHeight: 34, padding: 5, borderRightWidth: 0.5, borderBottomWidth: 0.5 },
  metaLabel: { color: '#64748b', fontSize: 7.3, fontWeight: 700, textTransform: 'uppercase', marginBottom: 2 },
  metaValue: { fontSize: 8.5, fontWeight: 700 },
  sectionTitle: { fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 5 },
  infoRow: { flexDirection: 'row', marginBottom: 13 },
  infoCard: { width: '50%', minHeight: 100, borderWidth: 0.5, padding: 7 },
  infoFirst: { borderRightWidth: 0 },
  personName: { color: '#0f172a', fontSize: 10, fontWeight: 700, marginBottom: 4 },
  detail: { flexDirection: 'row', paddingBottom: 2, marginBottom: 2, borderBottomWidth: 0.35 },
  detailLabel: { width: '46%', color: '#64748b', fontSize: 7.5 },
  detailValue: { width: '54%', color: '#1e293b', fontSize: 7.7, fontWeight: 700 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5, marginBottom: 12 },
  row: { flexDirection: 'row' },
  headerCell: { padding: 5, borderRightWidth: 0.5, borderBottomWidth: 0.5, fontSize: 7.3, fontWeight: 700, textTransform: 'uppercase' },
  cell: { padding: 5, minHeight: 24, borderRightWidth: 0.5, borderBottomWidth: 0.5, fontSize: 8.2 },
  alternate: { backgroundColor: '#f8fafc' },
  amount: { textAlign: 'right', fontWeight: 700 },
  summaryArea: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12 },
  summary: { width: 220, borderWidth: 0.5, borderRadius: 3, overflow: 'hidden' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 7, paddingVertical: 5, borderBottomWidth: 0.5, borderColor: '#797e85' },
  terms: { borderWidth: 0.5, padding: 7, marginBottom: 12 },
  termsText: { color: '#475569', fontSize: 8.2, lineHeight: 1.45 },
  signatures: { flexDirection: 'row', marginTop: 'auto', paddingTop: 10, borderTopWidth: 0.5 },
  signature: { width: '50%', minHeight: 45 },
  signatureFirst: { paddingRight: 18 },
  signatureLast: { paddingLeft: 18 },
  signatureLine: { borderTopWidth: 0.5, borderColor: '#64748b', paddingTop: 4, color: '#475569', fontSize: 8.2 },
  footer: { position: 'absolute', bottom: 31, left: 0, right: 0, borderTopWidth: 0.5, paddingTop: 5, flexDirection: 'row', justifyContent: 'space-between', color: '#64748b', fontSize: 7.8 }
})

const display = value => (value === null || value === undefined || value === '' ? EMPTY : String(value))

const formatDate = (value, locale) => {
  if (!value) return EMPTY
  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? EMPTY
    : new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, { dateStyle: 'medium' }).format(date)
}

const asset = value => {
  const source = typeof value === 'string' && value.trim() ? value.trim() : LETTERHEAD

  if (!source.startsWith('/')) return source
  const base = (typeof window !== 'undefined' ? window.location.origin : '') || process.env.NEXT_PUBLIC_APP_URL || ''

  return base ? `${base.replace(/\/$/, '')}${source}` : source
}

const Detail = ({ label, value, isRtl, borderColor }) => (
  <View style={[styles.detail, { flexDirection: isRtl ? 'row-reverse' : 'row', borderBottomColor: borderColor }]}>
    <Text style={styles.detailLabel}>{display(label)}</Text>
    <Text style={styles.detailValue}>{display(value)}</Text>
  </View>
)

const StaffLoanPdf = ({ loan, setup = {}, locale = 'en', dictionary = {} }) => {
  const print = dictionary.print || {}
  const fields = dictionary.fields || {}
  const statuses = dictionary.statuses || {}
  const isRtl = RTL.has(locale)
  const rowStyle = { flexDirection: isRtl ? 'row-reverse' : 'row' }
  const bodyStyle = { direction: isRtl ? 'rtl' : 'ltr', fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica', textAlign: isRtl ? 'right' : 'left' }
  const branding = getPdfBranding(setup)
  const currency = normalizeCurrency(loan.currency)
  const employee = loan.staff?.full_name || dictionary.common?.notAvailable || EMPTY
  const repayments = [...(loan.repayments || [])].sort((a, b) => new Date(a.repayment_date) - new Date(b.repayment_date))
  let balance = toFiniteNumber(loan.total_amount)

  const ledger = repayments.map(repayment => {
    balance -= toFiniteNumber(repayment.amount)

    return { ...repayment, balance: Math.max(0, balance) }
  })

  const metadata = [
    [fields.loanNumber || 'Loan Number', loan.loan_number],
    [fields.issueDate || 'Issue Date', formatDate(loan.issue_date, locale)],
    [fields.currency || 'Currency', currency],
    [fields.status || 'Status', statuses[loan.status?.value] || loan.status?.label]
  ]

  const summaryRows = [
    [fields.total || 'Total Amount', formatCurrency(loan.total_amount, locale, currency)],
    [fields.repaid || 'Repaid Amount', formatCurrency(loan.repaid_amount, locale, currency)],
    [fields.remaining || 'Remaining Balance', formatCurrency(loan.remaining_balance, locale, currency)]
  ]

  return (
    <Document title={`${print.staffTitle || 'Staff Loan Voucher'} ${loan.loan_number || ''}`} author={setup.company_name || 'Company'} language={locale}>
      <Page size='A4' orientation='portrait' style={[styles.page, bodyStyle, getLetterheadPagePadding(setup)]}>
        <Image fixed src={asset(setup.letterhead_url || setup.company_letterhead_url)} style={styles.letterhead} />
        <View style={styles.body}>
          <View style={[styles.header, rowStyle]} wrap={false}>
            <Text style={[styles.title, { color: branding.primary }]}>{print.staffTitle || 'STAFF LOAN DISBURSEMENT & RECOVERY VOUCHER'}</Text>
            <Text style={[styles.status, { backgroundColor: branding.secondary, color: '#ffffff' }]}>{display(statuses[loan.status?.value] || loan.status?.label)}</Text>
          </View>
          <View style={[styles.metaGrid, rowStyle, { borderColor: branding.primary }]} wrap={false}>
            {metadata.map(([label, value]) => (
              <View key={label} style={[styles.meta, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]}>
                <Text style={styles.metaLabel}>{display(label)}</Text>
                <Text style={styles.metaValue}>{display(value)}</Text>
              </View>
            ))}
          </View>

          <Text style={[styles.sectionTitle, { color: branding.primary }]}>{print.employeeTerms || 'Employee & Recovery Terms'}</Text>
          <View style={[styles.infoRow, rowStyle]} wrap={false}>
            <View style={[styles.infoCard, styles.infoFirst, { borderColor: branding.primary }]}>
              <Text style={styles.personName}>{display(employee)}</Text>
              <Detail label={fields.staff || 'Staff Member'} value={employee} isRtl={isRtl} borderColor={branding.primary} />
              <Detail label={print.position || 'Position'} value={loan.staff?.position} isRtl={isRtl} borderColor={branding.primary} />
              <Detail label={fields.repaymentStartDate || 'Repayment Start Date'} value={formatDate(loan.repayment_start_date, locale)} isRtl={isRtl} borderColor={branding.primary} />
            </View>
            <View style={[styles.infoCard, { borderColor: branding.primary }]}>
              <Text style={[styles.sectionTitle, { color: branding.primary }]}>{print.financialSummary || 'Financial Summary'}</Text>
              <Detail label={fields.total || 'Total Amount'} value={formatCurrency(loan.total_amount, locale, currency)} isRtl={isRtl} borderColor={branding.primary} />
              <Detail label={fields.monthly || 'Monthly Deduction'} value={formatCurrency(loan.monthly_deduction, locale, currency)} isRtl={isRtl} borderColor={branding.primary} />
              <Detail label={print.payslipDeduction || 'Payslip Auto-Deduction'} value={loan.auto_deduct ? print.authorized || 'Authorized' : print.notAuthorized || 'Not authorized'} isRtl={isRtl} borderColor={branding.primary} />
            </View>
          </View>

          <Text style={[styles.sectionTitle, { color: branding.primary }]}>{print.repaymentHistory || 'Repayment History Ledger'}</Text>
          <View style={[styles.table, { borderColor: branding.primary }]}>
            <View style={[styles.row, rowStyle]}>
              {[
                [print.paymentDate || fields.paymentDate || 'Payment Date', '25%'],
                [print.method || 'Method', '25%'],
                [print.amount || 'Amount', '25%'],
                [print.runningBalance || 'Running Remaining Balance', '25%']
              ].map(([label, width], index) => (
                <Text key={label} style={[styles.headerCell, { width, borderColor: branding.primary, backgroundColor: branding.primaryTint, color: branding.primary }, index > 1 ? styles.amount : null]}>{display(label)}</Text>
              ))}
            </View>
            {ledger.length ? ledger.map((repayment, index) => (
              <View key={repayment.id} style={[styles.row, rowStyle]} wrap={false}>
                <Text style={[styles.cell, index % 2 ? styles.alternate : null, { width: '25%', borderColor: '#cbd5e1' }]}>{formatDate(repayment.repayment_date, locale)}</Text>
                <Text style={[styles.cell, index % 2 ? styles.alternate : null, { width: '25%', borderColor: '#cbd5e1' }]}>{display(formatPaymentMethod(repayment.payment_method || repayment.source))}</Text>
                <Text style={[styles.cell, index % 2 ? styles.alternate : null, styles.amount, { width: '25%', borderColor: '#cbd5e1' }]}>{formatCurrency(repayment.amount, locale, currency)}</Text>
                <Text style={[styles.cell, index % 2 ? styles.alternate : null, styles.amount, { width: '25%', borderColor: '#cbd5e1' }]}>{formatCurrency(repayment.balance, locale, currency)}</Text>
              </View>
            )) : (
              <View style={[styles.row, rowStyle]} wrap={false}>
                <Text style={[styles.cell, { width: '100%', borderColor: '#cbd5e1', textAlign: 'center', color: '#64748b' }]}>{print.noRepayments || 'No repayments recorded.'}</Text>
              </View>
            )}
          </View>

          <View style={[styles.summaryArea, rowStyle]} wrap={false}>
            <View style={[styles.summary, { borderColor: branding.primary }]}>
              {summaryRows.map(([label, value], index) => (
                <View key={label} style={[styles.summaryRow, rowStyle, index === summaryRows.length - 1 ? { backgroundColor: branding.primary, color: '#ffffff', borderBottomWidth: 0 } : null]}>
                  <Text>{label}</Text>
                  <Text style={styles.amount}>{value}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={[styles.terms, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]} wrap={false}>
            <Text style={[styles.sectionTitle, { color: branding.primary }]}>{fields.reason || 'Reason / Notes'}</Text>
            <Text style={styles.termsText}>{`${display(loan.reason)}\n${display(print.acknowledgment)}`}</Text>
          </View>

          <View style={[styles.signatures, rowStyle, { borderColor: branding.primary }]} wrap={false}>
            <View style={[styles.signature, styles.signatureFirst]}><Text style={styles.signatureLine}>{print.employeeSignature || 'Employee Signature'}</Text></View>
            <View style={[styles.signature, styles.signatureLast]}><Text style={styles.signatureLine}>{print.financeApproval || 'Approved By / Finance Director'}</Text></View>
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

export const StaffLoanPdfDownloadLink = ({ children, fileName = 'staff-loan-voucher.pdf', ...props }) => (
  <PDFDownloadLink document={<StaffLoanPdf {...props} />} fileName={fileName}>{children}</PDFDownloadLink>
)

export const StaffLoanPdfPreview = ({ viewerStyle, onLoad, ...props }) => (
  <PDFViewer title={props.dictionary?.print?.staffTitle || 'Staff Loan Voucher'} showToolbar onLoad={onLoad} style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}>
    <StaffLoanPdf {...props} />
  </PDFViewer>
)

export default StaffLoanPdf
