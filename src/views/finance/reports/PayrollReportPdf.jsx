'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatCurrency, normalizeCurrency, toFiniteNumber } from '@/utils/formatCurrency'
import { formatAfghanDateTime, formatAfghanMonthYear, formatDisplayDate } from '@/utils/afghanDate'
import { getPdfBranding } from '@/utils/pdfBranding'

const RTL_LOCALES = new Set(['fa', 'ps'])
const EMPTY_VALUE = '—'

Font.register({
  family: 'Vazirmatn',
  fonts: [
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf' },
    {
      src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf',
      fontWeight: 700
    }
  ]
})

const colors = { ink: '#0f172a', muted: '#475569', border: '#334155', soft: '#f8fafc', accent: '#e2e8f0' }

const styles = StyleSheet.create({
  page: { position: 'relative', color: colors.ink, fontFamily: 'Helvetica', fontSize: 9, lineHeight: 1.3 },
  layoutRoot: { flex: 1 },
  firstPageContent: { flex: 1, paddingTop: 70 },
  continuationPageContent: { flex: 1, paddingTop: 100 },
  body: { flex: 1, paddingTop: 78, paddingHorizontal: 28, paddingBottom: 48 },
  repeatingHeader: {
    position: 'absolute',
    top: 28,
    left: 28,
    right: 28,
    minHeight: 28,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.border,
    paddingBottom: 5
  },
  brandHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  brandBlock: { width: '35%', display: 'flex' },
  headerTitleBlock: { width: '60%' },
  companyLogo: { width: 92, height: 60, objectFit: 'contain', marginBottom: 1 },
  documentTitle: { fontSize: 12, fontWeight: 700, letterSpacing: 0.4 },
  headerDate: { color: colors.muted, fontSize: 7.5, marginTop: 3 },
  headerPage: { color: colors.muted, fontSize: 7, marginTop: 1 },
  footer: { position: 'absolute', bottom: 18, left: 28, right: 28 },
  footerPage: { color: colors.muted, fontSize: 7.5 },
  metadata: { flexDirection: 'row', borderWidth: 0.5, borderColor: colors.border, marginBottom: 8 },
  metadataCell: { width: '33.333%', minHeight: 31, padding: 4, borderRightWidth: 0.5, borderRightColor: colors.border },
  metadataCellLast: { width: '33.333%', minHeight: 31, padding: 4 },
  label: { color: colors.muted, fontSize: 7.3, fontWeight: 700, marginBottom: 1.5, textTransform: 'uppercase' },
  value: { fontSize: 8.5, fontWeight: 700 },
  metrics: { flexDirection: 'row', marginBottom: 10 },
  metric: { width: '25%', padding: 5, backgroundColor: colors.soft, borderWidth: 0.5, borderColor: colors.border },
  metricLabel: { color: colors.muted, fontSize: 7.2, fontWeight: 700, textAlign: 'center', textTransform: 'uppercase' },
  metricValue: { fontSize: 10.5, fontWeight: 700, textAlign: 'center', marginTop: 2 },
  metricNote: { color: colors.muted, fontSize: 7.2, textAlign: 'center', marginTop: 1 },
  sectionTitle: { fontSize: 9.5, fontWeight: 700, marginBottom: 4 },
  table: { borderTopWidth: 0.5, borderColor: colors.border },
  row: { flexDirection: 'row', minHeight: 19 },
  headerRow: { flexDirection: 'row', minHeight: 22, backgroundColor: colors.accent },
  alternateRow: { backgroundColor: colors.soft },
  cell: {
    padding: 3,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: colors.border,
    justifyContent: 'center'
  },
  headerText: { fontSize: 7.2, fontWeight: 700 },
  cellText: { fontSize: 7.8 },
  netPayout: { fontSize: 7.8, fontWeight: 700 },
  totalText: { fontSize: 8, fontWeight: 700 },
  empty: { width: '100%', padding: 10, borderRightWidth: 0.5, borderBottomWidth: 0.5, borderColor: colors.border },
  signatures: { marginTop: 'auto', paddingTop: 7, borderTopWidth: 0.5, borderTopColor: colors.muted },
  signatureRow: { flexDirection: 'row', width: '100%' },
  signatureColumn: { width: '33.333%', minHeight: 46, paddingRight: 10, justifyContent: 'space-between' },
  signatureColumnMiddle: { width: '33.333%', minHeight: 46, paddingHorizontal: 10, justifyContent: 'space-between' },
  signatureColumnLast: { width: '33.333%', minHeight: 46, paddingLeft: 10, justifyContent: 'space-between' },
  signatureLabel: { fontSize: 8.5, fontWeight: 700 },
  signatureLine: {
    borderTopWidth: 0.5,
    borderTopColor: colors.muted,
    paddingTop: 3,
    fontSize: 7.5,
    color: colors.muted
  },
  continuationTableHeader: {
    position: 'absolute',
    top: 70,
    left: 28,
    right: 28,
    flexDirection: 'row',
    minHeight: 22,
    backgroundColor: colors.accent,
    borderTopWidth: 0.5,
    borderColor: colors.border
  }
})

const resolveAssetUrl = value => {
  if (!value || typeof value !== 'string') return null
  if (/^(?:https?:|data:|blob:)/i.test(value)) return value
  if (!value.startsWith('/')) return value

  const baseUrl = (typeof window !== 'undefined' ? window.location.origin : '') || process.env.NEXT_PUBLIC_APP_URL || ''

  return baseUrl ? `${baseUrl.replace(/\/$/, '')}${value}` : value
}

const formatDate = (value, locale, options = { dateStyle: 'medium' }) => {
  return formatDisplayDate(value, locale, options)
}

const formatDateTime = (value, locale) => {
  return formatAfghanDateTime(value, locale)
}

const textStyle = (isRtl, extra) => [
  {
    direction: isRtl ? 'rtl' : 'ltr',
    fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica',
    textAlign: isRtl ? 'right' : 'left'
  },
  extra
]

const totalFor = (rows, ...keys) =>
  rows.reduce((total, row) => total + toFiniteNumber(keys.map(key => row?.[key]).find(value => value !== undefined)), 0)

export default function PayrollReportPdf({
  rows = [],
  setup = {},
  locale = 'en',
  dictionary,
  startDate,
  endDate,
  generatedAt,
  displayCurrency,
  onRender
}) {
  const isRtl = RTL_LOCALES.has(locale)
  const direction = isRtl ? 'row-reverse' : 'row'
  const currency = normalizeCurrency(displayCurrency || setup.currency_code)
  const safeRows = Array.isArray(rows) ? rows.filter(Boolean) : []
  const branding = getPdfBranding(setup)
  const companyLogo = branding.logoUrl
  const report = dictionary || {}
  const table = report.table || {}
  const print = report.print || {}
  const pdf = print.pdf || report.pdf || {}
  const totalBaseSalary = totalFor(safeRows, 'base_salary')
  const totalBonuses = totalFor(safeRows, 'bonus', 'allowances')
  const totalDeductions = totalFor(safeRows, 'deductions')
  const totalNetPayout = totalFor(safeRows, 'net_paid', 'net_payout')

  const totalPaidCash = safeRows
    .filter(row => row.status === 'PAID')
    .reduce((total, row) => total + toFiniteNumber(row.net_paid ?? row.net_payout), 0)

  const totalPendingLiability = safeRows
    .filter(row => ['DRAFT', 'FINALIZED'].includes(row.status))
    .reduce((total, row) => total + toFiniteNumber(row.net_paid ?? row.net_payout), 0)

  const money = amount => formatCurrency(amount, locale, currency)

  const columns = [
    {
      width: '25%',
      label: `${table.staffName || 'Staff Member'} & ${table.designation || 'Designation'}`,
      value: row =>
        `${row.staff_name || EMPTY_VALUE}${row.designation || row.position ? `\n${row.designation || row.position}` : ''}`
    },
    {
      width: '10%',
      label: table.month || table.period || 'Period',
      value: row => formatAfghanMonthYear(row.month || row.period, locale)
    },
    { width: '13%', label: table.baseSalary || 'Base Salary', value: row => money(row.base_salary) },
    {
      width: '11%',
      label: table.bonuses || table.allowances || 'Bonuses',
      value: row => money(row.bonus ?? row.allowances)
    },
    { width: '11%', label: table.deductions || 'Deductions', value: row => money(row.deductions) },
    {
      width: '15%',
      label: table.netPaid || table.netPayout || 'Net Payout',
      value: row => money(row.net_paid ?? row.net_payout),
      net: true
    },
    {
      width: '15%',
      label: table.paymentStatus || 'Status',
      value: row => report.status?.[row.status] || row.status || EMPTY_VALUE
    }
  ]

  const headerTitle = report.tabs?.payroll?.label || report.tabs?.salary?.label || 'Payroll & Financials Report'

  const Header = () => (
    <View
      fixed
      style={[
        styles.repeatingHeader,
        {
          flexDirection: direction,
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          borderBottomColor: branding.primary
        }
      ]}
    >
      <View style={[styles.brandBlock, { alignItems: isRtl ? 'flex-end' : 'flex-start' }]}>
        {companyLogo ? <Image src={companyLogo} style={styles.companyLogo} /> : null}
      </View>
      <View style={styles.headerTitleBlock}>
        <Text
          style={textStyle(isRtl, [
            styles.documentTitle,
            { textAlign: isRtl ? 'left' : 'right', color: branding.primary }
          ])}
        >
          {headerTitle}
        </Text>
        <Text style={textStyle(isRtl, [styles.headerDate, { textAlign: isRtl ? 'left' : 'right' }])}>
          {`${print.reportPeriod || 'Filter Date Range'}: ${formatDate(startDate, locale)} - ${formatDate(endDate, locale)}`}
        </Text>
      </View>
    </View>
  )

  const Footer = () => (
    <View fixed style={[styles.footer, { flexDirection: direction }]}>
      <Text
        style={textStyle(isRtl, [styles.footerPage, { textAlign: isRtl ? 'left' : 'right' }])}
        render={({ pageNumber, totalPages }) =>
          `${print.page || 'Page'} ${pageNumber} ${print.of || 'of'} ${totalPages}`
        }
      />
    </View>
  )

  const TableHeader = ({ style }) => (
    <View
      style={[
        style,
        { flexDirection: direction, backgroundColor: branding.primaryTint, borderColor: branding.primary }
      ]}
    >
      {columns.map(column => (
        <View key={column.label} style={[styles.cell, { width: column.width }]}>
          <Text style={textStyle(isRtl, styles.headerText)}>{column.label}</Text>
        </View>
      ))}
    </View>
  )

  const metadata = [
    [
      report.filters?.dateRange || print.reportPeriod || 'Filter Date Range',
      `${formatDate(startDate, locale)} - ${formatDate(endDate, locale)}`
    ],
    [print.generated || 'Generated Date & Time', formatDateTime(generatedAt, locale)],
    [pdf.totalRecords || 'Total Records', safeRows.length]
  ]

  const metrics = [
    [
      report.kpis?.baseSalary || 'Total Base Salary',
      money(totalBaseSalary),
      `${safeRows.length} record${safeRows.length === 1 ? '' : 's'}`
    ],
    [table.bonuses || table.allowances || 'Total Bonuses', money(totalBonuses)],
    [table.deductions || 'Total Deductions', money(totalDeductions)],
    [report.kpis?.paidCash || 'Paid Cash', money(totalPaidCash)],
    [report.kpis?.pendingLiability || 'Pending Payroll Liability', money(totalPendingLiability)]
  ]

  return (
    <Document
      title={report.tabs?.payroll?.label || 'Payroll & Financials Report'}
      language={locale}
      onRender={onRender}
    >
      <Page size='A4' orientation='landscape' style={styles.page}>
        <Header />
        <View style={styles.body}>
          {false && (
            <View
              style={[styles.metadata, { flexDirection: direction, borderColor: branding.primary, display: 'none' }]}
              wrap={false}
            >
              {metadata.map(([label, value], index) => (
                <View
                  key={label}
                  style={[
                    index === metadata.length - 1 ? styles.metadataCellLast : styles.metadataCell,
                    { backgroundColor: branding.primaryTint, borderColor: branding.primary }
                  ]}
                >
                  <Text style={textStyle(isRtl, styles.label)}>{label}</Text>
                  <Text style={textStyle(isRtl, styles.value)}>{String(value)}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={[styles.metrics, { flexDirection: direction }]} wrap={false}>
            {metrics.map(([label, value, note]) => (
              <View
                key={label}
                style={[
                  styles.metric,
                  {
                    width: `${100 / metrics.length}%`,
                    backgroundColor: branding.secondaryTint,
                    borderColor: branding.primary
                  }
                ]}
              >
                <Text style={textStyle(isRtl, styles.metricLabel)}>{label}</Text>
                <Text style={textStyle(isRtl, styles.metricValue)}>{value}</Text>
                {note ? <Text style={textStyle(isRtl, styles.metricNote)}>{note}</Text> : null}
              </View>
            ))}
          </View>

          <Text style={textStyle(isRtl, [styles.sectionTitle, { color: branding.primary }])}>
            {report.tabs?.payroll?.tableTitle || report.tabs?.salary?.tableTitle || 'Payroll Financial Register'}
          </Text>
          <View style={[styles.table, { borderColor: branding.primary }]}>
            <TableHeader style={styles.headerRow} />
            {safeRows.length ? (
              safeRows.map((row, index) => (
                <View
                  key={row.id || `${row.staff_name}-${row.month || row.period}-${index}`}
                  style={[styles.row, { flexDirection: direction }, index % 2 ? styles.alternateRow : null]}
                  wrap={false}
                >
                  {columns.map(column => (
                    <View key={column.label} style={[styles.cell, { width: column.width }]}>
                      <Text style={textStyle(isRtl, column.net ? styles.netPayout : styles.cellText)}>
                        {column.value(row)}
                      </Text>
                    </View>
                  ))}
                </View>
              ))
            ) : (
              <View style={styles.row}>
                <Text style={textStyle(isRtl, styles.empty)}>
                  {report.empty?.description || print.noRecords || 'No payroll records for the selected report period.'}
                </Text>
              </View>
            )}
            <View style={[styles.row, styles.alternateRow, { flexDirection: direction }]} wrap={false}>
              <View style={[styles.cell, { width: '35%' }]}>
                <Text style={textStyle(isRtl, styles.totalText)}>{pdf.total || 'Total'}</Text>
              </View>
              <View style={[styles.cell, { width: '13%' }]}>
                <Text style={textStyle(isRtl, styles.totalText)}>{money(totalBaseSalary)}</Text>
              </View>
              <View style={[styles.cell, { width: '11%' }]}>
                <Text style={textStyle(isRtl, styles.totalText)}>{money(totalBonuses)}</Text>
              </View>
              <View style={[styles.cell, { width: '11%' }]}>
                <Text style={textStyle(isRtl, styles.totalText)}>{money(totalDeductions)}</Text>
              </View>
              <View style={[styles.cell, { width: '15%' }]}>
                <Text style={textStyle(isRtl, styles.totalText)}>{money(totalNetPayout)}</Text>
              </View>
              <View style={[styles.cell, { width: '15%' }]}>
                <Text style={textStyle(isRtl, styles.totalText)} />
              </View>
            </View>
          </View>

          <View style={styles.signatures} wrap={false}>
            <View style={[styles.signatureRow, { flexDirection: direction }]}>
              <View style={styles.signatureColumn}>
                <Text style={textStyle(isRtl, styles.signatureLabel)}>
                  {pdf.preparedByHrAdmin || 'Prepared By (HR/Payroll Admin)'}
                </Text>
                <Text style={textStyle(isRtl, styles.signatureLine)}>{pdf.signatureDate || 'Signature / Date'}</Text>
              </View>
              <View style={styles.signatureColumnMiddle}>
                <Text style={textStyle(isRtl, styles.signatureLabel)}>
                  {pdf.reviewedByHrManager || 'Reviewed By (Finance Manager)'}
                </Text>
                <Text style={textStyle(isRtl, styles.signatureLine)}>{pdf.signatureDate || 'Signature / Date'}</Text>
              </View>
              <View style={styles.signatureColumnLast}>
                <Text style={textStyle(isRtl, styles.signatureLabel)}>
                  {pdf.approvedByManagement || 'Approved By (Management / Authorized Signatory)'}
                </Text>
                <Text style={textStyle(isRtl, styles.signatureLine)}>{pdf.signatureDate || 'Signature / Date'}</Text>
              </View>
            </View>
          </View>
        </View>
        <Footer />
      </Page>
    </Document>
  )
}

export const PayrollReportPdfPreview = ({ viewerStyle, onLoad, ...props }) => (
  <PDFViewer
    title='Payroll & Financials Report'
    showToolbar
    onLoad={onLoad}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <PayrollReportPdf {...props} onRender={onLoad} />
  </PDFViewer>
)

export const PayrollReportPdfDownloadLink = ({ children, fileName = 'payroll-financials-report.pdf', ...props }) => (
  <PDFDownloadLink document={<PayrollReportPdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)
