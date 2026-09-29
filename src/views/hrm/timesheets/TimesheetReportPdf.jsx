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
    {
      src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf',
      fontWeight: 700
    }
  ]
})

const colors = { ink: '#0f172a', muted: '#475569', border: '#cbd5e1', soft: '#f8fafc', accent: '#e2e8f0' }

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
  brandHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 0.8,
    paddingBottom: 7,
    marginBottom: 10
  },
  brandBlock: { width: '35%' },
  companyLogo: { width: 58, height: 28, objectFit: 'contain', marginBottom: 3 },
  companyName: { fontSize: 11, fontWeight: 700, letterSpacing: 0.3 },
  documentTitle: { width: '60%', fontSize: 14, fontWeight: 700, letterSpacing: 0.4, textAlign: 'right' },
  metadata: { flexDirection: 'row', borderWidth: 0.6, borderColor: colors.border, marginBottom: 8 },
  metadataCell: { width: '25%', minHeight: 33, padding: 5, borderRightWidth: 0.6, borderRightColor: colors.border },
  metadataCellLast: { width: '25%', minHeight: 33, padding: 5 },
  label: { color: colors.muted, fontSize: 7.5, fontWeight: 700, marginBottom: 2 },
  value: { fontSize: 9, fontWeight: 700 },
  metrics: { flexDirection: 'row', marginBottom: 10 },
  metric: { width: '25%', padding: 6, backgroundColor: colors.soft, borderWidth: 0.6, borderColor: colors.border },
  metricLabel: { color: colors.muted, fontSize: 7.5, fontWeight: 700, textAlign: 'center' },
  metricValue: { fontSize: 12, fontWeight: 700, textAlign: 'center', marginTop: 2 },
  sectionTitle: { fontSize: 9.5, fontWeight: 700, marginBottom: 4 },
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
  headerText: { fontSize: 7.7, fontWeight: 700 },
  cellText: { fontSize: 8.2 },
  totalText: { fontSize: 8.5, fontWeight: 700 },
  empty: { width: '100%', padding: 12, borderRightWidth: 0.7, borderBottomWidth: 0.7, borderColor: colors.border },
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
  pageNumber: { width: '100%', fontSize: 8, color: colors.muted, textAlign: 'right' }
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
  const issueDate = formatDate(new Date().toISOString(), locale)

  const reportDateLabel = reportDate
    ? formatDate(reportDate, locale)
    : period
      ? formatPeriod(period, locale)
      : EMPTY_VALUE

  const branding = getPdfBranding(setup)

  const metadata = [
    [
      print.month,
      period ? formatPeriod(period, locale) : formatDate(reportDate, locale, { month: 'long', year: 'numeric' })
    ],
    [print.generatedOn, issueDate],
    [print.reportReference, reportDateLabel],
    [print.totalStaffCount, isIndividual ? 1 : totalStaff]
  ]

  const metrics = [
    [print.totalRecords, records.length],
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
      value: record => dictionary.status[record.status] || record.status
    },
    {
      width: '15%',
      label: dictionary.fields.hours,
      value: record =>
        record.hours_worked ? `${Number(record.hours_worked).toFixed(2)} ${dictionary.hoursShort}` : EMPTY_VALUE
    }
  ]

  const managementName = setup.signatory_name || ''
  const { logoUrl, primary: primaryColor, primaryTint, secondaryTint } = branding

  const documentTitle = isIndividual ? print.individualTitle : print.title

  return (
    <Document title={documentTitle} author={setup.company_name} language={locale}>
      <Page size='A4' orientation='landscape' style={[styles.page, textStyle(isRtl)]}>
        <View style={styles.body}>
          <View style={[styles.brandHeader, { borderBottomColor: primaryColor }]} wrap={false}>
            <View style={styles.brandBlock}>
              {logoUrl ? <Image src={logoUrl} style={styles.companyLogo} /> : null}
              <Text style={textStyle(isRtl, [styles.companyName, { color: primaryColor }])}>
                {setup.company_name || 'Company'}
              </Text>
            </View>
            <Text style={textStyle(isRtl, [styles.documentTitle, { color: primaryColor }])}>{documentTitle}</Text>
          </View>

          <View style={[styles.metadata, { flexDirection: direction, borderColor: primaryColor }]} wrap={false}>
            {metadata.map(([label, value], index) => (
              <View
                key={label}
                style={[
                  index === metadata.length - 1 ? styles.metadataCellLast : styles.metadataCell,
                  { backgroundColor: primaryTint, borderColor: primaryColor }
                ]}
              >
                <Text style={textStyle(isRtl, styles.label)}>{label}</Text>
                <Text style={textStyle(isRtl, styles.value)}>{String(value)}</Text>
              </View>
            ))}
          </View>

          <View style={[styles.metrics, { flexDirection: direction }]} wrap={false}>
            {metrics.map(([label, value]) => (
              <View key={label} style={[styles.metric, { backgroundColor: secondaryTint, borderColor: primaryColor }]}>
                <Text style={textStyle(isRtl, styles.metricLabel)}>{label}</Text>
                <Text style={textStyle(isRtl, styles.metricValue)}>{String(value)}</Text>
              </View>
            ))}
          </View>

          <Text style={textStyle(isRtl, [styles.sectionTitle, { color: primaryColor }])}>{print.dailyLog}</Text>
          <View style={[styles.table, { borderColor: primaryColor }]}>
            <View
              style={[
                styles.headerRow,
                {
                  flexDirection: direction,
                  backgroundColor: primaryTint,
                  borderTopColor: primaryColor,
                  borderTopWidth: 0.8
                }
              ]}
              fixed
            >
              {columns.map(column => (
                <View key={column.label} style={[styles.cell, { width: column.width }]}>
                  <Text style={textStyle(isRtl, styles.headerText)}>{column.label}</Text>
                </View>
              ))}
            </View>
            {orderedRecords.length ? (
              orderedRecords.map((record, index) => (
                <View
                  key={record.id || `${record.date}-${index}`}
                  style={[styles.row, { flexDirection: direction }, index % 2 ? styles.alternateRow : null]}
                  wrap={false}
                >
                  {columns.map(column => (
                    <View key={column.label} style={[styles.cell, { width: column.width }]}>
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
            <View style={[styles.row, styles.alternateRow, { flexDirection: direction }]} wrap={false}>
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

          <View style={[styles.signatures, { borderTopColor: primaryColor }]} wrap={false}>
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
