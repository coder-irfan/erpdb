'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatContractDuration } from '@/utils/contractDuration'
import { formatCurrency, normalizeCurrency } from '@/utils/formatCurrency'
import { getPdfBranding } from '@/utils/pdfBranding'

const RTL_LOCALES = new Set(['fa', 'ps'])
const DATE_LOCALES = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }
const EMPTY_VALUE = '—'
const DEFAULT_LETTERHEAD_PATH = '/images/letterhead.png'

const PAGE_LABELS = { en: 'Page', fa: '\u0635\u0641\u062d\u0647', ps: '\u067e\u0627\u06bc\u0647' }

const CONTENT_LABELS = {
  en: { description: 'Contract Description', clauses: 'Legal Clauses' },
  fa: {
    description: '\u0634\u0631\u062d \u0642\u0631\u0627\u0631\u062f\u0627\u062f',
    clauses: '\u0628\u0646\u062f\u0647\u0627\u06cc \u062d\u0642\u0648\u0642\u06cc'
  },
  ps: {
    description: '\u062f \u062a\u06d3\u0693\u0648\u0646 \u062a\u0634\u0631\u06cc\u062d',
    clauses: '\u062d\u0642\u0648\u0642\u064a \u0645\u0627\u062f\u06d0'
  }
}

Font.register({
  family: 'Vazirmatn',
  fonts: [
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf' },
    { src: 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf', fontWeight: 700 }
  ]
})

const colors = { ink: '#0f172a', muted: '#475569', border: '#334155', soft: '#f8fafc' }

const styles = StyleSheet.create({
  page: {
    position: 'relative',
    overflow: 'visible',
    color: colors.ink,
    fontFamily: 'Helvetica',
    fontSize: 8.5,
    lineHeight: 1.4,
    paddingTop: 88,
    paddingRight: 38,
    paddingBottom: 86,
    paddingLeft: 38
  },
  letterheadBackground: { position: 'absolute', objectFit: 'fill' },
  body: { flex: 1 },
  titleIdentity: { flexDirection: 'row', alignItems: 'center' },
  titleLogo: { width: 30, height: 22, objectFit: 'contain', marginRight: 6 },
  title: { fontSize: 13, fontWeight: 700, letterSpacing: 0.4, marginBottom: 4 },
  headerMeta: {
    flexDirection: 'row',
    borderTopWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: colors.border,
    marginBottom: 11
  },
  headerMetaCell: {
    width: '33.333%',
    paddingVertical: 4,
    paddingHorizontal: 5,
    borderRightWidth: 0.5,
    borderRightColor: colors.border
  },
  headerMetaCellLast: { width: '33.333%', paddingVertical: 4, paddingHorizontal: 5 },
  label: { fontSize: 6.5, fontWeight: 700, color: colors.muted, textTransform: 'uppercase', marginBottom: 1 },
  value: { fontSize: 8, fontWeight: 700 },
  section: { marginBottom: 10 },
  sectionTitle: { fontSize: 9, fontWeight: 700, marginBottom: 4, textTransform: 'uppercase' },
  partyGrid: { flexDirection: 'row', borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: colors.border },
  party: {
    width: '50%',
    padding: 7,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: colors.border,
    minHeight: 74
  },
  partyTitle: { fontSize: 8, fontWeight: 700, marginBottom: 3 },
  partyText: { fontSize: 7.5, marginBottom: 1.5 },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: 0.5,
    borderLeftWidth: 0.5,
    borderColor: colors.border
  },
  summaryCell: {
    width: '50%',
    padding: 5,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: colors.border,
    minHeight: 31
  },
  contractDescription: { fontSize: 8.5, lineHeight: 1.55, marginBottom: 9 },
  legalClause: { fontSize: 7.5, lineHeight: 1.45, marginBottom: 6 },
  legalClauseHeading: { fontWeight: 700 },
  emptyTerms: { fontSize: 7.5, color: colors.muted },
  signatures: { marginTop: 'auto', paddingTop: 8, borderTopWidth: 0.5, borderTopColor: colors.border },
  signatureRow: { flexDirection: 'row' },
  signatureColumn: { width: '50%', minHeight: 54, paddingRight: 12, justifyContent: 'space-between' },
  signatureColumnLast: { width: '50%', minHeight: 54, paddingLeft: 12, justifyContent: 'space-between' },
  signatureName: { fontSize: 8, fontWeight: 700 },
  signatureLine: {
    borderTopWidth: 0.5,
    borderTopColor: colors.muted,
    paddingTop: 3,
    fontSize: 6.8,
    color: colors.muted
  },
  footer: { position: 'absolute', right: 38, bottom: 25 },
  pageNumber: { fontSize: 6.8, color: colors.muted }
})

const resolveAssetUrl = value => {
  if (!value || typeof value !== 'string') return null
  if (/^(?:https?:|data:|blob:)/i.test(value)) return value
  if (!value.startsWith('/')) return value

  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const baseUrl = origin || process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || ''

  return baseUrl ? `${baseUrl.replace(/\/$/, '')}${value}` : value
}

const formatDate = (value, locale) => {
  if (!value) return EMPTY_VALUE

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? EMPTY_VALUE
    : new Intl.DateTimeFormat(DATE_LOCALES[locale] || DATE_LOCALES.en, { dateStyle: 'medium', timeZone: 'UTC' }).format(
        date
      )
}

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
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6]|blockquote|tr|table|ul|ol)\s*>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '• ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/\n\s*\n/g, '\n')
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)

const splitContractContent = value => {
  const [descriptionHtml, legalClausesHtml = ''] = String(value || '').split(
    /<hr\s*\/?>(?:\s*)<h2[^>]*>\s*Selected\s+Legal\s+Clauses\s*<\/h2>/i
  )

  const clauses = [...legalClausesHtml.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h3[^>]*>|$)/gi)].map(
    ([, title, body]) => ({ title: stripHtml(title).join(' '), body: stripHtml(body).join(' ') })
  )

  return {
    description: stripHtml(descriptionHtml),
    clauses: clauses.length ? clauses : stripHtml(legalClausesHtml).map(clause => ({ title: '', body: clause }))
  }
}

const display = value => (value === null || value === undefined || value === '' ? EMPTY_VALUE : String(value))

export default function CrmContractPdf({ contract, setup = {}, locale = 'en', dictionary, other = false }) {
  const isRtl = RTL_LOCALES.has(locale)
  const direction = isRtl ? 'row-reverse' : 'row'
  const report = dictionary || {}
  const print = report.print || {}
  const fields = report.fields || {}
  const common = report.common || {}
  const partyB = other ? contract.vendor : contract.client
  const partyBName = partyB?.company_name || EMPTY_VALUE
  const partyBContact = other ? partyB?.contact_name : partyB?.primary_contact_name
  const representativeName = setup.signatory_name || contract.account_manager?.full_name || EMPTY_VALUE
  const representativeTitle = setup.signatory_title || contract.account_manager?.position || EMPTY_VALUE

  const title = other
    ? contract.title || print.officialAgreement || 'OFFICIAL AGREEMENT'
    : print.customerAgreement || 'CUSTOMER SERVICE AGREEMENT'

  const duration = formatContractDuration(contract.duration_option, contract.contract_duration) || EMPTY_VALUE
  const content = splitContractContent(contract.content_html)
  const contentLabels = CONTENT_LABELS[locale] || CONTENT_LABELS.en
  const letterheadUrl = resolveAssetUrl(setup.letterhead_url || setup.company_letterhead_url || DEFAULT_LETTERHEAD_PATH)
  const totalAmount = formatCurrency(contract.total_amount, locale, normalizeCurrency(contract.currency))
  const branding = getPdfBranding(setup)

  const headerItems = [
    [report.table?.number || 'Contract Number', contract.contract_number],
    [fields.startDate || 'Issue Date', formatDate(contract.signed_date || contract.start_date, locale)],
    [fields.endDate || 'Valid Until', formatDate(contract.end_date, locale)]
  ]

  const summaryItems = [
    [fields.contractType || 'Contract Type', contract.contract_type?.label],
    [fields.duration || 'Duration', duration],
    [fields.autoRenew || 'Auto-Renewal', contract.auto_renew ? common.yes || 'Yes' : common.no || 'No'],
    [fields.amount || 'Total Contract Amount', totalAmount]
  ]

  return (
    <Document title={title} author={setup.company_name} language={locale}>
      <Page size='A4' style={styles.page}>
        <Image
          fixed
          src={letterheadUrl}
          style={[styles.letterheadBackground, { top: -88, left: -38, width: 595.28, height: 841.89 }]}
        />
        <View style={styles.body}>
          <View style={[styles.titleIdentity, { flexDirection: direction }]}>
            <Image src={branding.logoUrl} style={styles.titleLogo} />
            <Text style={textStyle(isRtl, [styles.title, { color: branding.primary }])}>{title}</Text>
          </View>
          <View style={[styles.headerMeta, { flexDirection: direction, borderColor: branding.primary }]} wrap={false}>
            {headerItems.map(([label, value], index) => (
              <View
                key={label}
                style={[
                  index === headerItems.length - 1 ? styles.headerMetaCellLast : styles.headerMetaCell,
                  { backgroundColor: branding.primaryTint, borderColor: branding.primary }
                ]}
              >
                <Text style={textStyle(isRtl, styles.label)}>{label}</Text>
                <Text style={textStyle(isRtl, styles.value)}>{display(value)}</Text>
              </View>
            ))}
          </View>

          <View style={styles.section} wrap={false}>
            <Text style={textStyle(isRtl, [styles.sectionTitle, { color: branding.primary }])}>
              {print.parties || 'Parties to the Agreement'}
            </Text>
            <View style={[styles.partyGrid, { flexDirection: direction, borderColor: branding.primary }]}>
              <View style={styles.party}>
                <Text style={textStyle(isRtl, styles.partyTitle)}>
                  {print.partyAProvider || 'Party A — Service Provider'}
                </Text>
                <Text style={textStyle(isRtl, styles.partyText)}>{display(setup.company_name)}</Text>
                <Text style={textStyle(isRtl, styles.partyText)}>{display(representativeName)}</Text>
                <Text style={textStyle(isRtl, styles.partyText)}>{display(representativeTitle)}</Text>
              </View>
              <View style={styles.party}>
                <Text style={textStyle(isRtl, styles.partyTitle)}>{print.partyBClient || 'Party B — Client'}</Text>
                <Text style={textStyle(isRtl, styles.partyText)}>{partyBName}</Text>
                <Text style={textStyle(isRtl, styles.partyText)}>{display(partyBContact)}</Text>
                <Text style={textStyle(isRtl, styles.partyText)}>{display(partyB?.address)}</Text>
              </View>
            </View>
          </View>

          <View style={styles.section} wrap={false}>
            <Text style={textStyle(isRtl, [styles.sectionTitle, { color: branding.primary }])}>
              {print.contractSummary || 'Terms & Contract Summary'}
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

          <View style={styles.section}>
            <Text style={textStyle(isRtl, [styles.sectionTitle, { color: branding.primary }])}>
              {contentLabels.description}
            </Text>
            {content.description.length ? (
              content.description.map((paragraph, index) => (
                <Text key={`${paragraph}-${index}`} style={textStyle(isRtl, styles.contractDescription)}>
                  {paragraph}
                </Text>
              ))
            ) : (
              <Text style={textStyle(isRtl, styles.emptyTerms)}>
                {report.detail?.noAgreementTemplate || 'No agreement template was saved with this contract.'}
              </Text>
            )}
          </View>

          <View style={styles.section}>
            <Text style={textStyle(isRtl, styles.sectionTitle)}>{contentLabels.clauses}</Text>
            {content.clauses.length ? (
              content.clauses.map((clause, index) => (
                <Text key={`${clause.title}-${index}`} style={textStyle(isRtl, styles.legalClause)}>
                  <Text style={textStyle(isRtl, styles.legalClauseHeading)}>
                    {`${index + 1}. ${clause.title || contentLabels.clauses}`}
                  </Text>
                  {clause.body ? `\n${clause.body}` : ''}
                </Text>
              ))
            ) : (
              <Text style={textStyle(isRtl, styles.emptyTerms)}>{EMPTY_VALUE}</Text>
            )}
          </View>

          <View style={styles.signatures} wrap={false}>
            <View style={[styles.signatureRow, { flexDirection: direction }]}>
              <View style={styles.signatureColumn}>
                <Text style={textStyle(isRtl, styles.signatureName)}>{representativeName}</Text>
                <Text style={textStyle(isRtl, styles.signatureLine)}>
                  {print.partyASignature || 'Party A Signature'} / {fields.startDate || 'Date'}
                </Text>
              </View>
              <View style={styles.signatureColumnLast}>
                <Text style={textStyle(isRtl, styles.signatureName)}>{display(partyBContact || partyBName)}</Text>
                <Text style={textStyle(isRtl, styles.signatureLine)}>
                  {print.partyBSignature || 'Party B Signature'} / {fields.startDate || 'Date'}
                </Text>
              </View>
            </View>
          </View>
        </View>
        <View style={styles.footer} fixed>
          <Text
            style={textStyle(isRtl, styles.pageNumber)}
            render={({ pageNumber, totalPages }) =>
              `${PAGE_LABELS[locale] || PAGE_LABELS.en} ${pageNumber} ${report.pagination?.of || 'of'} ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  )
}

export const CrmContractPdfPreview = ({ viewerStyle, onLoad, ...props }) => (
  <PDFViewer
    title={props.dictionary?.print?.customerAgreement || 'Contract'}
    showToolbar
    onLoad={onLoad}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <CrmContractPdf {...props} />
  </PDFViewer>
)

export const CrmContractPdfDownloadLink = ({ children, fileName = 'contract.pdf', ...props }) => (
  <PDFDownloadLink document={<CrmContractPdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)
