'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { parseGraphicDesignContractMetadata } from '@/utils/graphicDesignContractMetadata'
import { getPdfBranding } from '@/utils/pdfBranding'

Font.register({
  family: 'Vazirmatn',
  fonts: [
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf' },
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf', fontWeight: 700 }
  ]
})

const RTL_LOCALES = new Set(['fa', 'ps'])
const DATE_LOCALES = { en: 'en-GB', fa: 'fa-AF', ps: 'ps-AF' }

const styles = StyleSheet.create({
  page: { padding: '46 42 54', fontFamily: 'Helvetica', fontSize: 8.5, color: '#172033' },
  letterhead: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill' },
  content: { position: 'relative' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  logo: { display: 'none' },
  title: { width: '62%', fontSize: 14, fontWeight: 700, textAlign: 'left' },
  subtitle: { color: '#64748b', textAlign: 'right', marginTop: 3 },
  contractNumber: { fontSize: 9, fontWeight: 700, textAlign: 'right', marginBottom: 3 },
  grid: { flexDirection: 'row', borderTop: 0.6, borderLeft: 0.6, borderColor: '#94a3b8', marginBottom: 12 },
  cell: { width: '33.333%', padding: 6, borderRight: 0.6, borderBottom: 0.6, borderColor: '#94a3b8' },
  label: { fontSize: 7, color: '#64748b', marginBottom: 2, textTransform: 'uppercase' },
  value: { fontWeight: 700 },
  sectionTitle: { fontSize: 10, fontWeight: 700, marginTop: 20, marginBottom: 7 },
  table: { borderTop: 0.6, borderLeft: 0.6, borderColor: '#94a3b8' },
  row: { flexDirection: 'row' },
  head: { backgroundColor: '#f3e8ff', fontWeight: 700 },
  tableCell: { padding: 5, borderRight: 0.6, borderBottom: 0.6, borderColor: '#94a3b8' },
  total: { marginTop: 8, alignSelf: 'flex-end', padding: 7, minWidth: 170, backgroundColor: '#f3e8ff', fontSize: 10, fontWeight: 700, textAlign: 'right' },
  description: { marginTop: 7, lineHeight: 1.3, color: '#334155' },
  footer: { position: 'absolute', bottom: 27, left: 42, right: 42, textAlign: 'center', color: '#64748b', fontSize: 7 }
})

const cleanHtml = value => String(value || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

const assetUrl = value => {
  if (!value || /^(?:https?:|data:)/i.test(value)) return value
  const origin = typeof window !== 'undefined' ? window.location.origin : process.env.NEXT_PUBLIC_APP_URL || ''

  return origin ? `${origin.replace(/\/$/, '')}${value.startsWith('/') ? value : `/${value}`}` : value
}

const formatDate = (value, locale) => value ? new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value)) : '—'
const Row = ({ values, widths, head = false, rtl = false }) => <View style={[styles.row, head && styles.head, rtl && { flexDirection: 'row-reverse' }]}>{values.map((value, index) => <Text key={`${value}-${index}`} style={[styles.tableCell, { width: widths[index], textAlign: rtl ? 'right' : 'left' }]}>{String(value ?? '—')}</Text>)}</View>

export const GraphicDesignContractDocument = ({ contract, setup, labels, deliverableLabels, locale = 'en' }) => {
  const metadata = parseGraphicDesignContractMetadata(contract.service_metadata)
  const letterhead = assetUrl(setup?.letterhead_url || '/images/letterhead.png')
  const isRtl = RTL_LOCALES.has(locale)
  const branding = getPdfBranding(setup)

  return <Document title={contract.title} author={setup?.company_name || ''}>
    <Page size='A4' style={[styles.page, isRtl && { fontFamily: 'Vazirmatn', direction: 'rtl' }]} wrap={false}>
      {letterhead && <Image src={letterhead} style={styles.letterhead} fixed />}
      <View style={styles.content}>
        <View style={[styles.header, isRtl && { flexDirection: 'row-reverse' }]}><Text style={[styles.title, { color: branding.primary }, isRtl && { textAlign: 'right' }]}>{labels.documentTitle}</Text><View style={{ width: '35%' }}><Text style={[styles.contractNumber, { color: branding.primary }]}>{contract.contract_number}</Text><Text style={styles.subtitle}>{formatDate(contract.start_date, locale)} - {formatDate(contract.end_date, locale)}</Text></View></View>
        <View style={[styles.grid, isRtl && { flexDirection: 'row-reverse' }]}>
          <View style={styles.cell}><Text style={styles.label}>{labels.client}</Text><Text style={styles.value}>{contract.client?.company_name}</Text><Text>{contract.client?.primary_contact_name || contract.client?.email}</Text></View>
          <View style={styles.cell}><Text style={styles.label}>{labels.term}</Text><Text style={styles.value}>{formatDate(contract.start_date, locale)} – {formatDate(contract.end_date, locale)}</Text><Text>{contract.duration_option?.label || ''}</Text></View>
          <View style={styles.cell}><Text style={styles.label}>{labels.status}</Text><Text style={styles.value}>{contract.status?.label}</Text><Text>{metadata.designTools.join(', ') || '—'}</Text></View>
        </View>
        <Text style={[styles.sectionTitle, { color: branding.primary }]}>{labels.deliverablesSection}</Text>
        <View style={styles.table}><Row rtl={isRtl} head values={[labels.deliverable, labels.quantity, labels.unitPrice, labels.subtotal]} widths={['46%', '14%', '20%', '20%']} />{metadata.designItems.map((item, index) => <Row rtl={isRtl} key={index} values={[deliverableLabels[item.deliverableId] || item.deliverableId, item.quantity, `${item.unitPrice.toFixed(2)} ${contract.currency}`, `${(item.quantity * item.unitPrice).toFixed(2)} ${contract.currency}`]} widths={['46%', '14%', '20%', '20%']} />)}</View>
        <Text style={styles.total}>{labels.totalAmount}: {Number(contract.total_amount).toFixed(2)} {contract.currency}</Text>
        <Text style={styles.sectionTitle}>{labels.designTools}</Text><Text style={styles.description}>{metadata.designTools.join(', ') || '—'}</Text>
        {metadata.note && <><Text style={styles.sectionTitle}>{labels.notes}</Text><Text style={styles.description}>{metadata.note}</Text></>}
        {contract.content_html && <><Text style={styles.sectionTitle}>{labels.legalTerms}</Text><Text style={styles.description}>{cleanHtml(contract.content_html)}</Text></>}
      </View>
      <Text style={styles.footer} fixed render={({ pageNumber, totalPages }) => `${setup?.company_name || ''}  •  ${labels.page} ${pageNumber}/${totalPages}`} />
    </Page>
  </Document>
}

export const GraphicDesignContractPdfPreview = ({ viewerStyle, onLoad, ...props }) => <PDFViewer width='100%' height='100%' onLoad={onLoad} style={viewerStyle}><GraphicDesignContractDocument {...props} /></PDFViewer>
export const GraphicDesignContractPdfDownloadLink = ({ fileName, children, ...props }) => <PDFDownloadLink document={<GraphicDesignContractDocument {...props} />} fileName={fileName}>{children}</PDFDownloadLink>
