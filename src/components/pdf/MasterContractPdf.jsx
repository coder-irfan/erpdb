'use client'

import { Document, Font, Image, Page, PDFDownloadLink, PDFViewer, StyleSheet, Text, View } from '@react-pdf/renderer'

// PDF rendering cannot use the app's WOFF2 files. These CDN-hosted TTF files
// keep Persian and Pashto glyphs/shaping available in browser-generated PDFs.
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

const DEFAULT_PRIMARY_COLOR = '#2563EB'
const RTL_LOCALES = new Set(['fa', 'ps'])

const COPY = {
  en: {
    code: 'Code',
    issued: 'Issued',
    terms: 'Terms & Clauses',
    signatures: 'Signatures',
    signatureDate: 'Signature / Date',
    seal: 'Official Seal',
    page: 'Page',
    of: 'of'
  },
  fa: {
    code: 'کد',
    issued: 'تاریخ صدور',
    terms: 'شرایط و مفاد',
    signatures: 'امضاها',
    signatureDate: 'امضا / تاریخ',
    seal: 'مهر رسمی',
    page: 'صفحه',
    of: 'از'
  },
  ps: {
    code: 'کوډ',
    issued: 'د صادریدو نېټه',
    terms: 'شرطونه او مادې',
    signatures: 'لاسلیکونه',
    signatureDate: 'لاسلیک / نېټه',
    seal: 'رسمي مهر',
    page: 'پاڼه',
    of: 'له'
  }
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 28.35,
    paddingRight: 28.35,
    paddingBottom: 66,
    paddingLeft: 28.35,
    color: '#0F172A',
    fontFamily: 'Helvetica',
    fontSize: 9.5,
    lineHeight: 1.42
  },
  header: {
    marginBottom: 12
  },
  body: {
    flex: 1
  },
  headerRow: {
    alignItems: 'flex-start',
    justifyContent: 'space-between'
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 12
  },
  logo: {
    width: 50,
    height: 50,
    objectFit: 'contain',
    marginRight: 10
  },
  companyName: {
    fontSize: 10,
    fontWeight: 700,
    color: '#0F172A'
  },
  companyContact: {
    marginTop: 1.5,
    color: '#0F172A',
    fontSize: 7.25,
    lineHeight: 1.3
  },
  documentIdentity: {
    width: '46%'
  },
  documentTitle: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: 700,
    lineHeight: 1.15
  },
  documentMeta: {
    color: '#0F172A',
    fontSize: 8,
    marginTop: 5
  },
  divider: {
    height: 1.25,
    marginTop: 10
  },
  section: {
    marginBottom: 11
  },
  descriptionBox: {
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderWidth: 0.65,
    borderColor: '#D8DEE9',
    borderRadius: 2,
    backgroundColor: '#FFFFFF'
  },
  descriptionText: {
    color: '#0F172A',
    fontSize: 9.5,
    lineHeight: 1.45
  },
  sectionTitle: {
    fontSize: 10.5,
    fontWeight: 700,
    marginBottom: 5,
    color: '#0F172A'
  },
  partiesRow: {
    flexDirection: 'row'
  },
  partyCard: {
    width: '50%',
    borderWidth: 0.65,
    borderColor: '#D8DEE9',
    borderTopWidth: 2,
    borderRadius: 2,
    overflow: 'hidden'
  },
  partyCardFull: {
    width: '100%'
  },
  partyCardFirst: {
    marginRight: 4
  },
  partyCardSecond: {
    marginLeft: 4
  },
  partyTitle: {
    paddingHorizontal: 7,
    paddingVertical: 4.5,
    backgroundColor: '#F8FAFC',
    color: '#0F172A',
    fontSize: 8,
    fontWeight: 700,
    letterSpacing: 0.5
  },
  partyBody: {
    padding: 7
  },
  partyName: {
    fontSize: 9,
    fontWeight: 700,
    color: '#0F172A',
    marginBottom: 4
  },
  detailRow: {
    flexDirection: 'row',
    marginTop: 2
  },
  detailLabel: {
    width: '38%',
    color: '#64748B',
    fontSize: 7,
    fontWeight: 700,
    letterSpacing: 0.2
  },
  detailValue: {
    width: '62%',
    color: '#0F172A',
    fontSize: 9,
    fontWeight: 700
  },
  metadataGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderWidth: 0.65,
    borderColor: '#D8DEE9',
    borderRadius: 2,
    overflow: 'hidden'
  },
  metadataCell: {
    width: '50%',
    minHeight: 35,
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderBottomWidth: 0.65,
    borderBottomColor: '#E5E9F0'
  },
  metadataCellLeft: {
    borderRightWidth: 0.65,
    borderRightColor: '#E5E9F0'
  },
  metadataCellRtl: {
    borderLeftWidth: 0.65,
    borderLeftColor: '#E5E9F0'
  },
  metadataLabel: {
    color: '#64748B',
    fontSize: 7,
    fontWeight: 700,
    letterSpacing: 0.2,
    marginBottom: 2
  },
  metadataValue: {
    color: '#0F172A',
    fontSize: 9,
    fontWeight: 700
  },
  termsList: {},
  clause: {
    flexDirection: 'row',
    paddingBottom: 5,
    marginBottom: 3
  },
  clauseNumber: {
    width: 18,
    color: '#0F172A',
    fontSize: 8.5,
    fontWeight: 700
  },
  clauseText: {
    flex: 1,
    color: '#0F172A',
    fontSize: 9.5,
    lineHeight: 1.45
  },
  signatureBlock: {
    borderWidth: 0.65,
    borderColor: '#D8DEE9',
    borderTopWidth: 2,
    borderRadius: 2,
    overflow: 'hidden'
  },
  signatureRow: {
    flexDirection: 'row'
  },
  signatureColumn: {
    width: '50%',
    minHeight: 100,
    padding: 8,
    justifyContent: 'space-between'
  },
  signatureColumnCompact: {
    minHeight: 76,
    padding: 7
  },
  signatureColumnFirst: {
    borderRightWidth: 0.65,
    borderRightColor: '#D8DEE9'
  },
  signatureColumnRtlFirst: {
    borderLeftWidth: 0.65,
    borderLeftColor: '#D8DEE9'
  },
  signatureLabel: {
    color: '#0F172A',
    fontSize: 9,
    fontWeight: 700
  },
  signatureLine: {
    borderTopWidth: 0.65,
    borderTopColor: '#D8DEE9',
    paddingTop: 3,
    color: '#0F172A',
    fontSize: 7.5
  },
  sealBox: {
    width: 64,
    height: 48,
    borderWidth: 0.65,
    borderColor: '#64748B',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'flex-end',
    marginTop: 5
  },
  sealText: {
    color: '#0F172A',
    fontSize: 7,
    textAlign: 'center'
  },
  footer: {
    position: 'absolute',
    bottom: 21,
    left: 28.35,
    right: 28.35,
    paddingTop: 6,
    borderTopWidth: 0.65,
    borderTopColor: '#D8DEE9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  footerContact: {
    color: '#0F172A',
    fontSize: 7.25,
    width: '74%'
  },
  footerAddress: {
    color: '#0F172A',
    fontSize: 7.5,
    fontWeight: 700,
    width: '74%'
  },
  pageNumber: {
    color: '#0F172A',
    fontSize: 7.25,
    width: '26%'
  }
})

const asText = value => {
  if (value === null || value === undefined || value === '') return ''

  if (typeof value === 'boolean') return value ? 'Yes' : 'No'

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value.toLocaleString('en-US', { maximumFractionDigits: 20 }) : ''
  }

  if (typeof value === 'bigint') return value.toString()

  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10)

  if (typeof value === 'object') {
    // Supports common formatted currency/value objects without leaking object text into the PDF.
    const formattedValue = value.formatted ?? value.display ?? value.value

    return formattedValue === value ? '' : asText(formattedValue)
  }

  return String(value)
}

const termText = term => (typeof term === 'string' ? term : asText(term?.text))

const contactLines = companyInfo =>
  [companyInfo?.address, companyInfo?.phone, companyInfo?.email, companyInfo?.website].filter(Boolean)

const primaryTint = color => (/^#[0-9a-f]{6}$/i.test(color) ? `${color}14` : '#EFF6FF')

/**
 * An isolated A4 contract document. It intentionally does not import or alter
 * any existing browser-print components or contract views.
 */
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
  signatures = {}
}) {
  const isRtl = RTL_LOCALES.has(locale)
  const primaryColor = companyInfo.primaryColor || DEFAULT_PRIMARY_COLOR
  const parties = (isRtl ? [partyB, partyA] : [partyA, partyB]).filter(party => party.title || party.name)
  const hasSingleParty = parties.length === 1

  const copy = COPY[locale] || COPY.en

  const directionStyle = {
    direction: isRtl ? 'rtl' : 'ltr',
    textAlign: isRtl ? 'right' : 'left',
    fontFamily: isRtl ? 'Vazirmatn' : 'Helvetica'
  }

  const rowDirectionStyle = { flexDirection: isRtl ? 'row-reverse' : 'row' }

  const partyStyles = isRtl
    ? [styles.partyCardSecond, styles.partyCardFirst]
    : [styles.partyCardFirst, styles.partyCardSecond]

  return (
    <Document title={documentTitle} author={companyInfo.name} language={locale}>
      <Page size='A4' style={[styles.page, directionStyle]}>
        <View style={styles.header} wrap={false}>
          <View style={[styles.headerRow, rowDirectionStyle]}>
            <View style={[styles.brand, rowDirectionStyle]}>
              {companyInfo.logoUrl ? (
                <Image
                  src={companyInfo.logoUrl}
                  style={[styles.logo, { width: 50, height: 50, objectFit: 'contain' }]}
                />
              ) : null}
              <View style={directionStyle}>
                <Text style={styles.companyName}>{asText(companyInfo.name)}</Text>
                {contactLines(companyInfo).map((line, index) => (
                  <Text key={`${line}-${index}`} style={styles.companyContact}>
                    {asText(line)}
                  </Text>
                ))}
              </View>
            </View>
            <View style={[styles.documentIdentity, directionStyle]}>
              <Text style={styles.documentTitle}>{documentTitle}</Text>
              {(contractCode || issueDate) && (
                <Text style={styles.documentMeta}>
                  {[contractCode && `${copy.code}: ${contractCode}`, issueDate && `${copy.issued}: ${issueDate}`]
                    .filter(Boolean)
                    .join('  |  ')}
                </Text>
              )}
            </View>
          </View>
          <View style={[styles.divider, { backgroundColor: primaryColor }]} />
        </View>

        <View style={styles.body}>
          {parties.length > 0 && (
            <View style={styles.section} wrap={false}>
              <View style={[styles.partiesRow, rowDirectionStyle]}>
                {parties.map((party, index) => (
                  <View
                    key={`${party.title || 'party'}-${index}`}
                    style={[
                      styles.partyCard,
                      hasSingleParty ? styles.partyCardFull : partyStyles[index],
                      { borderTopColor: primaryColor }
                    ]}
                  >
                    <Text style={[styles.partyTitle, directionStyle]}>{asText(party.title).toUpperCase()}</Text>
                    <View style={styles.partyBody}>
                      <Text style={[styles.partyName, directionStyle]}>{asText(party.name)}</Text>
                      {(party.details || []).map((detail, detailIndex) => (
                        <View key={`${detail.label}-${detailIndex}`} style={[styles.detailRow, rowDirectionStyle]}>
                          <Text style={[styles.detailLabel, directionStyle]}>{asText(detail.label).toUpperCase()}</Text>
                          <Text style={[styles.detailValue, directionStyle]}>{asText(detail.value)}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          {metadataGrid.length > 0 && (
            <View style={styles.section} wrap={false}>
              <View style={[styles.metadataGrid, rowDirectionStyle]}>
                {metadataGrid.map((item, index) => (
                  <View
                    key={`${item.label}-${index}`}
                    style={[
                      styles.metadataCell,
                      index % 2 === 0 ? (isRtl ? styles.metadataCellRtl : styles.metadataCellLeft) : null,
                      directionStyle
                    ]}
                  >
                    <Text style={styles.metadataLabel}>{asText(item.label).toUpperCase()}</Text>
                    <Text style={styles.metadataValue}>{asText(item.value)}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {asText(description) && (
            <View style={styles.section} wrap={false}>
              <View style={styles.descriptionBox}>
                <Text style={[styles.descriptionText, directionStyle]}>{asText(description)}</Text>
              </View>
            </View>
          )}

          {terms.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, directionStyle]}>{copy.terms}</Text>
              <View style={styles.termsList}>
                {terms.map((term, index) => (
                  <View
                    key={typeof term === 'object' && term?.id ? term.id : index}
                    style={[styles.clause, rowDirectionStyle]}
                    wrap={false}
                  >
                    <Text
                      style={[
                        styles.clauseNumber,
                        directionStyle,
                        isRtl ? { marginLeft: 5, textAlign: 'right' } : null
                      ]}
                    >
                      {index + 1}.
                    </Text>
                    <Text style={[styles.clauseText, directionStyle]}>{termText(term)}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {(signatures.partyALabel || signatures.partyBLabel || signatures.showSealBox) && (
            <View style={[styles.section, { marginTop: 'auto', marginBottom: 0 }]} wrap={false}>
              <Text style={[styles.sectionTitle, directionStyle]}>{copy.signatures}</Text>
              <View style={[styles.signatureBlock, { borderTopColor: primaryColor }]}>
                <View style={[styles.signatureRow, rowDirectionStyle]}>
                  <View
                    style={[
                      styles.signatureColumn,
                      signatures.compact ? styles.signatureColumnCompact : null,
                      isRtl ? styles.signatureColumnRtlFirst : styles.signatureColumnFirst
                    ]}
                  >
                    <Text style={[styles.signatureLabel, directionStyle]}>
                      {asText(isRtl ? signatures.partyBLabel : signatures.partyALabel)}
                    </Text>
                    <Text style={[styles.signatureLine, directionStyle]}>{copy.signatureDate}</Text>
                  </View>
                  <View style={[styles.signatureColumn, signatures.compact ? styles.signatureColumnCompact : null]}>
                    <Text style={[styles.signatureLabel, directionStyle]}>
                      {asText(isRtl ? signatures.partyALabel : signatures.partyBLabel)}
                    </Text>
                    {signatures.showSealBox ? (
                      <View style={[styles.sealBox, { backgroundColor: primaryTint(primaryColor) }]}>
                        <Text style={styles.sealText}>{copy.seal}</Text>
                      </View>
                    ) : null}
                    <Text style={[styles.signatureLine, directionStyle]}>{copy.signatureDate}</Text>
                  </View>
                </View>
              </View>
            </View>
          )}
        </View>

        <View style={[styles.footer, rowDirectionStyle]} fixed>
          <View style={directionStyle}>
            <Text style={styles.footerAddress}>{asText(companyInfo.address)}</Text>
            <Text style={styles.footerContact}>{contactLines(companyInfo).slice(1).join('  •  ')}</Text>
          </View>
          <Text
            style={[styles.pageNumber, directionStyle]}
            render={({ pageNumber, totalPages }) => `${copy.page} ${pageNumber} ${copy.of} ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  )
}

/** Renders the document in an iframe suitable for placement inside a modal or drawer. */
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

/** Provides an immediate browser download without using window.print(). */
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
