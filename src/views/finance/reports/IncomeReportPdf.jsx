'use client'

import { Document, Font, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatCurrency, normalizeCurrency, toFiniteNumber } from '@/utils/formatCurrency'
import { formatDisplayDate } from '@/utils/afghanDate'

import FinanceReportPdfHeader, { getFinanceReportPdfTheme } from './FinanceReportPdfHeader'

const RTL_LOCALES = new Set(['fa', 'ps'])
const EMPTY = '—'

Font.register({
  family: 'Vazirmatn',
  fonts: [
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf' },
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf', fontWeight: 700 }
  ]
})

const styles = StyleSheet.create({
  page: { paddingTop: 32, paddingHorizontal: 28, paddingBottom: 42, color: '#000000', fontSize: 10, lineHeight: 1.3 },
  header: { borderBottomWidth: 0.5, paddingBottom: 7, marginBottom: 11 },
  title: { fontSize: 15, fontWeight: 700, letterSpacing: 0.4, marginBottom: 4 },
  subtitle: { color: '#000000', fontSize: 9 },
  metadata: { flexDirection: 'row', borderWidth: 0.5, borderColor: '#334155', marginBottom: 10 },
  meta: { width: '33.333%', minHeight: 31, padding: 4, borderRightWidth: 0.5, borderRightColor: '#334155' },
  metaLast: { width: '33.333%', minHeight: 31, padding: 4 },
  label: { color: '#000000', fontSize: 8.2, fontWeight: 700, textTransform: 'uppercase', marginBottom: 1.5 },
  value: { fontSize: 9.5, fontWeight: 700 },
  metrics: { flexDirection: 'row', marginBottom: 10 },
  metric: { width: '25%', minHeight: 46, padding: 5, borderWidth: 0.5, borderColor: '#334155' },
  metricLabel: { color: '#000000', fontSize: 8.1, fontWeight: 700, textAlign: 'center', textTransform: 'uppercase' },
  metricValue: { fontSize: 11.5, fontWeight: 700, textAlign: 'center', marginTop: 3 },
  metricSecondary: { color: '#000000', fontSize: 7.2, textAlign: 'center', marginTop: 1 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: '#797e85' },
  row: { flexDirection: 'row', minHeight: 20 },
  headerRow: { flexDirection: 'row', minHeight: 22 },
  cell: {
    padding: 3.5,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#797e85',
    justifyContent: 'center'
  },
  headerText: { fontSize: 8.2, fontWeight: 700 },
  cellText: { fontSize: 8.8 },
  amount: { textAlign: 'right', fontWeight: 700 },
  empty: {
    width: '100%',
    padding: 10,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#797e85',
    textAlign: 'center',
    color: '#000000'
  },
  footer: {
    position: 'absolute',
    bottom: 20,
    left: 28,
    right: 28,
    borderTopWidth: 0.5,
    borderColor: '#000000',
    paddingTop: 4,
    flexDirection: 'row',
    justifyContent: 'center',
    color: '#000000',
    fontSize: 8.5
  }
})

const display = value => (value === null || value === undefined || value === '' ? EMPTY : String(value))

const date = (value, locale) => {
  return formatDisplayDate(value, locale)
}

const IncomeReportPdf = ({
  rows = [],
  summary = {},
  setup = {},
  locale = 'en',
  dictionary = {},
  startDate,
  endDate,
  displayCurrency,
  generatedAt,
  section = 'billed'
}) => {
  const report = dictionary || {}
  const theme = getFinanceReportPdfTheme(setup)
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
  const alternateCurrency = currency === 'AFN' ? 'USD' : 'AFN'
  const safeRows = Array.isArray(rows) ? rows.filter(Boolean) : []

  const headers = [
    [table.reference, '23%'],
    [table.date, '15%'],
    [table.sourceCategory, '24%'],
    [table.amountLocal, '22%'],
    [table.status, '16%']
  ]

  const metrics =
    section === 'collections'
      ? [
          [
            report.sections?.collected || report.kpis?.cashCollected,
            formatCurrency(summary.cash_collected, locale, currency),
            formatCurrency(summary.cash_collected_secondary, locale, alternateCurrency)
          ],
          [report.kpis?.totalTransactions, summary.collection_count || 0],
          [report.kpis?.incomeSources, new Set(safeRows.map(row => row.source).filter(Boolean)).size],
          [
            report.kpis?.averageTransaction,
            formatCurrency(safeRows.length ? toFiniteNumber(summary.cash_collected) / safeRows.length : 0, locale, currency)
          ]
        ]
      : [
          [
            report.sections?.billed || report.kpis?.billedRevenue,
            formatCurrency(summary.billed_revenue, locale, currency),
            formatCurrency(summary.billed_revenue_secondary, locale, alternateCurrency)
          ],
          [report.kpis?.outstandingBalance, formatCurrency(summary.outstanding_balance, locale, currency)],
          [report.kpis?.billedInvoices, summary.billed_count || 0],
          [
            report.kpis?.averageTransaction,
            formatCurrency(safeRows.length ? toFiniteNumber(summary.billed_revenue) / safeRows.length : 0, locale, currency)
          ]
        ]

  return (
    <Document title={`${report.tabs?.income?.label || 'Income'} ${startDate || ''}-${endDate || ''}`} language={locale}>
      <Page size='A4' orientation='landscape' style={[styles.page, textStyle, { color: theme.ink }]}>
        <FinanceReportPdfHeader
          setup={setup}
          title={report.tabs?.income?.tableTitle || 'Income Transactions'}
          subtitle={`${date(startDate, locale)} - ${date(endDate, locale)}`}
          isRtl={isRtl}
        />
        {false && (
          <View style={[styles.header, { borderBottomColor: '#334155', display: 'none' }]} wrap={false}>
            <Text style={styles.title}>{report.tabs?.income?.tableTitle || 'Income Transactions'}</Text>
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
          {metrics.map(([label, value, secondaryValue]) => (
            <View key={label} style={[styles.metric, { borderColor: theme.border }]}>
              <Text style={styles.metricLabel}>{display(label)}</Text>
              <Text style={styles.metricValue}>{display(value)}</Text>
              {secondaryValue ? <Text style={styles.metricSecondary}>{display(secondaryValue)}</Text> : null}
            </View>
          ))}
        </View>
        <View style={[styles.table, { borderColor: theme.border }]}>
          <View style={[styles.headerRow, rowStyle, { backgroundColor: theme.headerTint }]} wrap={false} fixed>
            {headers.map(([label, width], index) => (
              <Text key={label} style={[styles.cell, styles.headerText, { width, borderColor: theme.border }, index === 3 ? styles.amount : null]}>
                {display(label)}
              </Text>
            ))}
          </View>
          {safeRows.length ? (
            safeRows.map((row, index) => {
              const values = [
                [row.reference, '23%'],
                [date(row.date, locale), '15%'],
                [[row.source, row.source_detail].filter(Boolean).join(' · '), '24%'],
                [formatCurrency(row.amount_local, locale, row.currency || currency), '22%'],
                [report.status?.[row.status] || row.status, '16%']
              ]

              return (
                <View
                  key={row.id || `${row.reference}-${index}`}
                  style={[styles.row, rowStyle, index % 2 ? { backgroundColor: theme.rowTint } : null]}
                  wrap={false}
                >
                  {values.map(([value, width], cellIndex) => (
                    <Text
                      key={cellIndex}
                      style={[styles.cell, styles.cellText, { width, borderColor: theme.border }, cellIndex === 3 ? styles.amount : null]}
                    >
                      {display(value)}
                    </Text>
                  ))}
                </View>
              )
            })
          ) : (
            <Text style={[styles.empty, { borderColor: theme.border }]}>{print.noRecords || 'No records for the selected report period.'}</Text>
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

export const IncomeReportPdfDownloadLink = ({ children, fileName = 'income-report.pdf', ...props }) => (
  <PDFDownloadLink document={<IncomeReportPdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)

export const IncomeReportPdfPreview = ({ viewerStyle, onLoad, ...props }) => (
  <PDFViewer
    title={props.dictionary?.tabs?.income?.label || 'Income Report'}
    showToolbar
    onLoad={onLoad}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <IncomeReportPdf {...props} />
  </PDFViewer>
)

export default IncomeReportPdf
