'use client'

import { Document, Font, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatCurrency, normalizeCurrency } from '@/utils/formatCurrency'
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
  page: { paddingTop: 32, paddingHorizontal: 28, paddingBottom: 42, color: '#000000', fontSize: 9, lineHeight: 1.3 },
  header: { borderBottomWidth: 0.5, borderBottomColor: '#334155', paddingBottom: 7, marginBottom: 11 },
  title: { fontSize: 14, fontWeight: 700, letterSpacing: 0.4, marginBottom: 4 },
  subtitle: { color: '#000000', fontSize: 8 },
  metadata: { flexDirection: 'row', borderWidth: 0.5, borderColor: '#334155', marginBottom: 10 },
  meta: { width: '33.333%', minHeight: 31, padding: 4, borderRightWidth: 0.5, borderRightColor: '#334155' },
  metaLast: { width: '33.333%', minHeight: 31, padding: 4 },
  label: { color: '#000000', fontSize: 7.2, fontWeight: 700, textTransform: 'uppercase', marginBottom: 1.5 },
  value: { fontSize: 8.5, fontWeight: 700 },
  metrics: { flexDirection: 'row', marginBottom: 10 },
  metric: { width: '25%', minHeight: 46, padding: 5, borderWidth: 0.5, borderColor: '#334155' },
  metricLabel: { color: '#000000', fontSize: 7.1, fontWeight: 700, textAlign: 'center', textTransform: 'uppercase' },
  metricValue: { fontSize: 10.2, fontWeight: 700, textAlign: 'center', marginTop: 3 },
  metricSecondary: { color: '#000000', fontSize: 7.2, textAlign: 'center', marginTop: 1 },
  sectionTitle: { fontSize: 9.5, fontWeight: 700, marginBottom: 4 },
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
  headerText: { fontSize: 7.2, fontWeight: 700 },
  cellText: { fontSize: 7.8 },
  amount: { textAlign: 'right', fontWeight: 700 },
  center: { textAlign: 'center' },
  empty: {
    width: '100%',
    padding: 10,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#334155',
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
    fontSize: 7.5
  }
})

const display = value => (value === null || value === undefined || value === '' ? EMPTY : String(value))

const date = (value, locale) => {
  return formatDisplayDate(value, locale)
}

const InventoryReportPdf = ({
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
    [table.sku, '13%'],
    [table.itemName, '24%'],
    [table.category, '16%'],
    [table.inStockQty, '11%'],
    [table.unitCost, '14%'],
    [table.totalAssetValue, '14%'],
    [table.reorderStatus, '8%']
  ]

  const metrics = [
    [
      report.kpis?.totalInventoryValue,
      formatCurrency(summary.total_inventory_value, locale, currency),
      formatCurrency(summary.total_inventory_value_secondary, locale, alternateCurrency)
    ],
    [
      report.kpis?.stockValuation,
      formatCurrency(summary.stock_valuation, locale, currency),
      formatCurrency(summary.stock_valuation_secondary, locale, alternateCurrency)
    ],
    [report.kpis?.lowStockCount, summary.low_stock_count || 0],
    [report.kpis?.outOfStock, summary.out_of_stock_count || 0]
  ]

  return (
    <Document title={`${report.tabs?.inventory?.label || 'Inventory'} ${endDate || ''}`} language={locale}>
      <Page size='A4' orientation='landscape' style={[styles.page, textStyle, { color: theme.ink }]}>
        <FinanceReportPdfHeader
          setup={setup}
          title={report.sections?.inventorySnapshot || report.tabs?.inventory?.tableTitle || 'Inventory Valuation'}
          subtitle={`${date(endDate, locale)}`}
          isRtl={isRtl}
        />
        {false && (
          <View style={[styles.header, { display: 'none' }]} wrap={false}>
            <Text style={styles.title}>{report.tabs?.inventory?.tableTitle || 'Inventory Valuation'}</Text>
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
            <View key={label} style={[styles.metric, { width: `${100 / metrics.length}%`, borderColor: theme.border }]}>
              <Text style={styles.metricLabel}>{display(label)}</Text>
              <Text style={styles.metricValue}>{display(value)}</Text>
              {secondaryValue ? <Text style={styles.metricSecondary}>{display(secondaryValue)}</Text> : null}
            </View>
          ))}
        </View>
        <Text style={styles.sectionTitle}>
          {print.inventoryTransactionRegister || report.sections?.inventorySnapshot || report.tabs?.inventory?.tableTitle || 'Inventory Valuation'}
        </Text>
        <View style={[styles.table, { borderColor: theme.border }]}>
          <View style={[styles.headerRow, rowStyle, { backgroundColor: theme.headerTint }]} wrap={false} fixed>
            {headers.map(([label, width], index) => (
              <Text
                key={label}
                style={[
                  styles.cell,
                  styles.headerText,
                  { width, borderColor: theme.border },
                  index === 3 ? styles.center : null,
                  index === 4 || index === 5 ? styles.amount : null
                ]}
              >
                {display(label)}
              </Text>
            ))}
          </View>
          {safeRows.length ? (
            safeRows.map((row, index) => {
              const values = [
                [row.sku, '13%'],
                [row.name, '24%'],
                [row.category, '16%'],
                [row.quantity, '11%'],
                [formatCurrency(row.unit_cost, locale, currency), '14%'],
                [formatCurrency(row.total_value, locale, currency), '14%'],
                [report.status?.[row.reorder_status] || row.reorder_status, '8%']
              ]

              return (
                <View
                  key={row.id || `${row.sku}-${index}`}
                  style={[styles.row, rowStyle, index % 2 ? { backgroundColor: theme.rowTint } : null]}
                  wrap={false}
                >
                  {values.map(([value, width], cellIndex) => (
                    <Text
                      key={cellIndex}
                      style={[
                        styles.cell,
                        styles.cellText,
                        { width, borderColor: theme.border },
                        cellIndex === 3 ? styles.center : null,
                        cellIndex === 4 || cellIndex === 5 ? styles.amount : null
                      ]}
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

export const InventoryReportPdfDownloadLink = ({ children, fileName = 'inventory-report.pdf', ...props }) => (
  <PDFDownloadLink document={<InventoryReportPdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)

export const InventoryReportPdfPreview = ({ viewerStyle, onLoad, ...props }) => (
  <PDFViewer
    title={props.dictionary?.tabs?.inventory?.label || 'Inventory Report'}
    showToolbar
    onLoad={onLoad}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <InventoryReportPdf {...props} />
  </PDFViewer>
)

export default InventoryReportPdf
