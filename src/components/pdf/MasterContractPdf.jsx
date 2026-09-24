'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

const VAZIRMATN_REGULAR_URL =
  'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf'

const VAZIRMATN_BOLD_URL = 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf'

Font.register({
  family: 'Vazirmatn',
  fonts: [
    { src: VAZIRMATN_REGULAR_URL, fontWeight: 400 },
    { src: VAZIRMATN_BOLD_URL, fontWeight: 700 }
  ]
})

const RTL_LOCALES = new Set(['fa', 'ps'])

// Modern Executive Color Palette
const COLOR_PRIMARY = '#0F172A'
const COLOR_TEXT = '#0F172A'
const COLOR_MUTED = '#334155'
const COLOR_BORDER = '#334155'

const COPY = {
  en: {
    code: 'Code',
    issued: 'Issued',
    details: 'Contract Details',
    terms: 'Contract Terms / Description',
    clauses: 'Legal Clauses',
    signatures: 'Signatures',
    signatureDate: 'Signature / Date',
    seal: 'Official Seal',
    page: 'Page',
    of: 'of'
  },
  fa: {
    code: 'کد',
    issued: 'تاریخ صدور',
    details: 'جزئیات قرارداد',
    terms: 'شرایط / توضیحات قرارداد',
    clauses: 'بندهای حقوقی',
    signatures: 'امضاها',
    signatureDate: 'امضا / تاریخ',
    seal: 'مهر رسمی',
    page: 'صفحه',
    of: 'از'
  },
  ps: {
    code: 'کوډ',
    issued: 'د صادریدو نېټه',
    details: 'د تړون جزیات',
    terms: 'د تړون شرطونه / تشریح',
    clauses: 'حقوقي مادې',
    signatures: 'لاسلیکونه',
    signatureDate: 'اسلیک / نېټه',
    seal: 'رسمي مهر',
    page: 'پاڼه',
    of: 'له'
  }
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingRight: 32,
    paddingBottom: 48,
    paddingLeft: 32,
    color: COLOR_TEXT,
    fontFamily: 'Helvetica',
    fontSize: 9,
    lineHeight: 1.4
  },
  header: {
    alignItems: 'center',
    marginBottom: 10
  },
  logo: {
    width: 48,
    height: 48,
    objectFit: 'contain',
    marginBottom: 4
  },
  companyName: {
    color: COLOR_PRIMARY,
    fontSize: 11,
    fontWeight: 700,
    textAlign: 'center',
    letterSpacing: 0.3
  },
  companyContact: {
    color: COLOR_MUTED,
    fontSize: 8,
    marginTop: 2,
    textAlign: 'center'
  },
  headerDivider: {
    alignSelf: 'stretch',
    borderBottomWidth: 1,
    borderBottomColor: COLOR_PRIMARY,
    marginTop: 8,
    marginBottom: 12
  },
  body: {
    flex: 1
  },
  titleBand: {
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end'
  },
  documentTitle: {
    color: COLOR_PRIMARY,
    fontSize: 11,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 0.4
  },
  documentMeta: {
    color: COLOR_MUTED,
    fontSize: 8,
    textAlign: 'right'
  },
  section: {
    marginBottom: 10
  },
  sectionTitle: {
    color: COLOR_PRIMARY,
    fontSize: 9,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 2,
    marginTop: 4
  },

  // Multi-column Details Grid (Seamless Table Borders)
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: COLOR_BORDER
  },
  detailCell: {
    minHeight: 36,
    paddingHorizontal: 5,
    paddingVertical: 4,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLOR_BORDER,
    justifyContent: 'center'
  },
  detailCellLabel: {
    color: COLOR_MUTED,
    fontSize: 6.5,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 1
  },
  detailCellValue: {
    color: COLOR_TEXT,
    fontSize: 7.5,
    fontWeight: 700,
    lineHeight: 1.2
  },

  // Terms Box (Clean Text, No Border/BG, Added Margin Top)
  termsBox: {
    marginTop: 6,
    paddingHorizontal: 0,
    paddingVertical: 2
  },
  termsText: {
    color: COLOR_TEXT,
    fontSize: 8.5,
    lineHeight: 1.45
  },
  termBullet: {
    color: COLOR_TEXT,
    fontSize: 8.5,
    lineHeight: 1.4,
    marginTop: 3
  },
  clause: {
    flexDirection: 'row',
    marginBottom: 4
  },
  clauseNumber: {
    width: 18,
    color: COLOR_MUTED,
    fontSize: 8,
    fontWeight: 700
  },
  clauseText: {
    flex: 1,
    color: COLOR_TEXT,
    fontSize: 8,
    fontStyle: 'italic',
    lineHeight: 1.35
  },

  signatureSection: {
    borderTopWidth: 1,
    borderTopColor: COLOR_PRIMARY,
    paddingTop: 10,
    marginTop: 'auto'
  },
  signatureHeading: {
    color: COLOR_PRIMARY,
    fontSize: 8.5,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 8
  },
  signatureRow: {
    flexDirection: 'row',
    width: '100%'
  },
  signatureColumn: {
    flex: 1,
    minHeight: 65,
    paddingRight: 12,
    justifyContent: 'space-between'
  },
  signatureColumnSecond: {
    flex: 1,
    minHeight: 65,
    paddingLeft: 12,
    paddingRight: 0,
    justifyContent: 'space-between'
  },
  signatureLabel: {
    color: COLOR_PRIMARY,
    fontSize: 8.5,
    fontWeight: 700
  },
  signatureLine: {
    borderTopWidth: 0.75,
    borderTopColor: COLOR_MUTED,
    paddingTop: 4,
    color: COLOR_MUTED,
    fontSize: 7.5
  },
  sealText: {
    color: COLOR_MUTED,
    fontSize: 6.5,
    textAlign: 'center',
    textTransform: 'uppercase'
  },
  footer: {
    position: 'absolute',
    bottom: 16,
    left: 32,
    right: 32,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 0.5,
    borderTopColor: COLOR_BORDER,
    paddingTop: 4
  },
  footerAddress: {
    color: COLOR_MUTED,
    fontSize: 7,
    width: '75%'
  },
  pageNumber: {
    color: COLOR_MUTED,
    fontSize: 7,
    textAlign: 'right',
    width: '25%'
  }
})

const asText = value => {
  if (value === null || value === undefined || value === '') return EMPTY_VALUE
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'number') return Number.isFinite(value) ? value.toLocaleString('en-US') : EMPTY_VALUE
  if (typeof value === 'bigint') return value.toString()
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? EMPTY_VALUE : value.toISOString().slice(0, 10)

  if (typeof value === 'object') {
    const formattedValue = value.formatted ?? value.display ?? value.value

    return formattedValue === value ? EMPTY_VALUE : asText(formattedValue)
  }

  return String(value)
}

const normalizeItems = items => (Array.isArray(items) ? items.filter(Boolean) : [])

const resolveLogoUrl = logoUrl => {
  if (!logoUrl || typeof logoUrl !== 'string') return null
  if (/^(?:https?:|data:|blob:)/i.test(logoUrl)) return logoUrl
  if (!logoUrl.startsWith('/')) return logoUrl

  const browserOrigin = typeof window !== 'undefined' ? window.location.origin : ''
  const publicBaseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || ''
  const baseUrl = browserOrigin || publicBaseUrl

  return baseUrl ? `${baseUrl.replace(/\/$/, '')}${logoUrl}` : logoUrl
}

const collectPartyFields = party => {
  if (!party?.title && !party?.name && !party?.details?.length) return []

  return [
    party.name ? { label: party.title || 'Party', value: party.name } : null,
    ...normalizeItems(party.details).map(detail => ({ label: detail?.label, value: detail?.value }))
  ].filter(Boolean)
}

const termText = term => (typeof term === 'string' ? term : asText(term?.text))

export default function MasterContractPdf({
  documentTitle = 'Contract',
  contractCode,
  issueDate,
  description,
  locale = 'en',
  companyInfo = {},
  partyA = {},
  partyB = {},
  metadataGrid = [],
  terms = [],
  clauses = [],
  signatures = {}
}) {
  const isRtl = RTL_LOCALES.has(locale)
  const copy = COPY[locale] || COPY.en

  const directionStyle = {
    direction: isRtl ? 'rtl' : 'ltr',
    fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica',
    textAlign: isRtl ? 'right' : 'left'
  }

  const rowDirectionStyle = { flexDirection: isRtl ? 'row-reverse' : 'row' }
  const logoUrl = resolveLogoUrl(companyInfo.logoUrl)
  const headerContact = [companyInfo.phone, companyInfo.email].filter(Boolean).join('  •  ')
  const detailFields = [...collectPartyFields(partyA), ...collectPartyFields(partyB), ...normalizeItems(metadataGrid)]
  const columnCount = detailFields.length >= 8 ? 4 : 3
  const cellWidth = `${100 / columnCount}%`
  const contractTerms = normalizeItems(terms)
  const legalClauses = normalizeItems(clauses)

  return (
    <Document title={documentTitle} author={companyInfo.name} language={locale}>
      <Page size='A4' style={[styles.page, directionStyle]}>
        <View style={styles.header} wrap={false}>
          {logoUrl ? (
            <Image src={logoUrl} style={[styles.logo, { width: 50, height: 50, objectFit: 'contain' }]} />
          ) : null}
          <Text style={styles.companyName}>{asText(companyInfo.name)}</Text>
          {headerContact ? <Text style={styles.companyContact}>{headerContact}</Text> : null}
          <View style={styles.headerDivider} />
        </View>

        <View style={styles.body}>
          <View style={[styles.titleBand, directionStyle]} wrap={false}>
            <Text style={styles.documentTitle}>{documentTitle}</Text>
            {(contractCode || issueDate) && (
              <Text style={styles.documentMeta}>
                {[contractCode && `${copy.code}: ${contractCode}`, issueDate && `${copy.issued}: ${issueDate}`]
                  .filter(Boolean)
                  .join('  |  ')}
              </Text>
            )}
          </View>

          {detailFields.length > 0 && (
            <View style={styles.section} wrap={false}>
              <Text style={[styles.sectionTitle, directionStyle]}>{copy.details}</Text>
              <View style={[styles.detailsGrid, rowDirectionStyle]}>
                {detailFields.map((field, index) => (
                  <View
                    key={`${field.label}-${index}`}
                    style={[styles.detailCell, { width: cellWidth }, directionStyle]}
                  >
                    <Text style={styles.detailCellLabel}>{asText(field.label).toUpperCase()}</Text>
                    <Text style={styles.detailCellValue}>{asText(field.value)}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {(description || contractTerms.length > 0) && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, directionStyle]}>{copy.terms}</Text>
              <View style={styles.termsBox}>
                {description ? <Text style={[styles.termsText, directionStyle]}>{asText(description)}</Text> : null}
                {contractTerms.map((term, index) => (
                  <Text
                    key={typeof term === 'object' && term?.id ? term.id : index}
                    style={[styles.termBullet, directionStyle]}
                  >
                    {termText(term)}
                  </Text>
                ))}
              </View>
            </View>
          )}

          {legalClauses.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, directionStyle]}>{copy.clauses}</Text>
              {legalClauses.map((clause, index) => (
                <View
                  key={typeof clause === 'object' && clause?.id ? clause.id : index}
                  style={[styles.clause, rowDirectionStyle]}
                  wrap={false}
                >
                  <Text style={[styles.clauseNumber, directionStyle, isRtl ? { marginLeft: 4 } : null]}>
                    {index + 1}.
                  </Text>
                  <Text style={[styles.clauseText, directionStyle]}>{termText(clause)}</Text>
                </View>
              ))}
            </View>
          )}

          {(signatures.partyALabel || signatures.partyBLabel || signatures.showSealBox) && (
            <View style={styles.signatureSection} wrap={false}>
              <Text style={[styles.signatureHeading, directionStyle]}>{copy.signatures}</Text>
              <View style={[styles.signatureRow, rowDirectionStyle]}>
                <View style={styles.signatureColumn}>
                  <Text style={[styles.signatureLabel, directionStyle]}>
                    {asText(isRtl ? signatures.partyBLabel : signatures.partyALabel)}
                  </Text>
                  <Text style={[styles.signatureLine, directionStyle]}>{copy.signatureDate}</Text>
                </View>
                <View style={styles.signatureColumnSecond}>
                  <Text style={[styles.signatureLabel, directionStyle]}>
                    {asText(isRtl ? signatures.partyALabel : signatures.partyBLabel)}
                  </Text>
                  {signatures.showSealBox ? (
                    <View style={styles.sealBox}>
                      <Text style={styles.sealText}>{copy.seal}</Text>
                    </View>
                  ) : null}
                  <Text style={[styles.signatureLine, directionStyle]}>{copy.signatureDate}</Text>
                </View>
              </View>
            </View>
          )}
        </View>

        <View style={[styles.footer, rowDirectionStyle]} fixed>
          <Text style={[styles.footerAddress, directionStyle]}>{asText(companyInfo.address)}</Text>
          <Text
            style={[styles.pageNumber, directionStyle]}
            render={({ pageNumber, totalPages }) => `${copy.page} ${pageNumber} ${copy.of} ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  )
}

export function MasterContractPdfPreview({
  viewerStyle,
  viewerTitle = 'Contract PDF preview',
  showToolbar = true,
  ...documentProps
}) {
  return (
    <PDFViewer
      title={viewerTitle}
      showToolbar={showToolbar}
      style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}
    >
      <MasterContractPdf {...documentProps} />
    </PDFViewer>
  )
}

export function MasterContractPdfDownloadLink({ children, fileName, ...documentProps }) {
  const safeName = asText(fileName || documentProps.contractCode || documentProps.documentTitle || 'contract')
    .replace(/[<>:"/\\|?*]+/g, '-')
    .trim()

  return (
    <PDFDownloadLink document={<MasterContractPdf {...documentProps} />} fileName={`${safeName || 'contract'}.pdf`}>
      {state => {
        if (typeof children === 'function') return children(state)
        if (state.loading) return 'Preparing PDF…'

        return children || 'Download PDF'
      }}
    </PDFDownloadLink>
  )
}
