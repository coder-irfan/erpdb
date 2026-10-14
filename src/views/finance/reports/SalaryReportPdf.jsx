'use client'

import { Document, Font, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatCurrency, normalizeCurrency } from '@/utils/formatCurrency'

import FinanceReportPdfHeader from './FinanceReportPdfHeader'

const RTL_LOCALES = new Set(['fa', 'ps'])
const DATE_LOCALES = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }
const EMPTY = '—'

Font.register({
  family: 'Vazirmatn',
  fonts: [
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf' },
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf', fontWeight: 700 }
  ]
})

const styles = StyleSheet.create({
  page: { paddingTop: 32, paddingHorizontal: 28, paddingBottom: 42, color: '#0f172a', fontSize: 8, lineHeight: 1.3 },
  header: { borderBottomWidth: 0.5, borderBottomColor: '#334155', paddingBottom: 7, marginBottom: 11 },
  title: { fontSize: 13, fontWeight: 700, letterSpacing: 0.4, marginBottom: 4 },
  subtitle: { color: '#475569', fontSize: 7 },
  metadata: { flexDirection: 'row', borderWidth: 0.5, borderColor: '#334155', marginBottom: 10 },
  meta: { width: '33.333%', minHeight: 31, padding: 4, borderRightWidth: 0.5, borderRightColor: '#334155' },
  metaLast: { width: '33.333%', minHeight: 31, padding: 4 },
  label: { color: '#475569', fontSize: 6.2, fontWeight: 700, textTransform: 'uppercase', marginBottom: 1.5 },
  value: { fontSize: 7.5, fontWeight: 700 },
  metrics: { flexDirection: 'row', marginBottom: 10 },
  metric: { width: '25%', minHeight: 46, padding: 5, borderWidth: 0.5, borderColor: '#334155' },
  metricLabel: { color: '#475569', fontSize: 6.1, fontWeight: 700, textAlign: 'center', textTransform: 'uppercase' },
  metricValue: { fontSize: 9.2, fontWeight: 700, textAlign: 'center', marginTop: 3 },
  sectionTitle: { fontSize: 8.5, fontWeight: 700, marginBottom: 4 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: '#334155' },
  row: { flexDirection: 'row', minHeight: 20 },
  headerRow: { flexDirection: 'row', minHeight: 22, backgroundColor: '#e2e8f0' },
  cell: {
    padding: 3.5,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#334155',
    justifyContent: 'center'
  },
  headerText: { fontSize: 6.2, fontWeight: 700 },
  cellText: { fontSize: 6.8 },
  amount: { textAlign: 'right', fontWeight: 700 },
  empty: {
    width: '100%',
    padding: 10,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#334155',
    textAlign: 'center',
    color: '#475569'
  },
  footer: {
    position: 'absolute',
    bottom: 20,
    left: 28,
    right: 28,
    borderTopWidth: 0.5,
    borderColor: '#64748b',
    paddingTop: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    color: '#64748b',
    fontSize: 6.5
  }
})

const display = value => (value === null || value === undefined || value === '' ? EMPTY : String(value))

const date = (value, locale) => {
  if (!value) return EMPTY
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00.000Z` : value
  const parsed = new Date(normalized)

  return Number.isNaN(parsed.getTime())
    ? EMPTY
    : new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, { dateStyle: 'medium', timeZone: 'UTC' }).format(
        parsed
      )
}

const SalaryReportPdf = ({
  rows = [],
  summary = {},
  setup = {},
  locale = 'en',
  dictionary = {},
  startDate,
  endDate,
  displayCurrency,
  generatedAt
}) => {
  const report = dictionary || {}
  const table = report.table || {}
  const print = report.print || {}
  const isRtl = RTL_LOCALES.has(locale)
  const rowStyle = { flexDirection: isRtl ? 'row-reverse' : 'row' }

  const textStyle = {
    direction: isRtl ? 'rtl' : 'ltr',
    fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica',
    textAlign: isRtl ? 'right' : 'left'
  }

  const currency = normalizeCurrency(displayCurrency)
  const safeRows = Array.isArray(rows) ? rows.filter(Boolean) : []

  const headers = [
    [table.staffName, '23%'],
    [table.month, '11%'],
    [table.baseSalary, '14%'],
    [table.bonuses, '12%'],
    [table.deductions, '12%'],
    [table.netPaid, '16%'],
    [table.paymentStatus, '12%']
  ]

  const metrics = [
    [report.kpis?.payrollDisbursed, formatCurrency(summary.payroll_disbursed, locale, currency)],
    [report.kpis?.totalDeductions, formatCurrency(summary.total_deductions, locale, currency)],
    [report.kpis?.activeStaffPaid, summary.active_staff_paid || 0],
    [report.kpis?.payrollRecords, summary.payroll_record_count || 0]
  ]

  return (
    <Document title={`${report.tabs?.salary?.label || 'Salary'} ${startDate || ''}-${endDate || ''}`} language={locale}>
      <Page size='A4' orientation='landscape' style={[styles.page, textStyle]}>
        <FinanceReportPdfHeader
          setup={setup}
          title={report.tabs?.salary?.tableTitle || 'Salary & Payroll Records'}
          subtitle={`${date(startDate, locale)} â€” ${date(endDate, locale)}`}
          isRtl={isRtl}
        />
        {false && (
          <View style={[styles.header, { display: 'none' }]} wrap={false}>
            <Text style={styles.title}>{report.tabs?.salary?.tableTitle || 'Salary & Payroll Records'}</Text>
            <Text style={styles.subtitle}>{`${date(startDate, locale)} — ${date(endDate, locale)}`}</Text>
          </View>
        )}
        {false && (
          <View style={[styles.metadata, rowStyle, { display: 'none' }]} wrap={false}>
            {[
              [print.reportPeriod, `${date(startDate, locale)} — ${date(endDate, locale)}`],
              [print.displayCurrency, currency],
              [print.generated, date(generatedAt, locale)]
            ].map(([label, value], index) => (
              <View key={label} style={index === 2 ? styles.metaLast : styles.meta}>
                <Text style={styles.label}>{display(label)}</Text>
                <Text style={styles.value}>{display(value)}</Text>
              </View>
            ))}
          </View>
        )}
        <View style={[styles.metrics, rowStyle]} wrap={false}>
          {metrics.map(([label, value]) => (
            <View key={label} style={styles.metric}>
              <Text style={styles.metricLabel}>{display(label)}</Text>
              <Text style={styles.metricValue}>{display(value)}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.sectionTitle}>
          {print.salaryTransactionRegister || report.tabs?.salary?.tableTitle || 'Salary & Payroll Records'}
        </Text>
        <View style={styles.table}>
          <View style={[styles.headerRow, rowStyle]} wrap={false}>
            {headers.map(([label, width], index) => (
              <Text
                key={label}
                style={[styles.cell, styles.headerText, { width }, index >= 2 && index <= 5 ? styles.amount : null]}
              >
                {display(label)}
              </Text>
            ))}
          </View>
          {safeRows.length ? (
            safeRows.map((row, index) => {
              const values = [
                [[row.staff_name, row.designation].filter(Boolean).join('\n'), '23%'],
                [row.month, '11%'],
                [formatCurrency(row.base_salary, locale, currency), '14%'],
                [formatCurrency(row.bonus, locale, currency), '12%'],
                [formatCurrency(row.deductions, locale, currency), '12%'],
                [formatCurrency(row.net_paid, locale, currency), '16%'],
                [report.status?.[row.status] || row.status, '12%']
              ]

              return (
                <View
                  key={row.id || `${row.staff_name}-${row.month}-${index}`}
                  style={[styles.row, rowStyle, index % 2 ? { backgroundColor: '#f8fafc' } : null]}
                  wrap={false}
                >
                  {values.map(([value, width], cellIndex) => (
                    <Text
                      key={cellIndex}
                      style={[
                        styles.cell,
                        styles.cellText,
                        { width },
                        cellIndex >= 2 && cellIndex <= 5 ? styles.amount : null
                      ]}
                    >
                      {display(value)}
                    </Text>
                  ))}
                </View>
              )
            })
          ) : (
            <Text style={styles.empty}>{print.noRecords || 'No records for the selected report period.'}</Text>
          )}
        </View>
        <View style={[styles.footer, rowStyle]} fixed>
          {false && (
            <Text style={{ display: 'none' }}>
              {print.generated || 'Generated'}: {date(generatedAt, locale)}
            </Text>
          )}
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

export const SalaryReportPdfDownloadLink = ({ children, fileName = 'salary-report.pdf', ...props }) => (
  <PDFDownloadLink document={<SalaryReportPdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)

export const SalaryReportPdfPreview = ({ viewerStyle, onLoad, ...props }) => (
  <PDFViewer
    title={props.dictionary?.tabs?.salary?.label || 'Salary Report'}
    showToolbar
    onLoad={onLoad}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <SalaryReportPdf {...props} />
  </PDFViewer>
)

export default SalaryReportPdf
