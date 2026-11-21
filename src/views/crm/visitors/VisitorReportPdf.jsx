'use client'

import { Document, Font, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { getPdfBranding } from '@/utils/pdfBranding'

const RTL_LOCALES = new Set(['fa', 'ps'])
const DATE_LOCALES = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }
const EMPTY_VALUE = '-'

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

const colors = { ink: '#0f172a', muted: '#475569', border: '#334155', soft: '#f8fafc' }

const styles = StyleSheet.create({
  page: { paddingTop: 28, paddingHorizontal: 28, paddingBottom: 52, color: colors.ink, fontSize: 8, lineHeight: 1.25 },
  header: {
    minHeight: 52,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.border,
    paddingBottom: 9,
    marginBottom: 12,
    justifyContent: 'center',
    alignItems: 'center'
  },
  titleBlock: { width: '100%', alignItems: 'center' },
  title: { fontSize: 14, fontWeight: 700, letterSpacing: 0.3 },
  subtitle: { color: colors.muted, fontSize: 7.5, marginTop: 6 },
  metadata: { borderWidth: 0.5, borderColor: colors.border, marginBottom: 12 },
  metadataCell: { width: '33.333%', minHeight: 34, padding: 4, borderRightWidth: 0.5, borderRightColor: colors.border },
  metadataCellLast: { width: '33.333%', minHeight: 34, padding: 4 },
  label: { color: colors.muted, fontSize: 6.5, fontWeight: 700, marginBottom: 2, textTransform: 'uppercase' },
  value: { fontSize: 7.8, fontWeight: 700 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: colors.border },
  headerRow: { minHeight: 21 },
  row: { minHeight: 25 },
  cell: {
    padding: 3.5,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: colors.border,
    justifyContent: 'center'
  },
  headerText: { fontSize: 6.5, fontWeight: 700 },
  cellText: { fontSize: 7.3 },
  empty: { width: '100%', padding: 10, borderRightWidth: 0.5, borderBottomWidth: 0.5, borderColor: colors.border },
  footer: {
    position: 'absolute',
    bottom: 19,
    left: 28,
    right: 28,
    paddingTop: 4,
    borderTopWidth: 0.5,
    borderTopColor: colors.muted,
    color: colors.muted,
    fontSize: 6.5,
    justifyContent: 'center'
  }
})

const display = value => (value === null || value === undefined || value === '' ? EMPTY_VALUE : String(value))
const phoneText = value => (value ? `\u200E${value}\u200E` : '')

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

const getPeriodLabel = ({ dateRange, fromDate, toDate, dictionary, locale }) => {
  if (dateRange !== 'CUSTOM') return dictionary.ranges?.[dateRange] || dictionary.print?.allRecords || 'All records'

  const from = fromDate ? formatDate(fromDate, locale) : EMPTY_VALUE
  const to = toDate ? formatDate(toDate, locale) : EMPTY_VALUE

  return `${dictionary.filters?.fromDate || 'From Date'}: ${from} - ${dictionary.filters?.toDate || 'To Date'}: ${to}`
}

const textStyle = (isRtl, extra) => [
  {
    direction: isRtl ? 'rtl' : 'ltr',
    fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica',
    textAlign: isRtl ? 'right' : 'left'
  },
  extra
]

const paginateRows = (rows, firstPageSize = 12, followingPageSize = 16) => {
  if (!rows.length) return [[]]

  const pages = [rows.slice(0, firstPageSize)]

  for (let index = firstPageSize; index < rows.length; index += followingPageSize)
    pages.push(rows.slice(index, index + followingPageSize))

  return pages
}

const VisitorReportPdf = ({
  rows = [],
  totalCount = 0,
  setup = {},
  locale = 'en',
  dictionary = {},
  dateRange = 'TODAY',
  fromDate,
  toDate,
  search,
  host,
  status,
  generatedAt
}) => {
  const isRtl = RTL_LOCALES.has(locale)
  const direction = isRtl ? 'row-reverse' : 'row'
  const branding = getPdfBranding(setup)
  const print = dictionary.print || {}
  const safeRows = Array.isArray(rows) ? rows.filter(Boolean) : []
  const period = getPeriodLabel({ dateRange, fromDate, toDate, dictionary, locale })

  const filterItems = [
    search && `${dictionary.filters?.search || 'Search'}: ${search}`,
    host && `${dictionary.filters?.host || 'Host'}: ${host}`,
    status && `${dictionary.filters?.status || 'Status'}: ${status}`
  ].filter(Boolean)

  const filterSummary = filterItems.join(' - ') || print.allRecords || 'All records'
  const pages = paginateRows(safeRows)

  const columns = [
    {
      width: '25%',
      label: dictionary.table?.visitor || 'Visitor Information',
      value: row =>
        [row.full_name, [row.company_name, phoneText(row.phone) || row.email].filter(Boolean).join(' - ')]
          .filter(Boolean)
          .join('\n')
    },
    {
      width: '17%',
      label: dictionary.table?.purpose || 'Purpose of Visit',
      value: row => dictionary.purposes?.[row.purpose] || row.purpose
    },
    { width: '18%', label: dictionary.table?.host || 'Host Staff', value: row => row.host_staff?.full_name },
    {
      width: '25%',
      label: dictionary.table?.times || 'Check-In & Check-Out',
      value: row => `${formatDateTime(row.visited_at, locale)}\n${formatDateTime(row.check_out_time, locale)}`
    },
    {
      width: '15%',
      label: dictionary.table?.status || 'Status',
      value: row => dictionary.status?.[row.status] || row.status
    }
  ]

  return (
    <Document title={print.title || 'Visitors Report'} author={setup.company_name || ''} language={locale}>
      {pages.map((pageRows, pageIndex) => (
        <Page key={`page-${pageIndex + 1}`} size='A4' orientation='landscape' style={styles.page}>
          <View style={[styles.header, { borderBottomColor: branding.primary }]} wrap={false}>
            <View style={styles.titleBlock}>
              <Text style={textStyle(isRtl, [styles.title, { color: branding.primary, textAlign: 'center' }])}>
                {print.title || 'Visitors Report'}
              </Text>
              <Text style={textStyle(isRtl, [styles.subtitle, { textAlign: 'center' }])}>
                {print.generated || 'Generated'}: {formatDateTime(generatedAt, locale)}
              </Text>
            </View>
          </View>

          {pageIndex === 0 && (
            <View style={[styles.metadata, { flexDirection: direction, borderColor: branding.primary }]} wrap={false}>
              {[
                [print.reportPeriod || 'Visit Date Range', period],
                [print.activeFilters || 'Active Filters', filterSummary],
                [print.totalRecords || 'Total Records', totalCount]
              ].map(([label, value], index) => (
                <View
                  key={label}
                  style={[
                    index === 2 ? styles.metadataCellLast : styles.metadataCell,
                    {
                      backgroundColor: branding.primaryTint,
                      borderColor: branding.primary,
                      ...(isRtl ? { borderLeftWidth: index === 2 ? 0 : 0.5, borderRightWidth: 0 } : {})
                    }
                  ]}
                >
                  <Text style={textStyle(isRtl, styles.label)}>{display(label)}</Text>
                  <Text style={textStyle(isRtl, styles.value)}>{display(value)}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={[styles.table, { borderColor: branding.primary }]}>
            <View
              style={[styles.headerRow, { flexDirection: direction, backgroundColor: branding.primaryTint }]}
              wrap={false}
            >
              {columns.map(column => (
                <View key={column.label} style={[styles.cell, { width: column.width, borderColor: branding.primary }]}>
                  <Text style={textStyle(isRtl, styles.headerText)}>{display(column.label)}</Text>
                </View>
              ))}
            </View>
            {pageRows.length ? (
              pageRows.map((row, index) => (
                <View
                  key={row.id || `${row.full_name}-${row.visited_at}-${index}`}
                  style={[
                    styles.row,
                    { flexDirection: direction },
                    index % 2 ? { backgroundColor: colors.soft } : null
                  ]}
                  wrap={false}
                >
                  {columns.map(column => (
                    <View
                      key={column.label}
                      style={[styles.cell, { width: column.width, borderColor: branding.primary }]}
                    >
                      <Text style={textStyle(isRtl, styles.cellText)}>{display(column.value(row))}</Text>
                    </View>
                  ))}
                </View>
              ))
            ) : (
              <Text style={textStyle(isRtl, styles.empty)}>
                {print.noRecords || 'No visitor records match the current filters.'}
              </Text>
            )}
          </View>

          <View style={styles.footer} fixed>
            <Text
              style={textStyle(isRtl, { textAlign: 'center' })}
              render={({ pageNumber, totalPages }) =>
                `${print.page || 'Page'} ${pageNumber} ${print.of || 'of'} ${totalPages}`
              }
            />
          </View>
        </Page>
      ))}
    </Document>
  )
}

export const VisitorReportPdfPreview = ({ viewerStyle, onLoad, ...props }) => (
  <PDFViewer
    title={props.dictionary?.print?.title || 'Visitors Report'}
    showToolbar
    onLoad={onLoad}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <VisitorReportPdf {...props} />
  </PDFViewer>
)

export const VisitorReportPdfDownloadLink = ({ children, fileName = 'visitors-report.pdf', ...props }) => (
  <PDFDownloadLink document={<VisitorReportPdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)

export default VisitorReportPdf
