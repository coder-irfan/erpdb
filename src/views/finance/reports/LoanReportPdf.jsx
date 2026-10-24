'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatCurrency, normalizeCurrency } from '@/utils/formatCurrency'
import { formatDisplayDate } from '@/utils/afghanDate'
import { getPdfBranding } from '@/utils/pdfBranding'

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
  page: { paddingTop: 30, paddingHorizontal: 28, paddingBottom: 42, color: '#0f172a', fontSize: 8, lineHeight: 1.3 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    borderBottomWidth: 0.5,
    paddingBottom: 8,
    marginBottom: 11
  },
  headerText: { width: '76%' },
  title: { fontSize: 13, fontWeight: 700, letterSpacing: 0.4, marginBottom: 4 },
  subtitle: { color: '#475569', fontSize: 7 },
  logo: { width: 72, height: 34, objectFit: 'contain' },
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
  headerRow: { flexDirection: 'row', minHeight: 22 },
  cell: {
    padding: 3.5,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#334155',
    justifyContent: 'center'
  },
  headerCell: { fontSize: 6.2, fontWeight: 700 },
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
  return formatDisplayDate(value, locale)
}

const LoanReportPdf = ({
  rows = [],
  summary = {},
  setup = {},
  locale = 'en',
  dictionary = {},
  startDate,
  endDate,
  displayCurrency,
  generatedAt,
  portfolioTitle,
  portfolio = 'internal'
}) => {
  const report = dictionary || {}
  const table = report.table || {}
  const print = report.print || {}
  const branding = getPdfBranding(setup)
  const isRtl = RTL_LOCALES.has(locale)
  const rowStyle = { flexDirection: isRtl ? 'row-reverse' : 'row' }

  const textStyle = {
    direction: isRtl ? 'rtl' : 'ltr',
    fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica',
    textAlign: isRtl ? 'right' : 'left'
  }

  const currency = normalizeCurrency(displayCurrency)
  const safeRows = Array.isArray(rows) ? rows.filter(Boolean) : []
  const title = portfolioTitle || report.tabs?.loans?.tableTitle || 'Loan Portfolio'

  const headers = [
    [table.loanNumber, '16%'],
    [table.borrower, '25%'],
    [table.loanType, '13%'],
    [table.totalLoan, '16%'],
    [table.repaid, '15%'],
    [table.remainingBalance, '15%']
  ]

  const metrics =
    portfolio === 'external'
      ? [
          [report.kpis?.principalOutstanding, formatCurrency(summary.principal_outstanding, locale, currency)],
          [report.kpis?.futureInterest, formatCurrency(summary.future_interest, locale, currency)],
          [report.kpis?.repaymentsInPeriod, formatCurrency(summary.repayments_in_period, locale, currency)],
          [report.kpis?.loanRecords, summary.loan_count || 0]
        ]
      : [
          [report.kpis?.outstandingBalance, formatCurrency(summary.outstanding_balance, locale, currency)],
          [report.kpis?.repaymentsInPeriod, formatCurrency(summary.repayments_in_period, locale, currency)],
          [report.kpis?.issuedInPeriod, formatCurrency(summary.issued_in_period, locale, currency)],
          [report.kpis?.loanRecords, summary.loan_count || 0]
        ]

  return (
    <Document title={`${title} ${startDate || ''}-${endDate || ''}`} language={locale}>
      <Page size='A4' orientation='landscape' style={[styles.page, textStyle]}>
        <View style={[styles.header, { borderBottomColor: branding.primary }]} wrap={false}>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: branding.primary, textAlign: 'left' }]}>{title}</Text>
            <Text
              style={[styles.subtitle, { textAlign: 'left' }]}
            >{`${date(startDate, locale)} — ${date(endDate, locale)}`}</Text>
          </View>
          <Image src={branding.logoUrl} style={styles.logo} />
        </View>
        {false && (
          <View style={[styles.metadata, rowStyle, { borderColor: branding.primary, display: 'none' }]} wrap={false}>
            {[
              [print.reportPeriod, `${date(startDate, locale)} — ${date(endDate, locale)}`],
              [print.displayCurrency, currency],
              [print.generated, date(generatedAt, locale)]
            ].map(([label, value], index) => (
              <View
                key={label}
                style={[index === 2 ? styles.metaLast : styles.meta, { borderColor: branding.primary }]}
              >
                <Text style={styles.label}>{display(label)}</Text>
                <Text style={styles.value}>{display(value)}</Text>
              </View>
            ))}
          </View>
        )}
        <View style={[styles.metrics, rowStyle]} wrap={false}>
          {metrics.map(([label, value]) => (
            <View
              key={label}
              style={[styles.metric, { borderColor: branding.primary, backgroundColor: branding.secondaryTint }]}
            >
              <Text style={styles.metricLabel}>{display(label)}</Text>
              <Text style={[styles.metricValue, { color: branding.primary }]}>{display(value)}</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.sectionTitle, { color: branding.primary }]}>{print.loanTransactionRegister || title}</Text>
        <View style={[styles.table, { borderColor: branding.primary }]}>
          <View style={[styles.headerRow, rowStyle, { backgroundColor: branding.primaryTint }]} wrap={false}>
            {headers.map(([label, width], index) => (
              <Text key={label} style={[styles.cell, styles.headerCell, { width }, index >= 3 ? styles.amount : null]}>
                {display(label)}
              </Text>
            ))}
          </View>
          {safeRows.length ? (
            safeRows.map((row, index) => {
              const values = [
                [row.loan_number, '16%'],
                [row.borrower, '25%'],
                [report.loanTypes?.[row.type] || row.type, '13%'],
                [formatCurrency(row.total, locale, currency), '16%'],
                [formatCurrency(row.repaid, locale, currency), '15%'],
                [formatCurrency(row.remaining, locale, currency), '15%']
              ]

              return (
                <View
                  key={row.id || `${row.loan_number}-${index}`}
                  style={[styles.row, rowStyle, index % 2 ? { backgroundColor: branding.secondaryTint } : null]}
                  wrap={false}
                >
                  {values.map(([value, width], cellIndex) => (
                    <Text
                      key={cellIndex}
                      style={[styles.cell, styles.cellText, { width }, cellIndex >= 3 ? styles.amount : null]}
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
        <View style={[styles.footer, rowStyle, { borderColor: branding.primary }]} fixed>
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

export const LoanReportPdfDownloadLink = ({ children, fileName = 'loan-report.pdf', ...props }) => (
  <PDFDownloadLink document={<LoanReportPdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)

export const LoanReportPdfPreview = ({ viewerStyle, onLoad, ...props }) => (
  <PDFViewer
    title={props.portfolioTitle || props.dictionary?.tabs?.loans?.label || 'Loans Report'}
    showToolbar
    onLoad={onLoad}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <LoanReportPdf {...props} />
  </PDFViewer>
)

export default LoanReportPdf
