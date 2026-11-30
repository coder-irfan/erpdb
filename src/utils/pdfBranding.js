const DEFAULT_PRIMARY = '#1E293B'
const DEFAULT_SECONDARY = '#0F172A'

export const DEFAULT_LOGO_PATH = '/images/asantech-logo.png'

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
  const source = typeof value === 'string' && value.trim() ? value.trim() : DEFAULT_LOGO_PATH

  if (/^(?:https?:|data:|blob:|file:)/i.test(source)) return source

  const baseUrl = (typeof window !== 'undefined' ? window.location.origin : '') || process.env.NEXT_PUBLIC_APP_URL || ''

  if (source.startsWith('/')) return baseUrl ? `${baseUrl.replace(/\/$/, '')}${source}` : source

  const relativePath = source.replace(/^\.\//, '')

  return baseUrl ? `${baseUrl.replace(/\/$/, '')}/${relativePath}` : `/${relativePath}`
}

export const getPdfBranding = (setup = {}) => {
  const primary =
    [setup.primaryColorLight, setup.primary_color_light, setup.primaryColor].find(isHexColor) || DEFAULT_PRIMARY

  const secondary =
    [setup.secondaryColorLight, setup.secondary_color_light, setup.secondaryColor].find(isHexColor) || DEFAULT_SECONDARY

  // Printed documents must use the dedicated print/report logo first. The UI's
  // light logo can be a white-on-transparent asset, which disappears on the
  // white PDF background when it takes precedence.
  const logoSource = setup.company_logo || setup.print_logo || setup.lightLogoUrl || setup.logoUrl || setup.logo || DEFAULT_LOGO_PATH

  return {
    primary,
    secondary,
    primaryTint: pdfTint(primary),
    secondaryTint: pdfTint(secondary, 0.94),
    logoUrl: resolvePdfAssetUrl(logoSource) || resolvePdfAssetUrl(DEFAULT_LOGO_PATH)
  }
}

export const PDF_BRANDING_DEFAULTS = {
  primary: DEFAULT_PRIMARY,
  secondary: DEFAULT_SECONDARY,
  logoUrl: DEFAULT_LOGO_PATH
}
