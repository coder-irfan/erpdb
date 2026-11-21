'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

import { getPdfBranding } from '@/utils/pdfBranding'
import ContractRichTextPdf, { hasContractRichText } from '@/components/pdf/ContractRichTextPdf'

const VAZIRMATN_REGULAR_URL =
  'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf'

const VAZIRMATN_BOLD_URL = 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf'

Font.register({
  family: 'Vazirmatn',
  fonts: [
    { src: VAZIRMATN_REGULAR_URL, fontWeight: 400 },
    { src: VAZIRMATN_REGULAR_URL, fontWeight: 400, fontStyle: 'italic' },
    { src: VAZIRMATN_BOLD_URL, fontWeight: 700 },
    { src: VAZIRMATN_BOLD_URL, fontWeight: 700, fontStyle: 'italic' }
  ]
})

const RTL_LOCALES = new Set(['fa', 'ps'])

// Modern Executive Color Palette
const COLOR_PRIMARY = '#0F172A'
const COLOR_TEXT = '#0F172A'
const COLOR_MUTED = '#3d4a5d'
const COLOR_BORDER = '#334155'
const COLOR_BG = '#f9fafb'
const DEFAULT_LETTERHEAD_PATH = '/images/letterhead.png'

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
    overflow: 'visible',
    padding: 0,
    color: COLOR_TEXT,
    fontFamily: 'Helvetica',
    fontSize: 10,
    lineHeight: 1.4
  },
  letterheadBackground: {
    position: 'absolute',
    objectFit: 'fill'
  },
  body: {
    position: 'relative',
    width: '100%',
    flex: 1
  },
  titleBand: {
    marginBottom: 10,
    paddingBottom: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end'
  },
  titleIdentity: { flexDirection: 'row', alignItems: 'center' },
  titleLogo: { width: 34, height: 24, objectFit: 'contain', marginRight: 7 },
  documentTitle: {
    color: COLOR_PRIMARY,
    fontSize: 12,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 0.4
  },
  documentMeta: {
    color: COLOR_MUTED,
    fontSize: 9,
    textAlign: 'right'
  },
  section: {
    marginBottom: 10
  },
  sectionTitle: {
    color: COLOR_PRIMARY,
    fontSize: 10,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 4,
    marginTop: 8
  },

  // Multi-column Details Grid (Seamless Table Borders)
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: 0.5,
    borderLeftWidth: 0.5,
    borderColor: COLOR_BORDER,
    backgroundColor: COLOR_BG,
    marginBottom: 8
  },
  detailCell: {
    minHeight: 36,
    paddingHorizontal: 4,
    paddingVertical: 3,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: COLOR_BORDER,
    backgroundColor: COLOR_BG,
    justifyContent: 'center'
  },
  detailCellLabel: {
    color: COLOR_MUTED,
    fontSize: 7.5,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 0.5
  },
  detailCellValue: {
    color: COLOR_TEXT,
    fontSize: 8.5,
    fontWeight: 700,
    lineHeight: 1.2
  },

  termsBox: {
    marginTop: 6,
    paddingHorizontal: 0,
    paddingVertical: 2
  },
  termsText: {
    color: COLOR_TEXT,
    fontSize: 9.5,
    lineHeight: 1.5
  },
  termBullet: {
    color: COLOR_TEXT,
    fontSize: 9.5,
    lineHeight: 1.4
  },
  clause: {
    flexDirection: 'row',
    marginBottom: 4
  },
  clauseNumber: {
    width: 18,
    color: COLOR_MUTED,
    fontSize: 9,
    fontWeight: 700
  },
  clauseText: {
    flex: 1,
    color: COLOR_TEXT,
    fontSize: 9,
    lineHeight: 1.45
  },

  signatureSection: {
    borderTopWidth: 0.5,
    borderTopColor: COLOR_MUTED,
    paddingTop: 10,
    marginTop: 'auto'
  },
  signatureHeading: {
    color: COLOR_PRIMARY,
    fontSize: 9.5,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: 0.3
  },
  signatureRow: {
    flexDirection: 'row',
    width: '100%'
  },
  signatureColumn: {
    flex: 1,
    minHeight: 20,
    paddingRight: 12,
    justifyContent: 'space-between'
  },
  signatureColumnSecond: {
    flex: 1,
    minHeight: 20,
    paddingLeft: 12,
    paddingRight: 0,
    justifyContent: 'space-between'
  },
  signatureLabel: {
    color: COLOR_PRIMARY,
    fontSize: 9.5,
    fontWeight: 700
  },
  signatureLine: {
    borderTopWidth: 0.5,
    borderTopColor: COLOR_MUTED,
    paddingTop: 4,
    color: COLOR_MUTED,
    fontSize: 8.5
  },
  sealText: {
    color: COLOR_MUTED,
    fontSize: 7.5,
    textAlign: 'center',
    textTransform: 'uppercase'
  },
  footer: {
    position: 'absolute',
    bottom: 28,
    left: 36,
    right: 36,
    flexDirection: 'row',
    justifyContent: 'flex-end'
  },
  pageNumber: {
    color: COLOR_MUTED,
    fontSize: 8,
    textAlign: 'right',
    width: '100%'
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

const resolveAssetUrl = assetUrl => {
  if (!assetUrl || typeof assetUrl !== 'string') return null
  if (/^(?:https?:|data:|blob:)/i.test(assetUrl)) return assetUrl
  if (!assetUrl.startsWith('/')) return assetUrl

  const browserOrigin = typeof window !== 'undefined' ? window.location.origin : ''
  const publicBaseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || ''
  const baseUrl = browserOrigin || publicBaseUrl

  return baseUrl ? `${baseUrl.replace(/\/$/, '')}${assetUrl}` : assetUrl
}

const normalizePageSize = pageSize =>
  ['A4', 'A5', 'LETTER'].includes(String(pageSize).toUpperCase()) ? String(pageSize).toUpperCase() : 'A4'

// React-PDF resolves viewport units from the padded content box. The letterhead
// must instead use the physical dimensions of the selected PDF page.
const PAGE_DIMENSIONS = {
  A4: { width: 595.28, height: 841.89 },
  A5: { width: 419.53, height: 595.28 },
  LETTER: { width: 612, height: 792 }
}

const pageDensity = pageSize => {
  if (pageSize === 'A5') {
    return {
      cellPadding: 3,
      fontScale: 0.84,
      footerBottom: 20,
      footerHorizontal: 24,
      paddingBottom: 80,
      paddingHorizontal: 24,
      paddingTop: 64,
      sectionMargin: 5
    }
  }

  if (pageSize === 'LETTER') {
    return {
      cellPadding: 4,
      fontScale: 0.96,
      footerBottom: 26,
      footerHorizontal: 34,
      paddingBottom: 96,
      paddingHorizontal: 34,
      paddingTop: 86,
      sectionMargin: 8
    }
  }

  return {
    cellPadding: 5,
    fontScale: 1,
    footerBottom: 28,
    footerHorizontal: 36,
    paddingBottom: 100,
    paddingHorizontal: 36,
    paddingTop: 90,
    sectionMargin: 10
  }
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
  showTitleLogo = true,
  contractCode,
  issueDate,
  description,
  contentHtml,
  letterheadUrl,
  letterheadPagePadding,
  pageSize = 'A4',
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
  const resolvedPageSize = normalizePageSize(pageSize)
  const density = pageDensity(resolvedPageSize)
  const pageDimensions = PAGE_DIMENSIONS[resolvedPageSize]
  const branding = getPdfBranding(companyInfo)

  const directionStyle = {
    direction: isRtl ? 'rtl' : 'ltr',
    fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica',
    textAlign: isRtl ? 'right' : 'left'
  }

  const rowDirectionStyle = { flexDirection: isRtl ? 'row-reverse' : 'row' }

  const resolvedLetterheadUrl = resolveAssetUrl(
    typeof letterheadUrl === 'string' && letterheadUrl.trim() ? letterheadUrl.trim() : DEFAULT_LETTERHEAD_PATH
  )

  const detailFields = [...collectPartyFields(partyA), ...collectPartyFields(partyB), ...normalizeItems(metadataGrid)]
  const columnCount = resolvedPageSize === 'A5' ? 3 : detailFields.length >= 8 ? 4 : 3
  const cellWidth = `${100 / columnCount}%`
  const contractTerms = normalizeItems(terms)
  const legalClauses = normalizeItems(clauses)

  return (
    <Document title={documentTitle} author={companyInfo.name} language={locale}>
      <Page
        size={resolvedPageSize}
        style={[
          styles.page,
          directionStyle,
          {
            paddingTop: letterheadPagePadding?.paddingTop ?? density.paddingTop,
            paddingRight: letterheadPagePadding?.paddingRight ?? density.paddingHorizontal,
            paddingBottom: letterheadPagePadding?.paddingBottom ?? density.paddingBottom,
            paddingLeft: letterheadPagePadding?.paddingLeft ?? density.paddingHorizontal
          }
        ]}
      >
        {resolvedLetterheadUrl ? (
          <Image
            fixed
            src={resolvedLetterheadUrl}
            style={[
              styles.letterheadBackground,
              {
                top: 0,
                left: 0,
                width: pageDimensions.width,
                height: pageDimensions.height
              }
            ]}
          />
        ) : null}

        <View style={styles.body}>
          <View
            style={[
              styles.titleBand,
              directionStyle,
              {
                marginBottom: density.sectionMargin + 4
              }
            ]}
            wrap={false}
          >
            <View style={[styles.titleIdentity, rowDirectionStyle]}>
              {showTitleLogo && branding.logoUrl ? <Image src={branding.logoUrl} style={styles.titleLogo} /> : null}
              <Text style={[styles.documentTitle, { fontSize: 12 * density.fontScale, color: branding.primary }]}>
                {documentTitle}
              </Text>
            </View>
            {(contractCode || issueDate) && (
              <Text style={[styles.documentMeta, { fontSize: 8 * density.fontScale }]}>
                {[contractCode && `${copy.code}: ${contractCode}`, issueDate && `${copy.issued}: ${issueDate}`]
                  .filter(Boolean)
                  .join('  |  ')}
              </Text>
            )}
          </View>

          {detailFields.length > 0 && (
            <View style={[styles.section, { marginBottom: density.sectionMargin }]} wrap={false}>
              <Text
                style={[
                  styles.sectionTitle,
                  directionStyle,
                  { fontSize: 10 * density.fontScale, color: branding.primary }
                ]}
              >
                {copy.details}
              </Text>
              <View
                style={[
                  styles.detailsGrid,
                  rowDirectionStyle,
                  { borderColor: branding.primary, backgroundColor: branding.primaryTint }
                ]}
              >
                {detailFields.map((field, index) => (
                  <View
                    key={`${field.label}-${index}`}
                    style={[
                      styles.detailCell,
                      {
                        width: cellWidth,
                        padding: density.cellPadding,
                        borderColor: branding.primary,
                        backgroundColor: branding.primaryTint
                      },
                      directionStyle
                    ]}
                  >
                    <Text style={[styles.detailCellLabel, { fontSize: 7.5 * density.fontScale }]}>
                      {asText(field.label).toUpperCase()}
                    </Text>
                    <Text style={[styles.detailCellValue, { fontSize: 8.5 * density.fontScale }]}>
                      {asText(field.value)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {hasContractRichText(contentHtml) ? (
            <View style={[styles.section, { marginBottom: density.sectionMargin }]}>
              <Text
                style={[
                  styles.sectionTitle,
                  directionStyle,
                  { fontSize: 10 * density.fontScale, color: branding.primary }
                ]}
              >
                {copy.terms}
              </Text>
              <ContractRichTextPdf html={contentHtml} headingColor={branding.primary} />
            </View>
          ) : (description || contractTerms.length > 0) && (
            <View style={[styles.section, { marginBottom: density.sectionMargin }]}>
              <Text
                style={[
                  styles.sectionTitle,
                  directionStyle,
                  { fontSize: 10 * density.fontScale, color: branding.primary }
                ]}
              >
                {copy.terms}
              </Text>
              <View style={styles.termsBox}>
                {description ? (
                  <Text style={[styles.termsText, directionStyle, { fontSize: 10.5 * density.fontScale }]}>
                    {asText(description)}
                  </Text>
                ) : null}
                {contractTerms.map((term, index) => (
                  <Text
                    key={typeof term === 'object' && term?.id ? term.id : index}
                    style={[styles.termBullet, directionStyle, { fontSize: 9.5 * density.fontScale }]}
                  >
                    {termText(term)}
                  </Text>
                ))}
              </View>
            </View>
          )}

          {legalClauses.length > 0 && (
            <View style={[styles.section, { marginBottom: density.sectionMargin }]}>
              <Text
                style={[
                  styles.sectionTitle,
                  directionStyle,
                  { fontSize: 10 * density.fontScale, color: branding.primary }
                ]}
              >
                {copy.clauses}
              </Text>
              {legalClauses.map((clause, index) => (
                <View
                  key={typeof clause === 'object' && clause?.id ? clause.id : index}
                  style={[styles.clause, rowDirectionStyle]}
                >
                  <Text
                    style={[
                      styles.clauseNumber,
                      directionStyle,
                      { fontSize: 9 * density.fontScale },
                      isRtl ? { marginLeft: 4 } : null
                    ]}
                  >
                    {index + 1}.
                  </Text>
                  <Text style={[styles.clauseText, directionStyle, { fontSize: 9 * density.fontScale }]}>
                    {termText(clause)}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {(signatures.partyALabel || signatures.partyBLabel || signatures.showSealBox) && (
            <View style={[styles.signatureSection, { borderTopColor: branding.primary }]} wrap={false}>
              <Text style={[styles.signatureHeading, directionStyle, { color: branding.primary }]}>
                {copy.signatures}
              </Text>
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

        <View style={[styles.footer, rowDirectionStyle, { bottom: density.footerBottom, left: 0, right: 0 }]} fixed>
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
  onLoad,
  ...documentProps
}) {
  return (
    <PDFViewer
      title={viewerTitle}
      showToolbar={showToolbar}
      onLoad={onLoad}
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
