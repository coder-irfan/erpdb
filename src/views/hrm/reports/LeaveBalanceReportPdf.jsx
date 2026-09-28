'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { getPdfBranding } from '@/utils/pdfBranding'

const RTL_LOCALES = new Set(['fa', 'ps'])
const DATE_LOCALES = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }
const EMPTY_VALUE = '—'

Font.register({
  family: 'Vazirmatn',
  fonts: [
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf' },
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf', fontWeight: 700 }
  ]
})

const colors = { ink: '#0f172a', muted: '#475569', border: '#334155', soft: '#f8fafc', accent: '#e2e8f0' }

const styles = StyleSheet.create({
  page: { position: 'relative', color: colors.ink, fontFamily: 'Helvetica', fontSize: 8, lineHeight: 1.3 },
  layoutRoot: { flex: 1 },
  firstPageContent: { flex: 1, paddingTop: 70 },
  continuationPageContent: { flex: 1, paddingTop: 100 },
  body: { flex: 1, paddingHorizontal: 28, paddingBottom: 48 },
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
  brandHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  brandBlock: { width: '35%' },
  headerTitleBlock: { width: '60%' },
  companyLogo: { width: 42, height: 20, objectFit: 'contain', marginBottom: 1 },
  companyName: { fontSize: 8.5, fontWeight: 700, letterSpacing: 0.3 },
  documentTitle: { fontSize: 11, fontWeight: 700, letterSpacing: 0.4 },
  headerPage: { color: colors.muted, fontSize: 6.5, marginTop: 1 },
  metadata: { flexDirection: 'row', borderWidth: 0.5, borderColor: colors.border, marginBottom: 8 },
  metadataCell: { width: '25%', minHeight: 31, padding: 4, borderRightWidth: 0.5, borderRightColor: colors.border },
  metadataCellLast: { width: '25%', minHeight: 31, padding: 4 },
  label: { color: colors.muted, fontSize: 6.3, fontWeight: 700, marginBottom: 1.5, textTransform: 'uppercase' },
  value: { fontSize: 7.5, fontWeight: 700 },
  metrics: { flexDirection: 'row', marginBottom: 10 },
  metric: { width: '25%', padding: 5, backgroundColor: colors.soft, borderWidth: 0.5, borderColor: colors.border },
  metricLabel: { color: colors.muted, fontSize: 6.2, fontWeight: 700, textAlign: 'center', textTransform: 'uppercase' },
  metricValue: { fontSize: 9.5, fontWeight: 700, textAlign: 'center', marginTop: 2 },
  sectionTitle: { fontSize: 8.5, fontWeight: 700, marginBottom: 4 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: colors.border },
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
  headerText: { fontSize: 6.2, fontWeight: 700 },
  cellText: { fontSize: 6.8 },
  totalText: { fontSize: 7, fontWeight: 700 },
  empty: { width: '100%', padding: 10, borderRightWidth: 0.5, borderBottomWidth: 0.5, borderColor: colors.border },
  signatures: { marginTop: 'auto', paddingTop: 7, borderTopWidth: 0.5, borderTopColor: colors.muted },
  signatureRow: { flexDirection: 'row', width: '100%' },
  signatureColumn: { width: '33.333%', minHeight: 46, paddingRight: 10, justifyContent: 'space-between' },
  signatureColumnMiddle: { width: '33.333%', minHeight: 46, paddingHorizontal: 10, justifyContent: 'space-between' },
  signatureColumnLast: { width: '33.333%', minHeight: 46, paddingLeft: 10, justifyContent: 'space-between' },
  signatureLabel: { fontSize: 7.5, fontWeight: 700 },
  signatureLine: {
    borderTopWidth: 0.5,
    borderTopColor: colors.muted,
    paddingTop: 3,
    fontSize: 6.5,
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
    borderLeftWidth: 0.5,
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

const formatDate = (value, locale) => {
  if (!value) return EMPTY_VALUE

  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00.000Z` : value
  const date = new Date(normalized)

  return Number.isNaN(date.getTime())
    ? EMPTY_VALUE
    : new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, { dateStyle: 'medium', timeZone: 'UTC' }).format(
        date
      )
}

const formatDateTime = (value, locale) => {
  if (!value) return EMPTY_VALUE

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? EMPTY_VALUE
    : new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, {
        dateStyle: 'medium',
        timeStyle: 'short'
      }).format(date)
}

const textStyle = (isRtl, extra) => [
  {
    direction: isRtl ? 'rtl' : 'ltr',
    fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica',
    textAlign: isRtl ? 'right' : 'left'
  },
  extra
]

const totalFor = (rows, key) => rows.reduce((total, row) => total + Number(row?.[key] || 0), 0)
const leaveBreakdown = row => row.leave_types?.map(item => `${item.name}: ${item.days}`).join(', ') || EMPTY_VALUE

export default function LeaveBalanceReportPdf({
  rows = [],
  summary = {},
  setup = {},
  locale = 'en',
  dictionary,
  startDate,
  endDate,
  selectedStaff,
  generatedAt
}) {
  const isRtl = RTL_LOCALES.has(locale)
  const direction = isRtl ? 'row-reverse' : 'row'
  const safeRows = Array.isArray(rows) ? rows.filter(Boolean) : []
  const report = dictionary || {}
  const table = report.table || {}
  const print = report.print || {}
  const pdf = print.pdf || report.pdf || {}
  const branding = getPdfBranding(setup)
  const companyLogo = branding.logoUrl
  const companyName = setup.company_name || 'Company'

  const columns = [
    { width: '22%', label: table.staff || 'Staff Member', value: row => row.staff_name || EMPTY_VALUE },
    { width: '15%', label: table.position || 'Designation', value: row => row.position || EMPTY_VALUE },
    { width: '11%', label: table.approvedDays || 'Approved Days', value: row => row.approved_days || 0 },
    { width: '10%', label: table.pending || 'Pending', value: row => row.pending_requests || 0 },
    { width: '22%', label: table.leaveBreakdown || 'Leave Breakdown', value: leaveBreakdown },
    { width: '10%', label: table.allowance || 'Allowance', value: row => row.allowance_days || 0 },
    { width: '10%', label: table.remaining || 'Remaining', value: row => row.remaining_days || 0 }
  ]

  const headerTitle = report.tabs?.leaves?.label || 'LEAVE BALANCES REPORT'

  const Header = ({ pageNumber, totalPages }) => (
    <View style={[styles.repeatingHeader, { flexDirection: direction, borderBottomColor: branding.primary }]}>
      <View style={styles.brandBlock}>
        {companyLogo ? <Image src={companyLogo} style={styles.companyLogo} /> : null}
        <Text style={textStyle(isRtl, [styles.companyName, { color: branding.primary }])}>{companyName}</Text>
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
        <Text style={textStyle(isRtl, [styles.headerPage, { textAlign: isRtl ? 'left' : 'right' }])}>
          {`${print.page || 'Page'} ${pageNumber} ${print.of || 'of'} ${totalPages}`}
        </Text>
      </View>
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

  const reportLayout = ({ children, pageNumber, totalPages }) => (
    <View style={styles.layoutRoot}>
      <Header pageNumber={pageNumber} totalPages={totalPages} />
      {pageNumber > 1 ? <TableHeader style={styles.continuationTableHeader} /> : null}
      <View style={pageNumber > 1 ? styles.continuationPageContent : styles.firstPageContent}>{children}</View>
    </View>
  )

  const metadata = [
    [
      report.filters?.dateRange || 'Filter Date Range',
      `${formatDate(startDate, locale)} - ${formatDate(endDate, locale)}`
    ],
    [report.filters?.staff || 'Staff', selectedStaff?.full_name || report.filters?.allStaff || 'All Staff'],
    [print.generated || 'Generated Date & Time', formatDateTime(generatedAt, locale)],
    [pdf.totalRecords || 'Total Records', safeRows.length]
  ]

  const metrics = [
    [report.kpis?.approvedLeaveDays || 'Approved Leave Days', summary.total_leaves_taken || 0],
    [report.kpis?.pendingRequests || 'Pending Requests', summary.pending_requests_count || 0],
    [report.kpis?.leaveTypesUsed || 'Leave Types Used', summary.leave_types_used || 0],
    [pdf.totalStaff || 'Total Staff', safeRows.length]
  ]

  return (
    <Document title={report.tabs?.leaves?.label || 'Leave Balances Report'} author={companyName} language={locale}>
      <Page size='A4' orientation='landscape' style={styles.page} layout={reportLayout}>
        <View style={styles.body}>
          <View style={[styles.metadata, { flexDirection: direction, borderColor: branding.primary }]} wrap={false}>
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

          <View style={[styles.metrics, { flexDirection: direction }]} wrap={false}>
            {metrics.map(([label, value]) => (
              <View
                key={label}
                style={[styles.metric, { backgroundColor: branding.secondaryTint, borderColor: branding.primary }]}
              >
                <Text style={textStyle(isRtl, styles.metricLabel)}>{label}</Text>
                <Text style={textStyle(isRtl, styles.metricValue)}>{String(value)}</Text>
              </View>
            ))}
          </View>

          <Text style={textStyle(isRtl, [styles.sectionTitle, { color: branding.primary }])}>
            {report.tabs?.leaves?.tableTitle || 'Leave Balance Register'}
          </Text>
          <View style={[styles.table, { borderColor: branding.primary }]}>
            <TableHeader style={styles.headerRow} />
            {safeRows.length ? (
              safeRows.map((row, index) => (
                <View
                  key={row.id || `${row.staff_name}-${index}`}
                  style={[styles.row, { flexDirection: direction }, index % 2 ? styles.alternateRow : null]}
                  wrap={false}
                >
                  {columns.map(column => (
                    <View key={column.label} style={[styles.cell, { width: column.width }]}>
                      <Text style={textStyle(isRtl, styles.cellText)}>{String(column.value(row))}</Text>
                    </View>
                  ))}
                </View>
              ))
            ) : (
              <View style={styles.row}>
                <Text style={textStyle(isRtl, styles.empty)}>
                  {report.empty?.description || 'No leave balances for the selected report period.'}
                </Text>
              </View>
            )}
            <View style={[styles.row, styles.alternateRow, { flexDirection: direction }]} wrap={false}>
              <View style={[styles.cell, { width: '37%' }]}>
                <Text style={textStyle(isRtl, styles.totalText)}>{pdf.total || 'Total'}</Text>
              </View>
              <View style={[styles.cell, { width: '11%' }]}>
                <Text style={textStyle(isRtl, styles.totalText)}>{totalFor(safeRows, 'approved_days')}</Text>
              </View>
              <View style={[styles.cell, { width: '10%' }]}>
                <Text style={textStyle(isRtl, styles.totalText)}>{totalFor(safeRows, 'pending_requests')}</Text>
              </View>
              <View style={[styles.cell, { width: '22%' }]}>
                <Text style={textStyle(isRtl, styles.totalText)} />
              </View>
              <View style={[styles.cell, { width: '10%' }]}>
                <Text style={textStyle(isRtl, styles.totalText)}>{totalFor(safeRows, 'allowance_days')}</Text>
              </View>
              <View style={[styles.cell, { width: '10%' }]}>
                <Text style={textStyle(isRtl, styles.totalText)}>{totalFor(safeRows, 'remaining_days')}</Text>
              </View>
            </View>
          </View>

          <View style={styles.signatures} wrap={false}>
            <View style={[styles.signatureRow, { flexDirection: direction }]}>
              <View style={styles.signatureColumn}>
                <Text style={textStyle(isRtl, styles.signatureLabel)}>
                  {pdf.preparedByHrAdmin || 'Prepared By (HR Admin)'}
                </Text>
                <Text style={textStyle(isRtl, styles.signatureLine)}>{pdf.signatureDate || 'Signature / Date'}</Text>
              </View>
              <View style={styles.signatureColumnMiddle}>
                <Text style={textStyle(isRtl, styles.signatureLabel)}>
                  {pdf.reviewedByHrManager || 'Reviewed By (HR Manager)'}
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
      </Page>
    </Document>
  )
}

export const LeaveBalanceReportPdfPreview = ({ viewerStyle, ...props }) => (
  <PDFViewer
    title={props.dictionary?.tabs?.leaves?.label || 'Leave Balances Report'}
    showToolbar
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <LeaveBalanceReportPdf {...props} />
  </PDFViewer>
)

export const LeaveBalanceReportPdfDownloadLink = ({ children, fileName = 'leave-balances-report.pdf', ...props }) => (
  <PDFDownloadLink document={<LeaveBalanceReportPdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)
