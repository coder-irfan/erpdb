'use client'

import { Document, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { parseHostingContractMetadata } from '@/utils/hostingContractMetadata'

const styles = StyleSheet.create({
  page: { padding: '46 42 54', fontFamily: 'Helvetica', fontSize: 8.5, color: '#172033' },
  letterhead: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill' },
  content: { position: 'relative' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  logo: { width: 72, height: 42, objectFit: 'contain' },
  title: { fontSize: 16, fontWeight: 700, textAlign: 'right' },
  subtitle: { color: '#64748b', textAlign: 'right', marginTop: 3 },
  grid: { flexDirection: 'row', borderTop: 0.6, borderLeft: 0.6, borderColor: '#94a3b8', marginBottom: 12 },
  cell: { width: '33.333%', padding: 6, borderRight: 0.6, borderBottom: 0.6, borderColor: '#94a3b8' },
  label: { fontSize: 7, color: '#64748b', marginBottom: 2, textTransform: 'uppercase' },
  value: { fontWeight: 700 },
  sectionTitle: { fontSize: 10, fontWeight: 700, color: '#0f5c8e', marginTop: 9, marginBottom: 5 },
  table: { borderTop: 0.6, borderLeft: 0.6, borderColor: '#94a3b8' },
  row: { flexDirection: 'row' },
  head: { backgroundColor: '#e8f3f9', fontWeight: 700 },
  tableCell: { padding: 5, borderRight: 0.6, borderBottom: 0.6, borderColor: '#94a3b8' },
  description: { marginTop: 9, lineHeight: 1.35, color: '#334155' },
  total: { marginTop: 8, alignSelf: 'flex-end', padding: 7, minWidth: 160, backgroundColor: '#e8f3f9', fontSize: 10, fontWeight: 700, textAlign: 'right' },
  footer: { position: 'absolute', bottom: 27, left: 42, right: 42, textAlign: 'center', color: '#64748b', fontSize: 7 }
})

const cleanHtml = value => String(value || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

const assetUrl = value => {
  if (!value || /^(?:https?:|data:)/i.test(value)) return value
  const origin = typeof window !== 'undefined' ? window.location.origin : process.env.NEXT_PUBLIC_APP_URL || ''

  return origin ? `${origin.replace(/\/$/, '')}${value.startsWith('/') ? value : `/${value}`}` : value
}

const formatDate = value => value ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value)) : '—'

const Row = ({ values, widths, head = false }) => <View style={[styles.row, head && styles.head]}>{values.map((value, index) => <Text key={`${value}-${index}`} style={[styles.tableCell, { width: widths[index] }]}>{String(value ?? '—')}</Text>)}</View>

export const HostingContractDocument = ({ contract, setup, labels, planLabels }) => {
  const metadata = parseHostingContractMetadata(contract.service_metadata)
  const logo = assetUrl(setup?.company_logo)
  const letterhead = assetUrl(setup?.letterhead_url || '/images/letterhead.png')

  return <Document title={contract.title} author={setup?.company_name || ''}>
    <Page size='A4' style={styles.page} wrap={false}>
      {letterhead && <Image src={letterhead} style={styles.letterhead} fixed />}
      <View style={styles.content}>
        <View style={styles.header}>{logo ? <Image src={logo} style={styles.logo} /> : <Text>{setup?.company_name}</Text>}<View><Text style={styles.title}>{labels.documentTitle}</Text><Text style={styles.subtitle}>{contract.contract_number}</Text></View></View>
        <View style={styles.grid}>
          <View style={styles.cell}><Text style={styles.label}>{labels.client}</Text><Text style={styles.value}>{contract.client?.company_name}</Text><Text>{contract.client?.primary_contact_name || contract.client?.email}</Text></View>
          <View style={styles.cell}><Text style={styles.label}>{labels.term}</Text><Text style={styles.value}>{formatDate(contract.start_date)} – {formatDate(contract.end_date)}</Text><Text>{contract.duration_option?.label || ''}</Text></View>
          <View style={styles.cell}><Text style={styles.label}>{labels.status}</Text><Text style={styles.value}>{contract.status?.label}</Text><Text>{contract.currency}</Text></View>
        </View>
        {metadata.hostingItems.length > 0 && <><Text style={styles.sectionTitle}>{labels.hostingItems}</Text><View style={styles.table}><Row head values={[labels.hostingPlan, labels.storageGb, labels.emailAccounts, labels.quantity, labels.unitPrice, labels.lineTotal]} widths={['28%', '14%', '16%', '10%', '16%', '16%']} />{metadata.hostingItems.map((item, index) => <Row key={index} values={[planLabels[item.planId] || item.planId, item.storageGb, item.emailAccounts, item.quantity, `${item.unitPrice.toFixed(2)} ${contract.currency}`, `${(item.quantity * item.unitPrice).toFixed(2)} ${contract.currency}`]} widths={['28%', '14%', '16%', '10%', '16%', '16%']} />)}</View></>}
        {metadata.domainItems.length > 0 && <><Text style={styles.sectionTitle}>{labels.domainItems}</Text><View style={styles.table}><Row head values={[labels.domainName, labels.tld, labels.quantity, labels.unitPrice, labels.lineTotal]} widths={['36%', '16%', '12%', '18%', '18%']} />{metadata.domainItems.map((item, index) => <Row key={index} values={[item.domainName, item.tld, item.quantity, `${item.unitPrice.toFixed(2)} ${contract.currency}`, `${(item.quantity * item.unitPrice).toFixed(2)} ${contract.currency}`]} widths={['36%', '16%', '12%', '18%', '18%']} />)}</View></>}
        <Text style={styles.total}>{labels.contractTotal}: {Number(contract.total_amount).toFixed(2)} {contract.currency}</Text>
        {metadata.note && <><Text style={styles.sectionTitle}>{labels.note}</Text><Text style={styles.description}>{metadata.note}</Text></>}
        {contract.content_html && <><Text style={styles.sectionTitle}>{labels.legalTerms}</Text><Text style={styles.description}>{cleanHtml(contract.content_html)}</Text></>}
      </View>
      <Text style={styles.footer} fixed render={({ pageNumber, totalPages }) => `${setup?.company_name || ''}  •  ${labels.page} ${pageNumber}/${totalPages}`} />
    </Page>
  </Document>
}

export const HostingContractPdfPreview = props => <PDFViewer width='100%' height='100%' {...props.viewerProps}><HostingContractDocument {...props} /></PDFViewer>
export const HostingContractPdfDownloadLink = ({ fileName, children, ...props }) => <PDFDownloadLink document={<HostingContractDocument {...props} />} fileName={fileName}>{children}</PDFDownloadLink>
