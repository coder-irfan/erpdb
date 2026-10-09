'use client'

import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import { Document, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import PrintPreviewModal from '@/components/print/PrintPreviewModal'
import { formatCurrency } from '@/utils/formatCurrency'
import { getPdfBranding } from '@/utils/pdfBranding'

const styles = StyleSheet.create({
  page: { padding: 28, fontSize: 8, color: '#0f172a' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  logo: { width: 82, height: 42, objectFit: 'contain' },
  title: { fontSize: 16, fontWeight: 700 },
  subtitle: { marginTop: 4, color: '#64748b' },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5 },
  row: { flexDirection: 'row', minHeight: 24 },
  heading: { backgroundColor: '#f1f5f9', fontWeight: 700 },
  cell: { borderRightWidth: 0.5, borderBottomWidth: 0.5, padding: 4, justifyContent: 'center' },
  footer: { position: 'absolute', bottom: 18, left: 28, right: 28, flexDirection: 'row', justifyContent: 'space-between', color: '#64748b' }
})

const columns = [
  ['18%', 'Contract', row => row.contract_number],
  ['22%', 'Client', row => row.client?.company_name || '-'],
  ['20%', 'Type', row => row.contract_type?.label || '-'],
  ['14%', 'End Date', row => new Date(row.end_date).toISOString().slice(0, 10)],
  ['14%', 'Value', (row, locale) => formatCurrency(row.amount_base, locale, 'AFN')],
  ['12%', 'Status', row => row.status?.label || '-']
]

const ContractReportPdf = ({ rows, locale, setup }) => {
  const branding = getPdfBranding(setup)
  const generatedAt = new Date().toLocaleString()

  return (
    <Document title='Contracts Report' author={setup.company_name || ''} language={locale}>
      <Page size='A4' orientation='landscape' style={styles.page}>
        <View style={styles.header}>
          {branding.logoUrl ? <Image src={branding.logoUrl} style={styles.logo} /> : <View />}
          <View>
            <Text style={[styles.title, { color: branding.primary }]}>Contracts Report</Text>
            <Text style={styles.subtitle}>{rows.length} contract records</Text>
          </View>
        </View>
        <View style={[styles.table, { borderColor: branding.primary }]}> 
          <View style={[styles.row, styles.heading, { backgroundColor: branding.primaryTint }]} fixed>
            {columns.map(([width, label]) => (
              <View key={label} style={[styles.cell, { width, borderColor: branding.primary }]}><Text>{label}</Text></View>
            ))}
          </View>
          {rows.map(row => (
            <View key={row.id} style={styles.row} wrap={false}>
              {columns.map(([width, label, value]) => (
                <View key={label} style={[styles.cell, { width, borderColor: branding.primary }]}>
                  <Text>{String(value(row, locale) ?? '-')}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
        <View style={styles.footer} fixed>
          <Text>Generated: {generatedAt}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}

const ContractReportPrintModal = ({ open, loading, rows, locale, setup, onClose }) => {
  if (!open) return null

  const document = <ContractReportPdf rows={rows} locale={locale} setup={setup} />

  return (
    <PrintPreviewModal
      open={open}
      onClose={onClose}
      title='Contracts Report'
      description='Consolidated customer contracts'
      closeLabel='Close'
      landscape
      actionsPosition='footer'
      contentClassName='p-0 sm:p-0'
      actions={!loading && (
        <PDFDownloadLink document={document} fileName='contracts-report.pdf'>
          {({ loading: preparing }) => (
            <Button component='span' variant='contained' disabled={preparing} startIcon={<i className='tabler-download' />}>
              {preparing ? 'Preparing PDF…' : 'Download PDF'}
            </Button>
          )}
        </PDFDownloadLink>
      )}
    >
      {loading ? (
        <div className='flex min-h-[58vh] items-center justify-center'><CircularProgress size={36} /></div>
      ) : (
        <div className='h-[70vh] min-h-[560px]'>
          <PDFViewer showToolbar style={{ width: '100%', height: '100%', border: 0 }}>{document}</PDFViewer>
        </div>
      )}
    </PrintPreviewModal>
  )
}

export default ContractReportPrintModal
