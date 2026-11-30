'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatCurrency, normalizeCurrency, toFiniteNumber } from '@/utils/formatCurrency'
import { getPdfBranding } from '@/utils/pdfBranding'
import { getLetterheadPagePadding } from '@/utils/letterheadLayout'
import { formatDisplayDate } from '@/utils/afghanDate'

const REGULAR_FONT = 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf'
const BOLD_FONT = 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf'
const LETTERHEAD = '/images/letterhead.png'
const EMPTY = '—'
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
    color: '#000000',
    fontSize: 9,
    lineHeight: 1.35
  },
  letterhead: { position: 'absolute', top: 0, left: 0, width: 595.28, height: 841.89, objectFit: 'fill' },
  body: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  titleGroup: { flexDirection: 'row', alignItems: 'center' },
  title: { fontSize: 15, fontWeight: 700, letterSpacing: 0.7 },
  headerDates: { width: '35%' },
  localDate: { fontSize: 8.3, textAlign: 'right', marginBottom: 2 },
  englishDate: { fontSize: 8.3, textAlign: 'right' },
  sectionTitle: { fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 5 },
  employeeGrid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 0.5, borderLeftWidth: 0.5, marginBottom: 13 },
  employeeCell: { width: '33.333%', minHeight: 38, padding: 5, borderRightWidth: 0.5, borderBottomWidth: 0.5 },
  employeeLabel: { color: '#000000', fontSize: 7.3, fontWeight: 700, textTransform: 'uppercase', marginBottom: 2 },
  employeeValue: { color: '#000000', fontSize: 8.5, fontWeight: 700 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5, marginBottom: 12 },
  row: { flexDirection: 'row' },
  headerCell: {
    padding: 5,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    fontSize: 7.3,
    fontWeight: 700,
    textTransform: 'uppercase'
  },
  cell: { padding: 5, minHeight: 24, borderRightWidth: 0.5, borderBottomWidth: 0.5, fontSize: 8.2 },
  alternate: { backgroundColor: '#ffffff' },
  amount: { textAlign: 'right', fontWeight: 700 },
  summaryArea: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12 },
  summary: { width: 220, borderWidth: 0.5, borderRadius: 3, overflow: 'hidden' },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderBottomWidth: 0.5,
    borderColor: '#797e85'
  },
  signatures: { flexDirection: 'row', marginTop: 'auto', paddingTop: 14 },
  signature: { width: '33.333%', minHeight: 50, paddingHorizontal: 10 },
  signatureLine: { borderTopWidth: 0.5, borderColor: '#000000', paddingTop: 4, color: '#000000', fontSize: 8.2 },
  footer: {
    position: 'absolute',
    bottom: 31,
    left: 0,
    right: 0,
    borderTopWidth: 0.5,
    paddingTop: 5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    color: '#000000',
    fontSize: 7.8
  }
})

const display = value => (value === null || value === undefined || value === '' ? EMPTY : String(value))

const formatDate = (value, locale, pending) => {
  if (!value) return pending || EMPTY
  const parsed = new Date(value)

  return Number.isNaN(parsed.getTime())
    ? pending || EMPTY
    : new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, { dateStyle: 'medium' }).format(parsed)
}

const formatPayrollMonth = (month, locale) => {
  if (!/^\d{4}-\d{2}$/.test(month || '')) return EMPTY

  const [year, monthNumber] = month.split('-').map(Number)

  return new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1)))
}

const asset = value => {
  const source = typeof value === 'string' && value.trim() ? value.trim() : LETTERHEAD

  if (!source.startsWith('/')) return source
  const base = (typeof window !== 'undefined' ? window.location.origin : '') || process.env.NEXT_PUBLIC_APP_URL || ''

  return base ? `${base.replace(/\/$/, '')}${source}` : source
}

const SalaryPayslipPdf = ({ salary, company = {}, locale = 'en', dictionary = {} }) => {
  const print = dictionary.payslip?.print || {}
  const fields = dictionary.fields || {}
  const branding = getPdfBranding(company)
  const isRtl = RTL.has(locale)
  const isOfficial = ['FINALIZED', 'PAID'].includes(salary.status)
  const isProvisional = !isOfficial
  const isManual = salary.payroll_source === 'MANUAL'
  const rowStyle = { flexDirection: isRtl ? 'row-reverse' : 'row' }

  const bodyStyle = {
    direction: isRtl ? 'rtl' : 'ltr',
    fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica',
    textAlign: isRtl ? 'right' : 'left'
  }

  const currency = normalizeCurrency(salary.currency)
  const baseCurrency = normalizeCurrency(company.currency_code)
  const processor = salary.processed_by?.full_name || salary.processor_identity?.full_name || EMPTY
  const paymentDate = salary.payment_date || null
  const documentDate = paymentDate || salary.created_at
  const paymentLabel = formatDate(paymentDate, locale, print.pending)
  const payrollPeriod = formatPayrollMonth(salary.timesheet_month, locale)
  const exchangeRate = toFiniteNumber(salary.exchange_rate).toFixed(4)

  const rows = [
    [isManual ? print.manualAmount || 'Manual settlement amount' : print.baseSalary, print.base, salary.base_salary],
    [print.earnedSalary, print.earning, salary.earned_salary],
    [print.bonus, print.earning, salary.bonus_amount],
    [print.commission, print.earning, salary.commission_amount],
    [
      `${print.unpaidLeaveDeduction} (${salary.unpaid_leave_days || 0} ${print.days || 'days'})`,
      print.deduction,
      salary.unpaid_leave_deduction
    ],
    [print.loanDeduction, print.deduction, salary.loan_deduction]
  ]

  const showEquivalent = currency !== baseCurrency || toFiniteNumber(salary.amount_base) > 0

  const employeeInformation = [
    [print.staffMember || 'Staff Member', salary.staff?.full_name],
    [print.position || 'Position / Role', salary.staff?.position],
    [fields.phone || 'Phone', salary.staff?.phone],
    [print.payPeriod || 'Payroll Period', payrollPeriod],
    [print.exchangeRate || 'Exchange Rate', exchangeRate],
    [print.totalDays || 'Paid Working Days', salary.total_month_days],
    [print.daysWorked || 'Days Worked', salary.worked_days],
    [print.offDays || 'Off Days / Leave', salary.off_days],
    [print.unpaidLeaveDays || 'Unpaid Leave Days', salary.unpaid_leave_days]
  ]

  return (
    <Document
      title={`${isProvisional ? print.provisionalTitle || 'Provisional Payroll' : isManual ? print.manualTitle || 'Staff Payslip' : print.title || 'Salary Payslip'} ${salary.timesheet_month || ''}`}
      author={company.company_name || 'Company'}
      language={locale}
    >
      <Page size='A4' orientation='portrait' style={[styles.page, bodyStyle, getLetterheadPagePadding(company)]}>
        <Image fixed src={asset(company.letterhead_url || company.company_letterhead_url)} style={styles.letterhead} />
        {false && isProvisional && (
          <Text fixed style={[styles.watermark, { direction: isRtl ? 'rtl' : 'ltr' }]}>
            {print.provisionalWatermark || 'PROVISIONAL — NOT AN OFFICIAL PAYSLIP'}
          </Text>
        )}
        <View style={styles.body}>
          <View style={[styles.header, rowStyle]} wrap={false}>
            <View style={[styles.titleGroup, rowStyle]}>
              <Text style={[styles.title, { color: branding.primary }]}>
                {isProvisional
                  ? print.provisionalTitle || 'PROVISIONAL PAYROLL'
                  : isManual
                    ? print.manualTitle || 'STAFF PAYSLIP'
                    : print.title || 'OFFICIAL SALARY PAYSLIP'}
              </Text>
            </View>
            <View style={styles.headerDates}>
              <Text style={[styles.localDate, { fontFamily: 'Vazirmatn', direction: 'rtl' }]}>
                {formatDisplayDate(documentDate, 'fa', { dateStyle: 'long' })}
              </Text>
              <Text style={styles.englishDate}>{formatDisplayDate(documentDate, 'en', { dateStyle: 'long' })}</Text>
            </View>
          </View>
          <Text style={[styles.sectionTitle, { color: branding.primary }]}>
            {print.employeeInformation || 'Employee Information'}
          </Text>
          <View style={[styles.employeeGrid, rowStyle, { borderColor: branding.primary }]}>
            {employeeInformation.map(([label, value]) => (
              <View
                key={label}
                style={[styles.employeeCell, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]}
              >
                <Text style={styles.employeeLabel}>{display(label)}</Text>
                <Text style={styles.employeeValue}>{display(value)}</Text>
              </View>
            ))}
          </View>
          <Text style={[styles.sectionTitle, { color: branding.primary }]}>
            {print.salaryBreakdown || 'Salary Breakdown'}
          </Text>
          <View style={[styles.table, { borderColor: branding.primary }]}>
            <View style={[styles.row, rowStyle]}>
              {[
                [print.description, '48%'],
                [print.type, '22%'],
                [print.amount, '30%']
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
                    index === 2 ? styles.amount : null
                  ]}
                >
                  {display(label)}
                </Text>
              ))}
            </View>
            {rows.map(([description, type, amount], index) => (
              <View key={description} style={[styles.row, rowStyle]} wrap={false}>
                <Text
                  style={[
                    styles.cell,
                    index % 2 ? styles.alternate : null,
                    { width: '48%', borderColor: branding.primary }
                  ]}
                >
                  {display(description)}
                </Text>
                <Text
                  style={[
                    styles.cell,
                    index % 2 ? styles.alternate : null,
                    { width: '22%', borderColor: branding.primary }
                  ]}
                >
                  {display(type)}
                </Text>
                <Text
                  style={[
                    styles.cell,
                    index % 2 ? styles.alternate : null,
                    { width: '30%', borderColor: branding.primary },
                    styles.amount
                  ]}
                >
                  {type === print.deduction ? '− ' : ''}
                  {formatCurrency(amount, locale, currency)}
                </Text>
              </View>
            ))}
          </View>
          <View style={[styles.summaryArea, rowStyle]} wrap={false}>
            <View style={[styles.summary, { borderColor: branding.primary }]}>
              {showEquivalent && (
                <View style={[styles.summaryRow, rowStyle]}>
                  <Text>{print.equivalent || 'Equivalent'}</Text>
                  <Text style={styles.amount}>{formatCurrency(salary.amount_base, locale, baseCurrency)}</Text>
                </View>
              )}
              <View
                style={[
                  styles.summaryRow,
                  rowStyle,
                  { backgroundColor: branding.primary, color: '#ffffff', borderBottomWidth: 0 }
                ]}
              >
                <Text>{print.totalNetPayable || 'TOTAL NET PAYABLE'}</Text>
                <Text style={styles.amount}>{formatCurrency(salary.payable_amount, locale, currency)}</Text>
              </View>
            </View>
          </View>
          {false && (
            <View
              style={[styles.terms, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]}
              wrap={false}
            >
              <Text style={[styles.sectionTitle, { color: branding.primary }]}>
                {print.transactionDetails || 'Payment Details'}
              </Text>
              <Text
                style={styles.termsText}
              >{`${print.paymentDate || 'Payment Date'}: ${paymentLabel} · ${fields.processor || 'Processing Officer'}: ${processor} · ${print.exchangeRate || 'Exchange Rate'}: ${display(salary.exchange_rate)}`}</Text>
            </View>
          )}
          <View style={[styles.signatures, rowStyle]} wrap={false}>
            <View style={styles.signature}>
              <Text style={styles.signatureLine}>{print.employeeSignature || 'Employee Signature'}</Text>
            </View>
            <View style={styles.signature}>
              <Text style={styles.signatureLine}>{print.financeSignature || 'Finance Signature'}</Text>
            </View>
            <View style={styles.signature}>
              <Text style={styles.signatureLine}>{print.approvedBy || 'Approved By'}</Text>
            </View>
          </View>
        </View>
        <View style={[styles.footer, rowStyle, { borderColor: branding.primary }]} fixed>
          <Text>{print.confidentiality || 'Confidential & Proprietary'}</Text>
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

export const SalaryPayslipPdfDownloadLink = ({ children, fileName = 'salary-payslip.pdf', ...props }) => (
  <PDFDownloadLink document={<SalaryPayslipPdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)

export const SalaryPayslipPdfPreview = ({ viewerStyle, onLoad, ...props }) => (
  <PDFViewer
    title={
      !['FINALIZED', 'PAID'].includes(props.salary?.status)
        ? props.dictionary?.payslip?.print?.provisionalTitle || 'Provisional Payroll'
        : props.dictionary?.payslip?.print?.title || 'Salary Payslip'
    }
    showToolbar
    onLoad={onLoad}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <SalaryPayslipPdf {...props} />
  </PDFViewer>
)

export default SalaryPayslipPdf
