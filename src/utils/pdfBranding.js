const DEFAULT_PRIMARY = '#1E293B'
const DEFAULT_SECONDARY = '#0F172A'
const DEFAULT_LOGO = '/images/asantech-logo.svg'

const isHexColor = value => /^#[0-9a-f]{6}$/i.test(String(value || '').trim())

const hexToRgb = hex => {
  const normalized = hex.replace('#', '')

  return {
    red: Number.parseInt(normalized.slice(0, 2), 16),
    green: Number.parseInt(normalized.slice(2, 4), 16),
    blue: Number.parseInt(normalized.slice(4, 6), 16)
  }
}

const toHex = value => value.toString(16).padStart(2, '0')

export const pdfTint = (color, amount = 0.92) => {
  const source = isHexColor(color) ? color : DEFAULT_PRIMARY
  const { red, green, blue } = hexToRgb(source)
  const mix = channel => Math.round(channel + (255 - channel) * amount)

  return `#${toHex(mix(red))}${toHex(mix(green))}${toHex(mix(blue))}`
}

export const resolvePdfAssetUrl = value => {
  const source = typeof value === 'string' && value.trim() ? value.trim() : DEFAULT_LOGO

  if (/^(?:https?:|data:|blob:)/i.test(source) || !source.startsWith('/')) return source

  const baseUrl = (typeof window !== 'undefined' ? window.location.origin : '') || process.env.NEXT_PUBLIC_APP_URL || ''

  return baseUrl ? `${baseUrl.replace(/\/$/, '')}${source}` : source
}

export const getPdfBranding = (setup = {}) => {
  const primary =
    [setup.primaryColorLight, setup.primary_color_light, setup.primaryColor].find(isHexColor) || DEFAULT_PRIMARY

  const secondary =
    [setup.secondaryColorLight, setup.secondary_color_light, setup.secondaryColor].find(isHexColor) || DEFAULT_SECONDARY

  const logoSource = setup.company_logo || setup.lightLogoUrl || setup.logoUrl || DEFAULT_LOGO

  return {
    primary,
    secondary,
    primaryTint: pdfTint(primary),
    secondaryTint: pdfTint(secondary, 0.94),
    logoUrl: resolvePdfAssetUrl(logoSource)
  }
}

export const PDF_BRANDING_DEFAULTS = { primary: DEFAULT_PRIMARY, secondary: DEFAULT_SECONDARY, logoUrl: DEFAULT_LOGO }
