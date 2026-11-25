import 'server-only'

import packageMetadata from '../../../package.json'

import { i18n } from '@/configs/i18n'
import { DEFAULT_BRANDING } from '@/configs/branding'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { getConfiguredBrandingSettings } from '@/libs/systemSettings'
import { getDictionary } from '@/utils/getDictionary'

const HEX_COLOR_PATTERN = /^#(?:[\da-f]{3}|[\da-f]{6})$/i
const SYSTEM_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || packageMetadata.version || 'Unknown'

export const escapeEmailHtml = value =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')

const normalizeColor = (value, fallback) => {
  const candidate = String(value || '').trim()

  if (!HEX_COLOR_PATTERN.test(candidate)) return fallback

  const hex = candidate.slice(1)

  return `#${(hex.length === 3 ? [...hex].map(character => character.repeat(2)).join('') : hex).toUpperCase()}`
}

const mixWithWhite = (color, ratio = 0.9) => {
  const hex = normalizeColor(color, DEFAULT_BRANDING.primaryColorLight).slice(1)
  const channels = [0, 2, 4].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16))

  return `#${channels
    .map(channel =>
      Math.round(channel + (255 - channel) * ratio)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`
}

const getContrastColor = color => {
  const hex = normalizeColor(color, DEFAULT_BRANDING.primaryColorLight).slice(1)
  const [red, green, blue] = [0, 2, 4].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16))
  const luminance = (red * 299 + green * 587 + blue * 114) / 1000

  return luminance > 150 ? '#0F172A' : '#FFFFFF'
}

const resolveLogoUrl = logo => {
  if (!logo) return null

  try {
    const url = new URL(logo, process.env.NEXTAUTH_URL)

    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : null
  } catch {
    return null
  }
}

export const getEmailBranding = async overrides => {
  const [setup, configuredBranding] = await Promise.all([
    overrides || getCompanySetupRecord(),
    getConfiguredBrandingSettings()
  ])

  const primaryColorLight = normalizeColor(
    setup.primaryColorLight || setup.primary_color_light || setup.primaryColor,
    DEFAULT_BRANDING.primaryColorLight
  )

  const secondaryColorLight = normalizeColor(
    setup.secondaryColorLight || setup.secondary_color_light || setup.secondaryColor,
    DEFAULT_BRANDING.secondaryColorLight
  )

  const primaryColorDark = normalizeColor(
    setup.primaryColorDark || setup.primary_color_dark,
    DEFAULT_BRANDING.primaryColorDark
  )

  const secondaryColorDark = normalizeColor(
    setup.secondaryColorDark || setup.secondary_color_dark,
    DEFAULT_BRANDING.secondaryColorDark
  )

  // Email headers always use the primary brand color. Prefer the logo configured for
  // dark surfaces so it remains legible, then fall back to the light-surface logo.
  const configuredDarkLogo = configuredBranding?.darkLogoUrl
  const configuredLightLogo = configuredBranding?.lightLogoUrl
  const isDefaultLogo = logo => logo === DEFAULT_BRANDING.darkLogoUrl || logo === DEFAULT_BRANDING.lightLogoUrl

  const darkLogo = resolveLogoUrl(
    configuredDarkLogo && !isDefaultLogo(configuredDarkLogo)
      ? configuredDarkLogo
      : configuredLightLogo && !isDefaultLogo(configuredLightLogo)
        ? configuredLightLogo
        : null
  )

  return {
    companyName: (setup.id === null ? '' : setup.company_name?.trim()) || 'ERP System',
    companyLogo: darkLogo,
    darkCompanyLogo: darkLogo,
    companyAddress: setup.company_address?.trim() || '',
    companyEmail: setup.company_email?.trim() || '',
    companyPhone: setup.company_phone?.trim() || '',
    primaryColor: primaryColorLight,
    secondaryColor: secondaryColorLight,
    primaryColorDark,
    secondaryColorDark,
    primaryTint: mixWithWhite(primaryColorLight),
    primaryTextColor: getContrastColor(primaryColorLight),
    secondaryTextColor: getContrastColor(secondaryColorLight),
    primaryTextColorDark: getContrastColor(primaryColorDark),
    secondaryTextColorDark: getContrastColor(secondaryColorDark)
  }
}

export const getEmailDirection = (locale, requestedDirection) => {
  if (requestedDirection === 'rtl' || requestedDirection === 'ltr') return requestedDirection

  return i18n.langDirection[locale] === 'rtl' ? 'rtl' : 'ltr'
}

export const getEmailButton = ({ href, label, branding, secondary = false }) => {
  const background = secondary ? branding.secondaryColor : branding.primaryColor
  const color = secondary ? branding.secondaryTextColor : branding.primaryTextColor
  const variant = secondary ? 'secondary' : 'primary'

  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="display:inline-table;margin:24px 0 0;"><tr><td class="email-cta-wrap email-cta-${variant}" style="border-radius:8px;background:${background};"><a class="email-cta email-cta-${variant}" href="${escapeEmailHtml(href)}" style="display:inline-block;padding:13px 22px;border:1px solid ${background};border-radius:8px;background:${background};color:${color};font-size:15px;font-weight:700;line-height:20px;text-decoration:none;">${escapeEmailHtml(label)}</a></td></tr></table>`
}

export const getEmailBadge = ({ label, branding, tone = 'brand' }) => {
  const tones = {
    brand: { background: branding.primaryTint, color: branding.primaryColor, border: branding.primaryColor },
    success: { background: '#ECFDF5', color: '#047857', border: '#A7F3D0' },
    warning: { background: '#FFFBEB', color: '#B45309', border: '#FDE68A' },
    error: { background: '#FEF2F2', color: '#B91C1C', border: '#FECACA' },
    neutral: { background: '#F8FAFC', color: '#475569', border: '#E2E8F0' }
  }

  const selected = tones[tone] || tones.brand

  return `<span style="display:inline-block;padding:5px 10px;border:1px solid ${selected.border};border-radius:999px;background:${selected.background};color:${selected.color};font-size:12px;font-weight:700;line-height:16px;letter-spacing:.02em;">${escapeEmailHtml(label)}</span>`
}

export const getEmailDetailTable = ({ rows }) => `
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="width:100%;border:1px solid #E2E8F0;border-radius:10px;border-collapse:separate;border-spacing:0;overflow:hidden;">
    ${rows
      .map(
        ({ label, value }) => `<tr>
          <td class="detail-label" style="width:34%;padding:12px 16px;border-bottom:1px solid #E2E8F0;background:#F8FAFC;color:#64748B;font-size:13px;line-height:19px;vertical-align:top;">${escapeEmailHtml(label)}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #E2E8F0;color:#1E293B;font-size:14px;font-weight:600;line-height:20px;vertical-align:top;overflow-wrap:anywhere;">${escapeEmailHtml(value || 'Not available')}</td>
        </tr>`
      )
      .join('')}
  </table>
`

export const getEmailNotice = ({ title, content, branding, tone = 'brand' }) => {
  const toneStyles = {
    brand: { background: branding.primaryTint, border: branding.primaryColor, title: branding.primaryColor },
    warning: { background: '#FFFBEB', border: '#F59E0B', title: '#92400E' },
    error: { background: '#FEF2F2', border: '#DC2626', title: '#991B1B' },
    success: { background: '#ECFDF5', border: '#059669', title: '#065F46' },
    neutral: { background: '#F8FAFC', border: '#94A3B8', title: '#334155' }
  }

  const selected = toneStyles[tone] || toneStyles.brand

  return `<div style="margin-top:24px;padding:16px 18px;border:1px solid ${selected.border};border-inline-start:4px solid ${selected.border};border-radius:8px;background:${selected.background};"><div style="margin:0 0 5px;color:${selected.title};font-size:13px;font-weight:700;line-height:18px;">${escapeEmailHtml(title)}</div><div style="color:#475569;font-size:14px;line-height:21px;">${escapeEmailHtml(content)}</div></div>`
}

const getFooterContact = branding =>
  [branding.companyAddress, branding.companyEmail, branding.companyPhone]
    .filter(Boolean)
    .map(escapeEmailHtml)
    .join(' &nbsp;&bull;&nbsp; ')

export const getBaseEmailTemplate = ({
  branding,
  locale = 'en',
  direction,
  preheader = '',
  eyebrow = '',
  title,
  reference = '',
  content,
  footer = {},
  generatedAt = new Date()
}) => {
  const dir = getEmailDirection(locale, direction)
  const textAlign = dir === 'rtl' ? 'right' : 'left'
  const contact = getFooterContact(branding)
  const timestamp = generatedAt.toISOString()
  const headerTextColor = branding.primaryTextColor

  const logo = branding.companyLogo
    ? `<img class="email-logo email-logo-light" src="${escapeEmailHtml(branding.companyLogo)}" width="150" alt="${escapeEmailHtml(branding.companyName)}" style="display:block;max-width:150px;max-height:52px;width:auto;height:auto;border:0;${dir === 'rtl' ? 'margin-left:auto;' : 'margin-right:auto;'}" />
       <img class="email-logo email-logo-dark" src="${escapeEmailHtml(branding.darkCompanyLogo || branding.companyLogo)}" width="150" alt="${escapeEmailHtml(branding.companyName)}" style="display:none;max-width:150px;max-height:52px;width:auto;height:auto;border:0;${dir === 'rtl' ? 'margin-left:auto;' : 'margin-right:auto;'}" />`
    : `<div style="color:#FFFFFF;font-size:18px;font-weight:700;line-height:24px;">${escapeEmailHtml(branding.companyName)}</div>`

  return `<!doctype html>
<html lang="${escapeEmailHtml(locale)}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="x-apple-disable-message-reformatting" />
  <title>${escapeEmailHtml(title)}</title>
  <style>
    body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}table,td{mso-table-lspace:0;mso-table-rspace:0}table{border-collapse:collapse!important}.email-cta:hover{filter:brightness(.9)}.rich-content a{color:${branding.primaryColor};font-weight:600}.rich-content p{margin:0 0 12px}.rich-content p:last-child{margin-bottom:0}.rich-content pre,.rich-content code{white-space:pre-wrap;overflow-wrap:anywhere}.rich-content blockquote{margin:14px 0;padding:10px 16px;border-inline-start:3px solid ${branding.primaryColor};background:${branding.primaryTint}}
    @media (prefers-color-scheme:dark){body,.email-page{background:#111827!important;color:#F8FAFC!important}.email-card{border-color:#334155!important;background:#1E293B!important}.email-header{background:${branding.primaryColorDark}!important;color:${branding.primaryTextColorDark}!important}.email-stripe{background:${branding.secondaryColorDark}!important}.email-logo-light{display:none!important}.email-logo-dark{display:block!important}.email-eyebrow{color:${branding.primaryTextColorDark}!important;opacity:1!important}.email-header-title{color:${branding.primaryTextColorDark}!important}.email-content{background:#1E293B!important;color:#F8FAFC!important}.email-content p{color:#E2E8F0!important}.email-footer{border-color:#334155!important;background:#111827!important}.email-footer-company{color:#F8FAFC!important}.email-footer-contact,.email-footer-meta{color:#CBD5E1!important}.email-cta-primary{background:${branding.primaryColorDark}!important;border-color:${branding.primaryColorDark}!important;color:${branding.primaryTextColorDark}!important}.email-cta-secondary{background:${branding.secondaryColorDark}!important;border-color:${branding.secondaryColorDark}!important;color:${branding.secondaryTextColorDark}!important}.email-cta-wrap.email-cta-primary{background:${branding.primaryColorDark}!important}.email-cta-wrap.email-cta-secondary{background:${branding.secondaryColorDark}!important}.rich-content a{color:${branding.secondaryColorDark}!important}.rich-content blockquote{border-color:${branding.primaryColorDark}!important;background:#1E293B!important}}
    @media only screen and (max-width:620px){.email-shell{padding:16px 8px!important}.email-card{border-radius:10px!important}.email-header,.email-content{padding:22px 20px!important}.detail-label{width:38%!important}.email-footer{padding:20px 16px!important}}
  </style>
</head>
<body class="email-page" style="margin:0;padding:0;background:#F8FAFC;color:#1E293B;font-family:Arial,'Helvetica Neue',sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeEmailHtml(preheader)}</div>
  <table class="email-page" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;background:#F8FAFC;">
    <tr><td class="email-shell" align="center" style="padding:32px 16px;">
      <table class="email-card" role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" dir="${dir}" style="width:100%;max-width:600px;border:1px solid #E2E8F0;border-radius:12px;background:#FFFFFF;overflow:hidden;text-align:${textAlign};">
        <tr><td class="email-stripe" style="height:6px;background:${branding.secondaryColor};font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td class="email-header" style="padding:24px 30px;background:${branding.primaryColor};color:${headerTextColor};">
          ${logo}
          <div style="margin-top:22px;">
            ${eyebrow ? `<div class="email-eyebrow" style="margin-bottom:7px;color:${headerTextColor};font-size:12px;font-weight:700;line-height:17px;letter-spacing:.08em;text-transform:uppercase;opacity:.88;">${escapeEmailHtml(eyebrow)}</div>` : ''}
            ${reference ? `<div style="margin-bottom:10px;">${getEmailBadge({ label: reference, branding, tone: 'neutral' })}</div>` : ''}
            <h1 class="email-header-title" style="margin:0;color:${headerTextColor};font-size:25px;font-weight:700;line-height:33px;">${escapeEmailHtml(title)}</h1>
          </div>
        </td></tr>
        <tr><td class="email-content" style="padding:30px;color:#1E293B;font-size:15px;line-height:24px;">${content}</td></tr>
        <tr><td class="email-footer" style="padding:22px 30px;border-top:1px solid #E2E8F0;background:#F8FAFC;text-align:center;">
          <div class="email-footer-company" style="color:#334155;font-size:13px;font-weight:700;line-height:19px;">${escapeEmailHtml(branding.companyName)}</div>
          ${contact ? `<div class="email-footer-contact" style="margin-top:5px;color:#64748B;font-size:12px;line-height:18px;">${contact}</div>` : ''}
          <div class="email-footer-meta" style="margin-top:14px;color:#64748B;font-size:11px;line-height:17px;">${escapeEmailHtml(footer.automated || 'This is an automated system email. Please do not reply directly to this message.')}</div>
          <div class="email-footer-meta" style="margin-top:5px;color:#94A3B8;font-size:10px;line-height:16px;">${escapeEmailHtml(footer.confidential || 'Confidential system communication')} &bull; ${escapeEmailHtml(footer.generated || 'Generated')} ${escapeEmailHtml(timestamp)} &bull; ${escapeEmailHtml(footer.systemVersion || 'System')} v${escapeEmailHtml(SYSTEM_VERSION)}</div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

export const renderBrandedEmail = async options => {
  const locale = i18n.locales.includes(options.locale) ? options.locale : i18n.defaultLocale

  const [branding, dictionary] = await Promise.all([
    options.branding?.primaryColor ? options.branding : getEmailBranding(options.branding),
    getDictionary(locale)
  ])

  return getBaseEmailTemplate({
    ...options,
    locale,
    branding,
    footer: options.footer || dictionary.emailTemplates?.footer
  })
}
