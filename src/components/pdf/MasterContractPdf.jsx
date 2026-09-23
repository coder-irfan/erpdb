'use client'

import {
  Document,
  Font,
  Image,
  Page,
  PDFDownloadLink,
  PDFViewer,
  StyleSheet,
  Text,
  View
} from '@react-pdf/renderer'

const VAZIRMATN_REGULAR_URL =
  'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf'

const VAZIRMATN_BOLD_URL =
  'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf'

Font.register({
  family: 'Vazirmatn',
  fonts: [
    { src: VAZIRMATN_REGULAR_URL, fontWeight: 400 },
    { src: VAZIRMATN_BOLD_URL, fontWeight: 700 }
  ]
})

const RTL_LOCALES = new Set(['fa', 'ps'])
const DARK_LINE = '#515151'
const MAIN_TEXT = '#0F172A'
const EMPTY_VALUE = '—'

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
    signatureDate: 'لاسلیک / نېټه',
    seal: 'رسمي مهر',
    page: 'پاڼه',
    of: 'له'
  }
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 24,
    paddingRight: 28.35,
    paddingBottom: 56,
    paddingLeft: 28.35,
    color: MAIN_TEXT,
    fontFamily: 'Helvetica',
    fontSize: 9,
    lineHeight: 1.35
  },
  header: {
    alignItems: 'center',
    marginBottom: 10
  },
  logo: {
    width: 50,
    height: 50,
    objectFit: 'contain',
    marginBottom: 4
  },
  companyName: {
    color: MAIN_TEXT,
    fontSize: 10.5,
    fontWeight: 700,
    textAlign: 'center'
  },
  companyContact: {
    color: MAIN_TEXT,
    fontSize: 7.5,
    marginTop: 2,
    textAlign: 'center'
  },
  headerDivider: {
    alignSelf: 'stretch',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    marginTop: 8
  },
  body: {
    flex: 1
  },
  titleBand: {
    marginBottom: 8
  },
  documentTitle: {
    color: MAIN_TEXT,
    fontSize: 12.5,
    fontWeight: 700
  },
  documentMeta: {
    color: MAIN_TEXT,
    fontSize: 8,
    marginTop: 2
  },
  section: {
    marginBottom: 8
  },
  sectionTitle: {
    color: MAIN_TEXT,
    fontSize: 9.5,
    fontWeight: 700,
    marginBottom: 4
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap'
  },
  detailCell: {
    minHeight: 34,
    borderWidth: 1,
    borderColor: DARK_LINE,
    paddingHorizontal: 5,
    paddingVertical: 4
  },
  detailCellLabel: {
    color: MAIN_TEXT,
    fontSize: 7,
    fontWeight: 700,
    letterSpacing: 0.2,
    marginBottom: 2
  },
  detailCellValue: {
    color: MAIN_TEXT,
    fontSize: 9,
    fontWeight: 700,
    lineHeight: 1.25
  },
  termsBox: {
    borderWidth: 1,
    borderColor: DARK_LINE,
    paddingHorizontal: 7,
    paddingVertical: 6
  },
  termsText: {
    color: MAIN_TEXT,
    fontSize: 9,
    lineHeight: 1.4
  },
  termBullet: {
    color: MAIN_TEXT,
    fontSize: 8.75,
    lineHeight: 1.35,
    marginTop: 2
  },
  clause: {
    flexDirection: 'row',
    marginBottom: 3
  },
  clauseNumber: {
    width: 16,
    color: MAIN_TEXT,
    fontSize: 8.25,
    fontStyle: 'italic'
  },
  clauseText: {
    flex: 1,
    color: MAIN_TEXT,
    fontSize: 8.25,
    fontStyle: 'italic',
    lineHeight: 1.3
  },
  signatureSection: {
    borderTopWidth: 1,
    borderTopColor: DARK_LINE,
    paddingTop: 7,
    marginTop: 'auto'
  },
  signatureHeading: {
    color: MAIN_TEXT,
    fontSize: 9.5,
    fontWeight: 700,
    marginBottom: 5
  },
  signatureRow: {
    flexDirection: 'row'
  },
  signatureColumn: {
    width: '50%',
    minHeight: 58,
    paddingRight: 12,
    justifyContent: 'space-between'
  },
  signatureColumnSecond: {
    paddingLeft: 12,
    paddingRight: 0
  },
  signatureLabel: {
    color: MAIN_TEXT,
    fontSize: 8.5,
    fontWeight: 700
  },
  signatureLine: {
    borderTopWidth: 0.75,
    borderTopColor: DARK_LINE,
    paddingTop: 3,
    color: MAIN_TEXT,
    fontSize: 7.25
  },
  sealBox: {
    width: 60,
    height: 40,
    borderWidth: 0.75,
    borderColor: DARK_LINE,
    borderStyle: 'dashed',
    alignItems: 'center',
    alignSelf: 'flex-end',
    justifyContent: 'center',
    marginBottom: 3
  },
  sealText: {
    color: MAIN_TEXT,
    fontSize: 7,
    textAlign: 'center'
  },
  footer: {
    position: 'absolute',
    bottom: 20,
    left: 28.35,
    right: 28.35,
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  footerAddress: {
    color: MAIN_TEXT,
    fontSize: 7.25,
    width: '76%'
  },
  pageNumber: {
    color: MAIN_TEXT,
    fontSize: 7.25,
    textAlign: 'right',
    width: '24%'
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
          {logoUrl ? <Image src={logoUrl} style={[styles.logo, { width: 50, height: 50, objectFit: 'contain' }]} /> : null}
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
                  <View key={`${field.label}-${index}`} style={[styles.detailCell, { width: cellWidth }, directionStyle]}>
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
                  <Text key={typeof term === 'object' && term?.id ? term.id : index} style={[styles.termBullet, directionStyle]}>
                    • {termText(term)}
                  </Text>
                ))}
              </View>
            </View>
          )}

          {legalClauses.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, directionStyle]}>{copy.clauses}</Text>
              {legalClauses.map((clause, index) => (
                <View key={typeof clause === 'object' && clause?.id ? clause.id : index} style={[styles.clause, rowDirectionStyle]} wrap={false}>
                  <Text style={[styles.clauseNumber, directionStyle, isRtl ? { marginLeft: 4 } : null]}>{index + 1}.</Text>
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
                  <Text style={[styles.signatureLabel, directionStyle]}>{asText(isRtl ? signatures.partyBLabel : signatures.partyALabel)}</Text>
                  <Text style={[styles.signatureLine, directionStyle]}>{copy.signatureDate}</Text>
                </View>
                <View style={styles.signatureColumnSecond}>
                  <Text style={[styles.signatureLabel, directionStyle]}>{asText(isRtl ? signatures.partyALabel : signatures.partyBLabel)}</Text>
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

export function MasterContractPdfPreview({ viewerStyle, viewerTitle = 'Contract PDF preview', showToolbar = true, ...documentProps }) {
  return (
    <PDFViewer title={viewerTitle} showToolbar={showToolbar} style={{ width: '100%', height: '100%', border: 0, ...viewerStyle }}>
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
