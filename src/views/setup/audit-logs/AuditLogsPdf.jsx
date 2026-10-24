'use client'

import { Document, Font, Page, StyleSheet, Text, View } from '@react-pdf/renderer'

const RTL_LOCALES = new Set(['fa', 'ps'])

Font.register({
  family: 'Vazirmatn',
  fonts: [
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf' },
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf', fontWeight: 700 }
  ]
})

const styles = StyleSheet.create({
  page: { padding: 26, fontSize: 8, color: '#0f172a' },
  title: { fontSize: 16, fontWeight: 700, marginBottom: 4 },
  subtitle: { color: '#475569', marginBottom: 14 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: '#94a3b8' },
  row: { flexDirection: 'row', minHeight: 20 },
  header: { backgroundColor: '#e2e8f0' },
  cell: { borderRightWidth: 0.5, borderBottomWidth: 0.5, borderColor: '#94a3b8', padding: 4, justifyContent: 'center' },
  bold: { fontWeight: 700 },
  footer: { position: 'absolute', bottom: 16, left: 26, right: 26, color: '#64748b', fontSize: 7 }
})

const value = item => (item === null || item === undefined || item === '' ? '—' : String(item))

const AuditLogsPdf = ({ rows = [], locale = 'en', labels = {}, generatedAt, periodLabel }) => {
  const rtl = RTL_LOCALES.has(locale)

  const text = {
    fontFamily: rtl ? 'Vazirmatn' : 'Helvetica',
    direction: rtl ? 'rtl' : 'ltr',
    textAlign: rtl ? 'right' : 'left'
  }

  const row = { flexDirection: rtl ? 'row-reverse' : 'row' }

  const columns = [
    ['timestamp', '18%'],
    ['action', '26%'],
    ['actor', '18%'],
    ['module', '14%'],
    ['entity', '24%']
  ]

  return (
    <Document title={labels.title || 'Audit Log Export'} language={locale}>
      <Page size='A4' orientation='landscape' style={[styles.page, text]}>
        <Text style={styles.title}>{labels.title || 'Audit Log Export'}</Text>
        <Text style={styles.subtitle}>{periodLabel || labels.allRecords || 'Filtered audit records'}</Text>
        <View style={styles.table}>
          <View style={[styles.row, styles.header, row]} fixed>
            {columns.map(([key, width]) => (
              <Text key={key} style={[styles.cell, styles.bold, { width }]}>
                {labels[key] || key}
              </Text>
            ))}
          </View>
          {rows.map(item => (
            <View key={item.id} style={[styles.row, row]} wrap={false}>
              <Text style={[styles.cell, { width: '18%' }]}>{value(item.timestamp)}</Text>
              <Text style={[styles.cell, { width: '26%' }]}>{value(item.action)}</Text>
              <Text style={[styles.cell, { width: '18%' }]}>{value(item.actor)}</Text>
              <Text style={[styles.cell, { width: '14%' }]}>{value(item.module)}</Text>
              <Text style={[styles.cell, { width: '24%' }]}>{value(item.entity)}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.footer} fixed>
          {(labels.generated || 'Generated') + ': ' + value(generatedAt)}
        </Text>
      </Page>
    </Document>
  )
}

export default AuditLogsPdf
