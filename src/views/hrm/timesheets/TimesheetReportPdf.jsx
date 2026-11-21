'use client'

import { Document, Font, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatStatusLabel } from '@/utils/formatStatusLabel'
import FinanceReportPdfHeader, { getFinanceReportPdfTheme } from '@/views/finance/reports/FinanceReportPdfHeader'

const RTL_LOCALES = new Set(['fa', 'ps'])
const DATE_LOCALES = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }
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

const colors = { ink: '#000000', muted: '#000000', border: '#000000', soft: '#ffffff', accent: '#ffffff' }

const styles = StyleSheet.create({
  page: {
    position: 'relative',
    padding: 28,
    color: colors.ink,
    fontFamily: 'Helvetica',
    fontSize: 9,
    lineHeight: 1.35
  },
  body: { flex: 1 },
  metadata: { flexDirection: 'row', borderWidth: 0.6, borderColor: colors.border, marginBottom: 8 },
  metadataCell: { width: '25%', minHeight: 33, padding: 5, borderRightWidth: 0.6, borderRightColor: colors.border },
  metadataCellLast: { width: '25%', minHeight: 33, padding: 5 },
  label: { color: colors.muted, fontSize: 7.5, fontWeight: 700, marginBottom: 2 },
  value: { fontSize: 9, fontWeight: 700 },
  metrics: { flexDirection: 'row', marginBottom: 10 },
  metric: { width: '25%', padding: 6, backgroundColor: colors.soft, borderWidth: 0.6, borderColor: colors.border },
  metricLabel: { color: '#000000', fontSize: 7.1, fontWeight: 700, textAlign: 'center' },
  metricValue: { fontSize: 10.2, fontWeight: 700, textAlign: 'center', marginTop: 3 },
  table: { borderTopWidth: 0.7, borderColor: colors.border },
  row: { flexDirection: 'row', minHeight: 21 },
  headerRow: { flexDirection: 'row', minHeight: 24, backgroundColor: colors.accent },
  alternateRow: { backgroundColor: colors.soft },
  cell: {
    padding: 4,
    borderRightWidth: 0.7,
    borderBottomWidth: 0.7,
    borderColor: colors.border,
    justifyContent: 'center'
  },
  headerText: { fontSize: 7.2, fontWeight: 700 },
  cellText: { fontSize: 7.8 },
  totalText: { fontSize: 7.8, fontWeight: 700 },
  empty: { width: '100%', padding: 12, borderRightWidth: 0.7, borderBottomWidth: 0.7, borderColor: colors.border, textAlign: 'center' },
  signatures: { marginTop: 'auto', marginBottom: 16, paddingTop: 7, borderTopWidth: 0.5, borderTopColor: colors.muted },
  signatureHeading: { fontSize: 9.5, fontWeight: 700, marginBottom: 8 },
  signatureRow: { flexDirection: 'row', width: '100%' },
  signatureColumn: { width: '33.333%', minHeight: 50, paddingRight: 12, justifyContent: 'space-between' },
  signatureColumnMiddle: { width: '33.333%', minHeight: 50, paddingHorizontal: 12, justifyContent: 'space-between' },
  signatureColumnLast: { width: '33.333%', minHeight: 50, paddingLeft: 12, justifyContent: 'space-between' },
  signatureLabel: { fontSize: 9, fontWeight: 700 },
  signatureName: { fontSize: 8, color: colors.muted, marginTop: 2 },
  signatureLine: { borderTopWidth: 0.5, borderTopColor: colors.muted, paddingTop: 4, fontSize: 8, color: colors.muted },
  footer: { position: 'absolute', bottom: 20, left: 28, right: 28, flexDirection: 'row', justifyContent: 'flex-end' },
  pageNumber: { width: '100%', fontSize: 7.5, color: colors.muted, textAlign: 'right' }
})

const formatDate = (value, locale, options = { dateStyle: 'long' }) => {
  if (!value) return EMPTY_VALUE

  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00.000Z` : value
  const date = new Date(normalized)

  return Number.isNaN(date.getTime())
    ? EMPTY_VALUE
    : new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, { ...options, timeZone: 'UTC' }).format(date)
}

const formatPeriod = (period, locale) =>
  period ? formatDate(`${period}-01`, locale, { month: 'long', year: 'numeric' }) : EMPTY_VALUE

const formatTimeRange = record =>
  record.check_in_time || record.check_out_time
    ? `${record.check_in_time || EMPTY_VALUE} / ${record.check_out_time || EMPTY_VALUE}`
    : EMPTY_VALUE

const textStyle = (isRtl, extra) => [
  {
    direction: isRtl ? 'rtl' : 'ltr',
    fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica',
    textAlign: isRtl ? 'right' : 'left'
  },
  extra
]

export default function TimesheetReportPdf({
  staff,
  records = [],
  period,
  reportDate,
  setup = {},
  locale = 'en',
  dictionary
}) {
  const print = dictionary.print
  const isRtl = RTL_LOCALES.has(locale)
  const isIndividual = Boolean(staff)
  const direction = isRtl ? 'row-reverse' : 'row'
  const orderedRecords = [...records].sort((left, right) => String(left.date).localeCompare(String(right.date)))
  const totalHours = records.reduce((total, record) => total + Number(record.hours_worked || 0), 0)
  const presentDays = records.filter(record => record.status === 'PRESENT').length
  const leaveDays = records.filter(record => record.status === 'ABSENT' || record.status?.startsWith('LEAVE')).length
  const totalStaff = new Set(records.map(record => record.staff_id || record.staff?.id).filter(Boolean)).size

  const reportDateLabel = reportDate
    ? formatDate(reportDate, locale)
    : period
      ? formatPeriod(period, locale)
      : EMPTY_VALUE

  const theme = getFinanceReportPdfTheme(setup)
  const managementName = setup.signatory_name || ''

  const metrics = [
    [print.totalStaffCount, isIndividual ? 1 : totalStaff],
    [print.totalLoggedHours, `${totalHours.toFixed(2)} ${dictionary.hoursShort}`],
    [print.presentDays, presentDays],
    [print.offLeaveDays, leaveDays]
  ]

  const columns = [
    {
      width: '25%',
      label: dictionary.fields.staff,
      value: record => record.staff?.full_name || staff?.full_name || EMPTY_VALUE
    },
    {
      width: '15%',
      label: dictionary.fields.date,
      value: record => formatDate(record.date, locale, { year: 'numeric', month: '2-digit', day: '2-digit' })
    },
    { width: '10%', label: print.day, value: record => formatDate(record.date, locale, { weekday: 'short' }) },
    { width: '20%', label: print.timeInOut, value: formatTimeRange },
    {
      width: '15%',
      label: dictionary.fields.status,
      value: record => formatStatusLabel(record.status, dictionary.status[record.status])
    },
    {
      width: '15%',
      label: dictionary.fields.hours,
      value: record =>
        record.hours_worked ? `${Number(record.hours_worked).toFixed(2)} ${dictionary.hoursShort}` : EMPTY_VALUE
    }
  ]

  const documentTitle = isIndividual ? print.individualTitle : print.title

  return (
    <Document title={documentTitle} author={setup.company_name} language={locale}>
      <Page size='A4' orientation='landscape' style={[styles.page, textStyle(isRtl)]}>
        <View style={styles.body}>
          <FinanceReportPdfHeader
            setup={setup}
            title={documentTitle}
            subtitle={reportDateLabel}
            isRtl={isRtl}
          />

          <View style={[styles.metrics, { flexDirection: direction }]} wrap={false}>
            {metrics.map(([label, value]) => (
              <View key={label} style={[styles.metric, { backgroundColor: theme.rowTint, borderColor: theme.border }]}>
                <Text style={textStyle(isRtl, styles.metricLabel)}>{label}</Text>
                <Text style={textStyle(isRtl, styles.metricValue)}>{String(value)}</Text>
              </View>
            ))}
          </View>

          <View style={[styles.table, { borderColor: theme.border }]}>
            <View
              style={[
                styles.headerRow,
                {
                  flexDirection: direction,
                  backgroundColor: theme.headerTint,
                  borderTopColor: theme.border,
                  borderTopWidth: 0.8
                }
              ]}
              fixed
            >
              {columns.map(column => (
                <View key={column.label} style={[styles.cell, { width: column.width, borderColor: theme.border }]}>
                  <Text style={textStyle(isRtl, styles.headerText)}>{column.label}</Text>
                </View>
              ))}
            </View>
            {orderedRecords.length ? (
              orderedRecords.map((record, index) => (
                <View
                  key={record.id || `${record.date}-${index}`}
                  style={[styles.row, { flexDirection: direction }, index % 2 ? { backgroundColor: theme.rowTint } : null]}
                  wrap={false}
                >
                  {columns.map(column => (
                    <View key={column.label} style={[styles.cell, { width: column.width, borderColor: theme.border }]}>
                      <Text style={textStyle(isRtl, styles.cellText)}>{column.value(record)}</Text>
                    </View>
                  ))}
                </View>
              ))
            ) : (
              <View style={styles.row}>
                <Text style={textStyle(isRtl, styles.empty)}>{print.noRecords}</Text>
              </View>
            )}
            <View style={[styles.row, { backgroundColor: theme.rowTint, flexDirection: direction }]} wrap={false}>
              <View style={[styles.cell, { width: '85%' }]}>
                <Text style={textStyle(isRtl, styles.totalText)}>{print.totalLoggedHours}</Text>
              </View>
              <View style={[styles.cell, { width: '15%' }]}>
                <Text
                  style={textStyle(isRtl, styles.totalText)}
                >{`${totalHours.toFixed(2)} ${dictionary.hoursShort}`}</Text>
              </View>
            </View>
          </View>

          <View style={[styles.signatures, { borderTopColor: theme.border }]} wrap={false}>
            <Text style={textStyle(isRtl, styles.signatureHeading)}>{print.approvals}</Text>
            <View style={[styles.signatureRow, { flexDirection: direction }]}>
              <View style={styles.signatureColumn}>
                <Text style={textStyle(isRtl, styles.signatureLabel)}>{print.preparedBy}</Text>
                <Text style={textStyle(isRtl, styles.signatureLine)}>{`${print.signature} / ${print.date}`}</Text>
              </View>
              <View style={styles.signatureColumnMiddle}>
                <View>
                  <Text style={textStyle(isRtl, styles.signatureLabel)}>{print.supervisorApproval}</Text>
                  <Text style={textStyle(isRtl, styles.signatureName)}>{`${print.name}: ${EMPTY_VALUE}`}</Text>
                </View>
                <Text style={textStyle(isRtl, styles.signatureLine)}>{`${print.signature} / ${print.date}`}</Text>
              </View>
              <View style={styles.signatureColumnLast}>
                <View>
                  <Text style={textStyle(isRtl, styles.signatureLabel)}>{print.managementApproval}</Text>
                  {managementName ? <Text style={textStyle(isRtl, styles.signatureName)}>{managementName}</Text> : null}
                </View>
                <Text style={textStyle(isRtl, styles.signatureLine)}>{`${print.signature} / ${print.date}`}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={[styles.footer, { flexDirection: direction }]} fixed>
          <Text
            style={textStyle(isRtl, styles.pageNumber)}
            render={({ pageNumber, totalPages }) => `${print.page} ${pageNumber} ${print.of} ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  )
}

export const TimesheetReportPdfPreview = ({ viewerStyle, onLoad, ...props }) => (
  <PDFViewer
    title={props.dictionary.print.title}
    showToolbar
    onLoad={onLoad}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <TimesheetReportPdf {...props} />
  </PDFViewer>
)

export const TimesheetReportPdfDownloadLink = ({ children, fileName = 'timesheet-report.pdf', ...props }) => (
  <PDFDownloadLink document={<TimesheetReportPdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)
