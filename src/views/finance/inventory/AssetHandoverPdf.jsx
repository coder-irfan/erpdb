'use client'

import { Document, Font, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'

import { formatDisplayDate } from '@/utils/afghanDate'
import { getLetterheadPagePadding } from '@/utils/letterheadLayout'
import { getPdfBranding } from '@/utils/pdfBranding'

const VAZIRMATN_REGULAR_URL =
  'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Regular.ttf'

const VAZIRMATN_BOLD_URL = 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/ttf/Vazirmatn-Bold.ttf'

Font.register({
  family: 'VazirmatnAssetHandover',
  fonts: [
    { src: VAZIRMATN_REGULAR_URL, fontWeight: 400 },
    { src: VAZIRMATN_BOLD_URL, fontWeight: 700 }
  ]
})

const RTL_LOCALES = new Set(['fa', 'ps'])
const EMPTY_VALUE = '—'
const DEFAULT_LETTERHEAD_PATH = '/images/letterhead.png'

const styles = StyleSheet.create({
  page: { paddingTop: 0, paddingRight: 36, paddingBottom: 0, paddingLeft: 36, color: '#172033', fontSize: 9.2 },
  letterhead: { position: 'absolute', top: 0, left: 0, width: 595.28, height: 841.89, objectFit: 'fill' },
  body: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 9 },
  title: { width: '64%', fontSize: 14, fontWeight: 700, letterSpacing: 0.35 },
  dateBox: { width: '34%', textAlign: 'right' },
  localDate: { fontSize: 8.2, marginBottom: 2 },
  englishDate: { fontSize: 8.2 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 0.5, borderLeftWidth: 0.5, marginBottom: 11 },
  meta: { width: '33.333%', minHeight: 37, padding: 5, borderRightWidth: 0.5, borderBottomWidth: 0.5 },
  metaLabel: { color: '#475569', fontSize: 7.6, fontWeight: 700, textTransform: 'uppercase', marginBottom: 2 },
  metaValue: { fontSize: 9, fontWeight: 700 },
  sectionTitle: { marginBottom: 5, fontSize: 8.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5, marginBottom: 10 },
  row: { flexDirection: 'row' },
  headerCell: {
    padding: 5,
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    fontSize: 7.2,
    fontWeight: 700,
    textTransform: 'uppercase'
  },
  cell: { minHeight: 25, padding: 5, borderRightWidth: 0.5, borderBottomWidth: 0.5, fontSize: 8.2 },
  evenCell: { backgroundColor: '#f8fafc' },
  center: { textAlign: 'center' },
  acknowledgement: { borderWidth: 0.5, padding: 7, marginBottom: 10 },
  acknowledgementText: { color: '#334155', fontSize: 8.8, lineHeight: 1.45 },
  signatures: { flexDirection: 'row', gap: 12, marginTop: 'auto', paddingTop: 4, paddingBottom: 24 },
  signature: { width: '50%', minHeight: 87, borderWidth: 0.5, borderRadius: 3, padding: 7 },
  signatureTitle: { fontSize: 8.6, fontWeight: 700, marginBottom: 19 },
  signatureLine: { borderTopWidth: 0.5, paddingTop: 4, color: '#475569', fontSize: 7.7 },
  fingerprint: {
    width: 62,
    height: 48,
    borderWidth: 0.5,
    borderStyle: 'dashed',
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
    color: '#64748b',
    fontSize: 7.2,
    textAlign: 'center'
  },
  fingerprintRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  footer: {
    position: 'absolute',
    bottom: 31,
    left: 0,
    right: 0,
    borderTopWidth: 0.5,
    paddingTop: 5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    color: '#64748b',
    fontSize: 7.5
  }
})

const display = value => (value === null || value === undefined || value === '' ? EMPTY_VALUE : String(value))

const resolveAssetUrl = value => {
  const url = typeof value === 'string' && value.trim() ? value.trim() : DEFAULT_LETTERHEAD_PATH

  if (!url.startsWith('/')) return url
  const base = typeof window !== 'undefined' ? window.location.origin : process.env.NEXT_PUBLIC_APP_URL || ''

  return base ? `${base.replace(/\/$/, '')}${url}` : url
}

const AssetHandoverPdf = ({ handover, setup = {}, locale = 'en', dictionary = {} }) => {
  const labels = dictionary.handover || {}
  const isRtl = RTL_LOCALES.has(locale)
  const rowStyle = { flexDirection: isRtl ? 'row-reverse' : 'row' }

  const bodyStyle = {
    direction: isRtl ? 'rtl' : 'ltr',
    fontFamily: isRtl ? 'VazirmatnAssetHandover' : 'Helvetica',
    textAlign: isRtl ? 'right' : 'left'
  }

  const branding = getPdfBranding(setup)
  const issuedBy = handover.created_by_user?.name || setup.signatory_name || setup.company_name || setup.app_name

  const columns = [
    { label: '#', width: '8%', value: (_, index) => index + 1, align: 'center' },
    { label: labels.item || 'Asset', width: '37%', value: item => item.item_name },
    {
      label: labels.assetTag || 'Asset Tag / Serial No.',
      width: '27%',
      value: item => [item.sku_code, item.asset_tag].filter(Boolean).join(' · ')
    },
    { label: labels.quantity || 'Quantity', width: '10%', value: item => item.quantity, align: 'center' },
    {
      label: labels.condition || 'Condition',
      width: '18%',
      value: item => labels.conditions?.[item.condition] || item.condition,
      align: 'center'
    }
  ]

  return (
    <Document
      title={`${labels.title || 'Asset Handover'} ${handover.handover_number}`}
      author={setup.company_name || 'Company'}
      language={locale}
    >
      <Page size='A4' orientation='portrait' style={[styles.page, bodyStyle, getLetterheadPagePadding(setup)]}>
        <Image
          fixed
          src={resolveAssetUrl(setup.letterhead_url || setup.company_letterhead_url)}
          style={styles.letterhead}
        />
        <View style={styles.body}>
          <View style={[styles.header, rowStyle]} wrap={false}>
            <Text style={[styles.title, { color: branding.primary }]}>{labels.title || 'ASSET HANDOVER'}</Text>
            <View style={styles.dateBox}>
              <Text style={[styles.localDate, { fontFamily: 'VazirmatnAssetHandover', direction: 'rtl' }]}>
                {formatDisplayDate(handover.issued_at, 'fa', { dateStyle: 'long' })}
              </Text>
              <Text style={styles.englishDate}>
                {formatDisplayDate(handover.issued_at, 'en', { dateStyle: 'long' })}
              </Text>
            </View>
          </View>

          <View style={[styles.metaGrid, rowStyle, { borderColor: branding.primary }]} wrap={false}>
            {[
              [labels.reference || 'Handover No.', handover.handover_number],
              [labels.issuedTo || 'Issued To', handover.staff?.full_name],
              [labels.issuedDate || 'Issued Date', formatDisplayDate(handover.issued_at, locale)],
              [labels.recipient || 'Receiving Staff Member', handover.staff?.position],
              [labels.issuedBy || 'Issued By', issuedBy],
              [labels.itemCount || 'Assets', handover.items?.length || 0]
            ].map(([label, value]) => (
              <View
                key={label}
                style={[styles.meta, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]}
              >
                <Text style={styles.metaLabel}>{display(label)}</Text>
                <Text style={styles.metaValue}>{display(value)}</Text>
              </View>
            ))}
          </View>

          <Text style={[styles.sectionTitle, { color: branding.primary }]}>
            {labels.items || 'Assets to Hand Over'}
          </Text>
          <View style={[styles.table, { borderColor: branding.primary }]}>
            <View style={[styles.row, rowStyle]}>
              {columns.map(column => (
                <Text
                  key={column.label}
                  style={[
                    styles.headerCell,
                    {
                      width: column.width,
                      borderColor: branding.primary,
                      backgroundColor: branding.primaryTint,
                      color: branding.primary
                    },
                    column.align === 'center' ? styles.center : null
                  ]}
                >
                  {column.label}
                </Text>
              ))}
            </View>
            {(handover.items || []).map((item, index) => (
              <View key={item.id || index} style={[styles.row, rowStyle]} wrap={false}>
                {columns.map(column => (
                  <Text
                    key={column.label}
                    style={[
                      styles.cell,
                      { width: column.width },
                      index % 2 ? styles.evenCell : null,
                      column.align === 'center' ? styles.center : null
                    ]}
                  >
                    {display(column.value(item, index))}
                  </Text>
                ))}
              </View>
            ))}
          </View>

          <View
            style={[styles.acknowledgement, { borderColor: branding.primary, backgroundColor: branding.primaryTint }]}
            wrap={false}
          >
            <Text style={[styles.sectionTitle, { color: branding.primary }]}>{labels.notes || 'Acknowledgement'}</Text>
            <Text style={styles.acknowledgementText}>{labels.acknowledgement}</Text>
            {handover.notes && <Text style={[styles.acknowledgementText, { marginTop: 5 }]}>{handover.notes}</Text>}
          </View>

          <View style={[styles.signatures, rowStyle]} wrap={false}>
            <View style={[styles.signature, { borderColor: branding.primary }]}>
              <Text style={styles.signatureTitle}>{labels.recipientSignature || 'Recipient Signature'}</Text>
              <View style={styles.fingerprintRow}>
                <Text style={[styles.signatureLine, { width: '60%', borderColor: branding.primary }]}>
                  {handover.staff?.full_name || EMPTY_VALUE}
                </Text>
                <View style={[styles.fingerprint, { borderColor: branding.primary }]}>
                  <Text>{labels.fingerprint || 'Fingerprint'}</Text>
                </View>
              </View>
            </View>
            <View style={[styles.signature, { borderColor: branding.primary }]}>
              <Text style={styles.signatureTitle}>{labels.issuerSignature || 'Issued By / Authorized Signature'}</Text>
              <Text style={[styles.signatureLine, { marginTop: 39, borderColor: branding.primary }]}>{issuedBy}</Text>
            </View>
          </View>
        </View>
        <View style={[styles.footer, rowStyle, { borderColor: branding.primary }]} fixed>
          <Text>{handover.handover_number}</Text>
          <Text>{`${dictionary.print?.page || 'Page'} 1 ${dictionary.print?.of || 'of'} 1`}</Text>
        </View>
      </Page>
    </Document>
  )
}

export default AssetHandoverPdf
