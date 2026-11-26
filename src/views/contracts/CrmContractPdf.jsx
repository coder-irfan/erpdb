'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatContractDuration } from '@/utils/contractDuration'
import { formatContractCurrency, formatContractNumber, normalizeCurrency } from '@/utils/formatCurrency'
import { getPdfBranding } from '@/utils/pdfBranding'
import { getLetterheadPagePadding } from '@/utils/letterheadLayout'
import ContractRichTextPdf, { hasContractRichText } from '@/components/pdf/ContractRichTextPdf'
import { formatDisplayDate } from '@/utils/afghanDate'
import { parseDatabaseContractMetadata } from '@/utils/databaseContractMetadata'
import { parseWebsiteContractMetadata } from '@/utils/websiteContractMetadata'

const RTL_LOCALES = new Set(['fa', 'ps'])
const DATE_LOCALES = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }
const EMPTY_VALUE = '—'
const DEFAULT_LETTERHEAD_PATH = '/images/letterhead.png'

const resolveLocalFontUrl = path => {
  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || ''

  return origin ? `${origin.replace(/\/$/, '')}${path}` : path
}

const PAGE_LABELS = { en: 'Page', fa: 'صفحه', ps: 'پاڼه' }

const CONTENT_LABELS = {
  en: { description: 'Contract Description', clauses: 'Legal Clauses' },
  fa: {
    description: 'شرح قرارداد',
    clauses: 'بندهای حقوقی'
  },
  ps: {
    description: 'د تړون تشریح',
    clauses: 'حقوقي مادې'
  }
}

Font.register({
  family: 'Vazirmatn',
  fonts: [
    { src: resolveLocalFontUrl('/fonts/Vazirmatn-Regular.ttf') },
    { src: resolveLocalFontUrl('/fonts/Vazirmatn-Regular.ttf'), fontStyle: 'italic' },
    { src: resolveLocalFontUrl('/fonts/Vazirmatn-Bold.ttf'), fontWeight: 700 },
    { src: resolveLocalFontUrl('/fonts/Vazirmatn-Bold.ttf'), fontWeight: 700, fontStyle: 'italic' }
  ]
})

const colors = { ink: '#0f172a', muted: '#475569', border: '#334155', soft: '#f8fafc' }

const styles = StyleSheet.create({
  page: {
    position: 'relative',
    overflow: 'visible',
    paddingTop: 0,
    paddingRight: 38,
    paddingBottom: 0,
    paddingLeft: 38,
    color: colors.ink,
    fontFamily: 'Helvetica',
    fontSize: 9.5,
    lineHeight: 1.4
  },
  letterheadBackground: { position: 'absolute', objectFit: 'fill' },
  body: { flex: 1 },
  titleIdentity: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 },
  title: { width: '62%', fontSize: 14, fontWeight: 700, letterSpacing: 0.4 },
  titleMeta: { fontSize: 8, color: colors.muted, textAlign: 'right', marginBottom: 2 },
  titleContractNumber: { fontSize: 9, fontWeight: 700, textAlign: 'right', marginBottom: 3 },
  label: { fontSize: 8.5, fontWeight: 700, color: colors.muted, textTransform: 'uppercase', marginBottom: 1 },
  value: { fontSize: 9, fontWeight: 700 },
  section: { marginBottom: 10 },
  sectionTitle: { fontSize: 10, fontWeight: 700, marginBottom: 6, marginTop: 12, textTransform: 'uppercase' },
  partyGrid: { flexDirection: 'row', borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: colors.border },
  party: {
    width: '50%',
    padding: 7,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: colors.border,
    minHeight: 74
  },
  partyTitle: { fontSize: 9, fontWeight: 700, marginBottom: 4 },
  partyText: { fontSize: 8.5, marginBottom: 2 },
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
  contractDescription: { fontSize: 9.5, lineHeight: 1.2, marginBottom: 12 },
  legalClause: { fontSize: 8.5, lineHeight: 1.2, marginBottom: 8 },
  legalClauseHeading: { fontWeight: 700 },
  emptyTerms: { fontSize: 8.5, color: colors.muted },
  signatures: {
    marginTop: 'auto',
    paddingTop: 8,
    paddingBottom: 28,
    borderTopWidth: 0.5,
    borderTopColor: colors.border
  },
  signatureRow: { flexDirection: 'row' },
  signatureColumn: { width: '50%', minHeight: 54, paddingRight: 12, justifyContent: 'space-between' },
  signatureColumnLast: { width: '50%', minHeight: 54, paddingLeft: 12, justifyContent: 'space-between' },
  signatureName: { fontSize: 9, fontWeight: 700 },
  signatureLine: {
    borderTopWidth: 0.5,
    borderTopColor: colors.muted,
    paddingTop: 3,
    fontSize: 7.8,
    color: colors.muted
  },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 25 },
  pageNumber: { fontSize: 7.8, color: colors.muted }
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

export const splitContractContent = value => {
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

export default function CrmContractPdf({
  contract,
  setup = {},
  locale = 'en',
  dictionary,
  technicalDictionary = {},
  other = false,
  onRender,
  onError
}) {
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
    : technicalDictionary.documentTitle || print.customerAgreement || 'CUSTOMER SERVICE AGREEMENT'

  const duration = formatContractDuration(contract.duration_option, contract.contract_duration, locale)
  const hasTemplateContent = hasContractRichText(contract.content_html)
  const contentLabels = CONTENT_LABELS[locale] || CONTENT_LABELS.en
  const letterheadUrl = resolvePdfRasterAsset(setup.letterhead_url || setup.company_letterhead_url)
  const totalAmount = formatContractCurrency(contract.total_amount, normalizeCurrency(contract.currency))
  const branding = getPdfBranding(setup)

  const websiteMetadata =
    contract.service_type?.value === 'WEBSITE_DEVELOPMENT'
      ? parseWebsiteContractMetadata(contract.service_metadata)
      : null

  const databaseMetadata =
    contract.service_type?.value === 'DATABASE' ? parseDatabaseContractMetadata(contract.service_metadata) : null

  const technicalMetadata = websiteMetadata || databaseMetadata

  const summaryItems = [
    [fields.contractType || 'Contract Type', contract.contract_type?.label],
    [fields.duration || 'Duration', duration],
    [fields.amount || 'Total Contract Amount', totalAmount]
  ]

  if (technicalMetadata) {
    summaryItems.push(
      [technicalDictionary.technologies || 'Technologies', technicalMetadata.technologies.join(', ') || EMPTY_VALUE],
      [
        technicalDictionary.scope || (databaseMetadata ? 'System Scope' : 'Website Scope'),
        technicalMetadata.pageCount
          ? `${formatContractNumber(technicalMetadata.pageCount)} ${technicalDictionary.pagesSuffix || (databaseMetadata ? 'views' : 'pages')}`
          : EMPTY_VALUE
      ],
      [technicalDictionary.languages || 'Languages', technicalMetadata.languages.join(', ') || EMPTY_VALUE],
      [technicalDictionary.host || 'Hosting', technicalMetadata.host || EMPTY_VALUE],
      [technicalDictionary.domain || 'Domain', technicalMetadata.domain || EMPTY_VALUE]
    )
  }

  const endDate = contract.end_date
    ? formatDisplayDate(contract.end_date, locale, { dateStyle: 'medium', latinNumbers: true })
    : ''

  const technicalDuration = duration && endDate ? `${duration} (${endDate})` : duration || endDate

  const technicalGridItems = technicalMetadata
    ? [
        [fields.client || 'Client', partyBName],
        [fields.vendorPhone || 'Phone', partyB?.phone, true],
        [fields.duration || 'Duration', technicalDuration, false, true],
        [fields.amount || 'Total Contract Amount', totalAmount],
        [technicalDictionary.technologies || 'Technologies', technicalMetadata.technologies.join(', ') || EMPTY_VALUE],
        [
          technicalDictionary.scope || (databaseMetadata ? 'System Scope' : 'Website Scope'),
          technicalMetadata.pageCount
            ? `${formatContractNumber(technicalMetadata.pageCount)} ${technicalDictionary.pagesSuffix || (databaseMetadata ? 'views' : 'pages')}`
            : EMPTY_VALUE
        ],
        [technicalDictionary.languages || 'Languages', technicalMetadata.languages.join(', ') || EMPTY_VALUE],
        [technicalDictionary.host || 'Hosting', technicalMetadata.host || EMPTY_VALUE],
        [technicalDictionary.domain || 'Domain', technicalMetadata.domain || EMPTY_VALUE]
      ]
    : []

  const otherGridItems = other
    ? [
        [fields.vendorName || 'Vendor', partyBName],
        [fields.vendorRepresentative || 'Contact Person', partyBContact],
        [fields.vendorPhone || 'Phone', partyB?.phone, true],
        [fields.vendorEmail || 'Email', partyB?.email],
        [fields.vendorAddress || 'Address', partyB?.address],
        [fields.contractType || 'Contract Type', contract.contract_type?.label],
        [fields.duration || 'Duration', technicalDuration, false, true],
        [fields.amount || 'Total Contract Amount', totalAmount],
        [
          fields.exchangeRate || 'USD Exchange Rate',
          `${formatContractNumber(contract.exchange_rate, { minimumFractionDigits: 4, maximumFractionDigits: 4 })} AFN / USD`
        ]
      ]
    : []

  const clientGridItems =
    !other && !technicalMetadata
      ? [
          [fields.client || 'Client', partyBName],
          [fields.vendorRepresentative || 'Contact Person', partyBContact],
          [fields.vendorPhone || 'Phone', partyB?.phone, true],
          [fields.vendorEmail || 'Email', partyB?.email],
          [fields.vendorAddress || 'Address', partyB?.address],
          [fields.contractType || 'Contract Type', contract.contract_type?.label],
          [fields.duration || 'Duration', technicalDuration, false, true],
          [fields.amount || 'Total Contract Amount', totalAmount],
          [
            fields.exchangeRate || 'USD Exchange Rate',
            `${formatContractNumber(contract.exchange_rate, { minimumFractionDigits: 4, maximumFractionDigits: 4 })} AFN / USD`
          ]
        ]
      : []

  const sharedGridItems = technicalMetadata ? technicalGridItems : other ? otherGridItems : clientGridItems

  return (
    <Document title={title} author={setup.company_name} language={locale} onRender={onRender} onError={onError}>
      <Page size='A4' style={[styles.page, getLetterheadPagePadding(setup)]}>
        <Image
          fixed
          src={letterheadUrl}
          style={[styles.letterheadBackground, { top: 0, left: 0, width: 595.28, height: 841.89 }]}
        />
        <View style={styles.body}>
          <View
            style={[
              styles.titleIdentity,
              {
                flexDirection: direction,
                justifyContent: technicalMetadata || other ? 'space-between' : 'flex-start',
                marginBottom: 8
              }
            ]}
          >
            <Text style={textStyle(isRtl, [styles.title, { color: branding.primary }])}>{title}</Text>
            <View style={{ width: '35%', marginLeft: isRtl ? 0 : 14, marginRight: isRtl ? 14 : 0 }}>
              <Text style={[styles.titleMeta, { fontFamily: 'Vazirmatn', direction: 'rtl', textAlign: 'right' }]}>
                {formatDisplayDate(contract.start_date, 'fa', { dateStyle: 'long', latinNumbers: true })}
              </Text>
              <Text style={styles.titleMeta}>
                {formatDisplayDate(contract.start_date, 'en', { dateStyle: 'long', latinNumbers: true })}
              </Text>
            </View>
          </View>
          {sharedGridItems.length ? (
            <View style={styles.section} wrap={false}>
              <View style={[styles.summaryGrid, { flexDirection: direction, borderColor: branding.primary }]}>
                {sharedGridItems.map(([label, value, isPhoneNumber, hideEmptyValue]) => (
                  <View
                    key={label}
                    style={[
                      styles.summaryCell,
                      {
                        width: '33.333%',
                        borderColor: branding.primary,
                        backgroundColor: branding.primaryTint
                      }
                    ]}
                  >
                    <Text style={textStyle(isRtl, styles.label)}>{label}</Text>
                    <Text
                      style={
                        isPhoneNumber
                          ? [
                              styles.value,
                              { direction: 'ltr', fontFamily: 'Helvetica', textAlign: isRtl ? 'right' : 'left' }
                            ]
                          : textStyle(isRtl, styles.value)
                      }
                    >
                      {hideEmptyValue && !value ? '' : display(value)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <>
              <View style={styles.section} wrap={false}>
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
                <View style={[styles.summaryGrid, { flexDirection: direction, borderColor: branding.primary }]}>
                  {summaryItems.map(([label, value]) => (
                    <View
                      key={label}
                      style={[
                        styles.summaryCell,
                        {
                          width: other ? '33.333%' : '50%',
                          borderColor: branding.primary,
                          backgroundColor: branding.primaryTint
                        }
                      ]}
                    >
                      <Text style={textStyle(isRtl, styles.label)}>{label}</Text>
                      <Text style={textStyle(isRtl, styles.value)}>{display(value)}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </>
          )}

          <View style={styles.section}>
            {hasTemplateContent ? (
              <ContractRichTextPdf
                html={contract.content_html}
                headingColor={branding.primary}
                noteColor={branding.primary}
                noteTint={branding.primaryTint}
              />
            ) : (
              <Text style={textStyle(isRtl, styles.emptyTerms)}>
                {report.detail?.noAgreementTemplate || 'No agreement template was saved with this contract.'}
              </Text>
            )}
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

export const CrmContractPdfPreview = ({ viewerStyle, onLoad, onError, ...props }) => (
  <PDFViewer
    title={
      props.other
        ? props.dictionary?.print?.officialAgreement || 'Contract'
        : props.dictionary?.print?.customerAgreement || 'Contract'
    }
    showToolbar
    onLoad={onLoad}
    onError={onError}
    style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
  >
    <CrmContractPdf {...props} onRender={onLoad} onError={onError} />
  </PDFViewer>
)

export const CrmContractPdfDownloadLink = ({ children, fileName = 'contract.pdf', ...props }) => (
  <PDFDownloadLink document={<CrmContractPdf {...props} />} fileName={fileName}>
    {children}
  </PDFDownloadLink>
)
