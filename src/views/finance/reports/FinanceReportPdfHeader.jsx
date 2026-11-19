'use client'

import { StyleSheet, Text, View } from '@react-pdf/renderer'

import { getPdfBranding } from '@/utils/pdfBranding'

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    borderBottomWidth: 0.5,
    justifyContent: 'space-between',
    marginBottom: 11,
    paddingBottom: 7
  },
  text: { width: '100%' },
  title: { fontSize: 13, fontWeight: 700, letterSpacing: 0.4, marginBottom: 4 },
  subtitle: { color: '#475569', fontSize: 7 }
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
        <Text style={[styles.title, { color: branding.primary, textAlign: 'center' }]}>{title}</Text>
        <Text style={[styles.subtitle, { textAlign: 'center' }]}>{subtitle}</Text>
      </View>
    </View>
  )
}

export default FinanceReportPdfHeader
