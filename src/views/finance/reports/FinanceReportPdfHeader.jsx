'use client'

import { StyleSheet, Text, View } from '@react-pdf/renderer'

import { getPdfBranding, pdfTint } from '@/utils/pdfBranding'

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    borderBottomWidth: 0.5,
    justifyContent: 'space-between',
    marginBottom: 11,
    paddingBottom: 7
  },
  text: { width: '100%' },
  title: { fontSize: 14, fontWeight: 700, letterSpacing: 0.4, marginBottom: 4 },
  subtitle: { color: '#000000', fontSize: 8 }
})

export const getFinanceReportPdfTheme = setup => {
  const branding = getPdfBranding(setup)

  return {
    primary: branding.primary,
    ink: '#000000',
    border: '#000000',
    headerTint: pdfTint(branding.primary, 0.86),
    rowTint: pdfTint(branding.primary, 0.94)
  }
}

const FinanceReportPdfHeader = ({ setup, title, subtitle, isRtl = false }) => {
  const theme = getFinanceReportPdfTheme(setup)

  return (
    <View
      style={[
        styles.header,
        { flexDirection: isRtl ? 'row-reverse' : 'row', alignItems: 'flex-start', borderBottomColor: theme.primary }
      ]}
      wrap={false}
    >
      <View style={styles.text}>
        <Text style={[styles.title, { color: theme.primary, textAlign: 'center' }]}>{title}</Text>
        <Text style={[styles.subtitle, { textAlign: 'center' }]}>{subtitle}</Text>
      </View>
    </View>
  )
}

export default FinanceReportPdfHeader
