'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatContractDuration } from '@/utils/contractDuration'
import { formatCurrency, normalizeCurrency } from '@/utils/formatCurrency'
import { parseHostingContractMetadata } from '@/utils/hostingContractMetadata'
import { getPdfBranding } from '@/utils/pdfBranding'
import { getLetterheadPagePadding } from '@/utils/letterheadLayout'

const RTL_LOCALES = new Set(['fa', 'ps'])
const DATE_LOCALES = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }
const EMPTY_VALUE = '—'
const DEFAULT_LETTERHEAD_PATH = '/images/letterhead.png'

Font.register({
  family: 'Vazirmatn',
  fonts: [
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf' },
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf', fontWeight: 700 }
  ]
})

const colors = { ink: '#0f172a', muted: '#475569' }

const styles = StyleSheet.create({
  page: {
    position: 'relative',
    paddingTop: 0,
    paddingRight: 38,
    paddingBottom: 64,
    paddingLeft: 38,
    color: colors.ink,
    fontFamily: 'Helvetica',
    fontSize: 9.5,
    lineHeight: 1.4
  },
  letterhead: { position: 'absolute', objectFit: 'fill' },
  body: { flex: 1 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  title: { width: '62%', fontSize: 14, fontWeight: 700, letterSpacing: 0.35 },
  contractNumber: { fontSize: 9, fontWeight: 700, textAlign: 'right', marginBottom: 3 },
  dateRange: { fontSize: 8, color: colors.muted, textAlign: 'right' },
  section: { marginBottom: 10 },
  sectionTitle: { fontSize: 10, fontWeight: 700, marginTop: 10, marginBottom: 6, textTransform: 'uppercase' },
  partyGrid: { flexDirection: 'row', borderTopWidth: 0.5, borderLeftWidth: 0.5 },
  party: { width: '50%', minHeight: 66, padding: 7, borderRightWidth: 0.5, borderBottomWidth: 0.5 },
  partyTitle: { fontSize: 9, fontWeight: 700, marginBottom: 4 },
  partyText: { fontSize: 8.5, marginBottom: 2 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 0.5, borderLeftWidth: 0.5 },
  summaryCell: { width: '50%', minHeight: 31, padding: 5, borderRightWidth: 0.5, borderBottomWidth: 0.5 },
  label: { fontSize: 7.4, fontWeight: 700, color: colors.muted, textTransform: 'uppercase', marginBottom: 1 },
  value: { fontSize: 9, fontWeight: 700 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5 },
  row: { flexDirection: 'row' },
  tableCell: { minHeight: 24, paddingVertical: 5, paddingHorizontal: 4, borderRightWidth: 0.5, borderBottomWidth: 0.5 },
  tableHead: { fontSize: 7.5, fontWeight: 700 },
  tableValue: { fontSize: 8 },
  total: {
    alignSelf: 'flex-end',
    minWidth: 180,
    marginTop: 8,
    padding: 7,
    fontSize: 10,
    fontWeight: 700,
    textAlign: 'right'
  },
  paragraph: { fontSize: 9, lineHeight: 1.35, marginBottom: 7 },
  signatures: { marginTop: 12, paddingTop: 8, paddingBottom: 30, borderTopWidth: 0.5 },
  signatureRow: { flexDirection: 'row' },
  signature: { width: '50%', minHeight: 54, paddingRight: 12, justifyContent: 'space-between' },
  signatureLast: { width: '50%', minHeight: 54, paddingLeft: 12, justifyContent: 'space-between' },
  signatureName: { fontSize: 9, fontWeight: 700 },
  signatureLine: { borderTopWidth: 0.5, paddingTop: 3, fontSize: 7.8, color: colors.muted },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 25,
    textAlign: 'center',
    fontSize: 7.8,
    color: colors.muted
  }
})

const resolveAssetUrl = value => {
  if (!value || typeof value !== 'string') return null
  if (/^(?:https?:|data:|blob:)/i.test(value)) return value
  if (!value.startsWith('/')) return value

  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const baseUrl = origin || process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || ''

  return baseUrl ? `${baseUrl.replace(/\/$/, '')}${value}` : value
}

const isPdfRasterAsset = value =>
  typeof value === 'string' &&
  (/^data:image\/(png|jpeg|jpg);base64,/i.test(value) || /\.(png|jpe?g)(?:[?#].*)?$/i.test(value.trim()))

const resolvePdfRasterAsset = (value, fallback = DEFAULT_LETTERHEAD_PATH) =>
  resolveAssetUrl(isPdfRasterAsset(value) ? value : fallback)

const formatDate = (value, locale) => {
  if (!value) return EMPTY_VALUE
  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? EMPTY_VALUE
    : new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, { dateStyle: 'medium', timeZone: 'UTC' }).format(
        date
      )
}

const display = value => (value === null || value === undefined || value === '' ? EMPTY_VALUE : String(value))

const textStyle = (isRtl, extra) => [
  {
    direction: isRtl ? 'rtl' : 'ltr',
    fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica',
    textAlign: isRtl ? 'right' : 'left'
  },
  extra
]

const stripHtml = value =>
  String(value || '')
    .replace(/<\s*br\s*\/?\s*>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6]|blockquote|tr|table|ul|ol)\s*>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '• ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)

const splitContractContent = value => {
  const [descriptionHtml, legalClausesHtml = ''] = String(value || '').split(
    /<hr\s*\/?>(?:\s*)<h2[^>]*>\s*Selected\s+Legal\s+Clauses\s*<\/h2>/i
  )

  return { description: stripHtml(descriptionHtml), clauses: stripHtml(legalClausesHtml) }
}

const TableRow = ({ values, widths, isRtl, head = false, primary, tint }) => (
  <View style={[styles.row, isRtl && { flexDirection: 'row-reverse' }]} wrap={false}>
    {values.map((value, index) => (
      <View
        key={`${index}-${value}`}
        style={[
          styles.tableCell,
          { width: widths[index], borderColor: primary, backgroundColor: head ? tint : '#ffffff' }
        ]}
      >
        <Text style={textStyle(isRtl, head ? styles.tableHead : styles.tableValue)}>{display(value)}</Text>
      </View>
    ))}
  </View>
)

export const HostingContractDocument = ({
  contract,
  setup = {},
  labels = {},
  planLabels = {},
  locale = 'en',
  onRender
}) => {
  const isRtl = RTL_LOCALES.has(locale)
  const direction = isRtl ? 'row-reverse' : 'row'
  const branding = getPdfBranding(setup)
  const metadata = parseHostingContractMetadata(contract.service_metadata)
  const letterheadUrl = resolvePdfRasterAsset(setup.letterhead_url || setup.company_letterhead_url)
  const client = contract.client || {}
  const representativeName = setup.signatory_name || contract.account_manager?.full_name || EMPTY_VALUE
  const representativeTitle = setup.signatory_title || contract.account_manager?.position || EMPTY_VALUE
  const total = formatCurrency(contract.total_amount, locale, normalizeCurrency(contract.currency))
  const duration = formatContractDuration(contract.duration_option, contract.contract_duration) || EMPTY_VALUE
  const content = splitContractContent(contract.content_html)

  const summaryItems = [
    [labels.agreementType || 'Agreement type', contract.contract_type?.label],
    [labels.renewalTerm || 'Duration', duration],
    [labels.contractTotal || 'Contract total', total],
    [labels.status || 'Status', contract.status?.label],
    [labels.currency || 'Currency', contract.currency],
    [
      labels.extendFee || 'Extension fee',
      metadata.extendFee ? `${metadata.extendFee} ${contract.currency}` : EMPTY_VALUE
    ]
  ]

  return (
    <Document
      title={labels.documentTitle || 'Hosting & Domain Agreement'}
      author={setup.company_name || ''}
      language={locale}
      onRender={onRender}
    >
      <Page size='A4' style={[styles.page, getLetterheadPagePadding(setup)]}>
        {letterheadUrl && (
          <Image
            fixed
            src={letterheadUrl}
            style={[styles.letterhead, { top: 0, left: 0, width: 595.28, height: 841.89 }]}
          />
        )}
        <View style={styles.body}>
          <View style={[styles.titleRow, { flexDirection: direction }]}>
            <Text style={textStyle(isRtl, [styles.title, { color: branding.primary }])}>
              {labels.documentTitle || 'Hosting & Domain Agreement'}
            </Text>
            <View style={{ width: '35%' }}>
              <Text style={textStyle(isRtl, [styles.contractNumber, { color: branding.primary }])}>
                {contract.contract_number}
              </Text>
              <Text
                style={textStyle(isRtl, styles.dateRange)}
              >{`${formatDate(contract.start_date, locale)} - ${formatDate(contract.end_date, locale)}`}</Text>
            </View>
          </View>

          <View style={styles.section} wrap={false}>
            <Text style={textStyle(isRtl, [styles.sectionTitle, { color: branding.primary }])}>
              {labels.parties || 'Parties to the Agreement'}
            </Text>
            <View style={[styles.partyGrid, { flexDirection: direction, borderColor: branding.primary }]}>
              <View style={[styles.party, { borderColor: branding.primary }]}>
                <Text style={textStyle(isRtl, styles.partyTitle)}>{labels.serviceProvider || 'Service Provider'}</Text>
                <Text style={textStyle(isRtl, styles.partyText)}>{display(setup.company_name)}</Text>
                <Text style={textStyle(isRtl, styles.partyText)}>{representativeName}</Text>
                <Text style={textStyle(isRtl, styles.partyText)}>{representativeTitle}</Text>
              </View>
              <View style={[styles.party, { borderColor: branding.primary }]}>
                <Text style={textStyle(isRtl, styles.partyTitle)}>{labels.client || 'Client'}</Text>
                <Text style={textStyle(isRtl, styles.partyText)}>{display(client.company_name)}</Text>
                <Text style={textStyle(isRtl, styles.partyText)}>
                  {display(client.primary_contact_name || client.email)}
                </Text>
                <Text style={textStyle(isRtl, styles.partyText)}>{display(client.address)}</Text>
              </View>
            </View>
          </View>

          <View style={styles.section} wrap={false}>
            <Text style={textStyle(isRtl, [styles.sectionTitle, { color: branding.primary }])}>
              {labels.contractSummary || 'Terms & Contract Summary'}
            </Text>
            <View style={[styles.summaryGrid, { flexDirection: direction, borderColor: branding.primary }]}>
              {summaryItems.map(([label, value]) => (
                <View
                  key={label}
                  style={[styles.summaryCell, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]}
                >
                  <Text style={textStyle(isRtl, styles.label)}>{label}</Text>
                  <Text style={textStyle(isRtl, styles.value)}>{display(value)}</Text>
                </View>
              ))}
            </View>
          </View>

          {metadata.hostingItems.length > 0 && (
            <View style={styles.section}>
              <Text style={textStyle(isRtl, [styles.sectionTitle, { color: branding.primary }])}>
                {labels.hostingItems || 'Hosting Specifications'}
              </Text>
              <View style={[styles.table, { borderColor: branding.primary }]}>
                <TableRow
                  isRtl={isRtl}
                  head
                  primary={branding.primary}
                  tint={branding.primaryTint}
                  widths={['28%', '14%', '16%', '10%', '16%', '16%']}
                  values={[
                    labels.hostingPlan || 'Hosting plan',
                    labels.storageGb || 'Storage',
                    labels.emailAccounts || 'Email',
                    labels.quantity || 'Quantity',
                    labels.unitPrice || 'Unit price',
                    labels.lineTotal || 'Line total'
                  ]}
                />
                {metadata.hostingItems.map((item, index) => (
                  <TableRow
                    key={`${item.planId}-${index}`}
                    isRtl={isRtl}
                    primary={branding.primary}
                    tint={branding.primaryTint}
                    widths={['28%', '14%', '16%', '10%', '16%', '16%']}
                    values={[
                      planLabels[item.planId] || item.planId,
                      `${item.storageGb} GB`,
                      item.emailAccounts,
                      item.quantity,
                      formatCurrency(item.unitPrice, locale, normalizeCurrency(contract.currency)),
                      formatCurrency(item.quantity * item.unitPrice, locale, normalizeCurrency(contract.currency))
                    ]}
                  />
                ))}
              </View>
            </View>
          )}

          {metadata.domainItems.length > 0 && (
            <View style={styles.section}>
              <Text style={textStyle(isRtl, [styles.sectionTitle, { color: branding.primary }])}>
                {labels.domainItems || 'Domain Registrations'}
              </Text>
              <View style={[styles.table, { borderColor: branding.primary }]}>
                <TableRow
                  isRtl={isRtl}
                  head
                  primary={branding.primary}
                  tint={branding.primaryTint}
                  widths={['36%', '16%', '12%', '18%', '18%']}
                  values={[
                    labels.domainName || 'Domain name',
                    labels.tld || 'TLD',
                    labels.quantity || 'Quantity',
                    labels.unitPrice || 'Unit price',
                    labels.lineTotal || 'Line total'
                  ]}
                />
                {metadata.domainItems.map((item, index) => (
                  <TableRow
                    key={`${item.domainName}-${index}`}
                    isRtl={isRtl}
                    primary={branding.primary}
                    tint={branding.primaryTint}
                    widths={['36%', '16%', '12%', '18%', '18%']}
                    values={[
                      item.domainName,
                      item.tld,
                      item.quantity,
                      formatCurrency(item.unitPrice, locale, normalizeCurrency(contract.currency)),
                      formatCurrency(item.quantity * item.unitPrice, locale, normalizeCurrency(contract.currency))
                    ]}
                  />
                ))}
              </View>
            </View>
          )}

          <Text
            style={textStyle(isRtl, [styles.total, { backgroundColor: branding.primaryTint, color: branding.primary }])}
          >{`${labels.contractTotal || 'Contract total'}: ${total}`}</Text>
          {metadata.note && (
            <View style={styles.section}>
              <Text style={textStyle(isRtl, [styles.sectionTitle, { color: branding.primary }])}>
                {labels.note || 'Note'}
              </Text>
              <Text style={textStyle(isRtl, styles.paragraph)}>{metadata.note}</Text>
            </View>
          )}
          {content.description.length > 0 && (
            <View style={styles.section}>
              <Text style={textStyle(isRtl, [styles.sectionTitle, { color: branding.primary }])}>
                {labels.contractDescription || 'Contract Description'}
              </Text>
              {content.description.map((paragraph, index) => (
                <Text key={`${index}-${paragraph}`} style={textStyle(isRtl, styles.paragraph)}>
                  {paragraph}
                </Text>
              ))}
            </View>
          )}
          {content.clauses.length > 0 && (
            <View style={styles.section}>
              <Text style={textStyle(isRtl, [styles.sectionTitle, { color: branding.primary }])}>
                {labels.legalTerms || 'Agreement & Legal Clauses'}
              </Text>
              {content.clauses.map((clause, index) => (
                <Text key={`${index}-${clause}`} style={textStyle(isRtl, styles.paragraph)}>
                  {clause}
                </Text>
              ))}
            </View>
          )}

          <View style={[styles.signatures, { borderTopColor: branding.primary }]} wrap={false}>
            <View style={[styles.signatureRow, { flexDirection: direction }]}>
              <View style={styles.signature}>
                <Text style={textStyle(isRtl, styles.signatureName)}>{representativeName}</Text>
                <Text style={textStyle(isRtl, [styles.signatureLine, { borderTopColor: branding.primary }])}>
                  {labels.providerSignature || 'Service Provider Signature / Date'}
                </Text>
              </View>
              <View style={styles.signatureLast}>
                <Text style={textStyle(isRtl, styles.signatureName)}>
                  {display(client.primary_contact_name || client.company_name)}
                </Text>
                <Text style={textStyle(isRtl, [styles.signatureLine, { borderTopColor: branding.primary }])}>
                  {labels.clientSignature || 'Client Signature / Date'}
                </Text>
              </View>
            </View>
          </View>
        </View>
        <Text
          style={styles.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            `${setup.company_name || ''} • ${labels.page || 'Page'} ${pageNumber}/${totalPages}`
          }
        />
      </Page>
    </Document>
  )
}

export const HostingContractPdfPreview = ({ viewerStyle, onLoad, onError, ...props }) => (
  <PDFViewer
    title={props.labels?.documentTitle || 'Hosting & Domain Agreement'}
    showToolbar
    onLoad={onLoad}
    onError={onError}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <HostingContractDocument {...props} onRender={onLoad} />
  </PDFViewer>
)
export const HostingContractPdfDownloadLink = ({ fileName, children, ...props }) => (
  <PDFDownloadLink document={<HostingContractDocument {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)
