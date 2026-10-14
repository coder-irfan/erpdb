'use client'

import { Image, StyleSheet, Text, View } from '@react-pdf/renderer'

import { getPdfBranding } from '@/utils/pdfBranding'

const styles = StyleSheet.create({
  header: {
    alignItems: 'flex-start',
    borderBottomWidth: 0.5,
    justifyContent: 'space-between',
    marginBottom: 11,
    paddingBottom: 7
  },
  text: { width: '74%' },
  company: { color: '#475569', fontSize: 7.5, fontWeight: 700, marginBottom: 2 },
  title: { fontSize: 13, fontWeight: 700, letterSpacing: 0.4, marginBottom: 4 },
  subtitle: { color: '#475569', fontSize: 7 },
  logo: { width: 92, height: 42, objectFit: 'contain' }
})

const FinanceReportPdfHeader = ({ setup, title, subtitle, isRtl = false }) => {
  const branding = getPdfBranding(setup)

  return (
    <View
      style={[
        styles.header,
        { flexDirection: isRtl ? 'row-reverse' : 'row', alignItems: 'flex-start', borderBottomColor: branding.primary }
      ]}
      wrap={false}
    >
      <View style={styles.text}>
        {setup?.company_name ? (
          <Text style={[styles.company, { color: branding.primary, textAlign: isRtl ? 'right' : 'left' }]}>
            {setup.company_name}
          </Text>
        ) : null}
        <Text style={[styles.title, { color: branding.primary, textAlign: isRtl ? 'right' : 'left' }]}>{title}</Text>
        <Text style={[styles.subtitle, { textAlign: isRtl ? 'right' : 'left' }]}>{subtitle}</Text>
      </View>
      <Image src={branding.logoUrl} style={styles.logo} />
    </View>
  )
}

export default FinanceReportPdfHeader
