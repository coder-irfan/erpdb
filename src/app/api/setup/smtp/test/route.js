import { authorizeAction } from '@/libs/actionAuthorization'
import { i18n } from '@/configs/i18n'
import {
  escapeEmailHtml,
  getEmailBadge,
  getEmailBranding,
  getEmailNotice,
  renderBrandedEmail
} from '@/libs/email/template'
import { prisma } from '@/libs/prisma'
import {
  createSmtpTransport,
  formatFromAddress,
  getDatabaseSmtpTransport,
  SMTP_CONFIG_ID,
  SMTP_TEST_PERMISSIONS,
  SMTP_PASSWORD_MASK
} from '@/libs/smtpConfig'
import { decryptSmtpPassword } from '@/libs/smtpEncryption'
import { getDictionary } from '@/utils/getDictionary'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const errorResponse = (error, status, code, details) =>
  Response.json({ success: false, error, code, ...(details && { details }) }, { status })

const resolveCandidateTransport = async candidate => {
  if (!candidate) return getDatabaseSmtpTransport()

  const smtpHost = typeof candidate.smtpHost === 'string' ? candidate.smtpHost.trim() : ''
  const smtpPort = Number(candidate.smtpPort)
  const smtpUser = typeof candidate.smtpUser === 'string' ? candidate.smtpUser.trim() : ''
  const emailFromName = typeof candidate.emailFromName === 'string' ? candidate.emailFromName.trim() : ''

  const emailFromAddress =
    typeof candidate.emailFromAddress === 'string' ? candidate.emailFromAddress.trim().toLowerCase() : ''

  if (candidate.isSmtpActive === false) {
    throw new Error('SMTP settings are inactive. Enable them before sending a test email.')
  }

  if (
    !smtpHost ||
    !Number.isInteger(smtpPort) ||
    smtpPort < 1 ||
    smtpPort > 65535 ||
    typeof candidate.smtpSecure !== 'boolean' ||
    !smtpUser ||
    !emailFromName ||
    !EMAIL_PATTERN.test(emailFromAddress)
  ) {
    throw new Error('The saved SMTP settings are incomplete.')
  }

  let smtpPass = typeof candidate.smtpPass === 'string' ? candidate.smtpPass : ''

  if (smtpPass === SMTP_PASSWORD_MASK) {
    const stored = await prisma.smtpconfig.findUnique({
      where: { id: SMTP_CONFIG_ID },
      select: { smtpPass: true }
    })

    if (!stored?.smtpPass) throw new Error('Save SMTP settings before sending a test email.')

    smtpPass = decryptSmtpPassword(stored.smtpPass)
  }

  if (!smtpPass) throw new Error('The saved SMTP settings are incomplete.')

  const config = {
    source: 'candidate',
    smtpHost,
    smtpPort,
    smtpSecure: candidate.smtpSecure,
    smtpUser,
    smtpPass,
    emailFromName,
    emailFromAddress
  }

  return { config, transporter: createSmtpTransport(config) }
}

const describeSmtpError = error => {
  const code = String(error?.code || 'SMTP_TEST_FAILED')
  const responseCode = Number.isInteger(error?.responseCode) ? error.responseCode : null

  if (code === 'EAUTH' || responseCode === 535) {
    return {
      code: 'SMTP_AUTH_FAILED',
      message: 'SMTP authentication failed. Check the username, app password, and provider access settings.',
      details: { smtpCode: code, responseCode }
    }
  }

  if (['ECONNECTION', 'ECONNREFUSED', 'ETIMEDOUT', 'ESOCKET', 'EDNS'].includes(code)) {
    return {
      code: 'SMTP_CONNECTION_FAILED',
      message: 'The SMTP server could not be reached. Check the host, port, TLS setting, firewall, and DNS.',
      details: { smtpCode: code, responseCode }
    }
  }

  if (code === 'EENVELOPE' || (responseCode && responseCode >= 500)) {
    return {
      code: 'SMTP_ADDRESS_REJECTED',
      message: 'The SMTP server rejected the sender or recipient address.',
      details: { smtpCode: code, responseCode }
    }
  }

  const configurationMessage = String(error?.message || '')

  if (
    configurationMessage.startsWith('SMTP_ENCRYPTION_KEY') ||
    configurationMessage.startsWith('The stored SMTP password')
  ) {
    return {
      code: 'SMTP_DECRYPTION_FAILED',
      message: configurationMessage,
      details: { smtpCode: code, responseCode }
    }
  }

  if (configurationMessage.startsWith('SMTP settings are inactive')) {
    return { code: 'SMTP_INACTIVE', message: configurationMessage, details: { smtpCode: code, responseCode } }
  }

  if (
    configurationMessage.startsWith('Save SMTP settings') ||
    configurationMessage.startsWith('The saved SMTP settings')
  ) {
    return { code: 'SMTP_NOT_CONFIGURED', message: configurationMessage, details: { smtpCode: code, responseCode } }
  }

  return {
    code: 'SMTP_TEST_FAILED',
    message: 'The SMTP test failed. Review the saved connection details and try again.',
    details: { smtpCode: code, responseCode }
  }
}

export async function POST(request) {
  const authorization = await authorizeAction(SMTP_TEST_PERMISSIONS)

  if (!authorization.authorized) {
    return errorResponse(
      authorization.code === 'FORBIDDEN'
        ? 'You do not have permission to test company SMTP settings.'
        : authorization.error,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )
  }

  let payload

  try {
    payload = await request.json()
  } catch {
    return errorResponse('The SMTP test request is invalid.', 400, 'INVALID_REQUEST')
  }

  const recipientEmail = typeof payload?.recipientEmail === 'string' ? payload.recipientEmail.trim().toLowerCase() : ''
  const locale = i18n.locales.includes(payload?.locale) ? payload.locale : i18n.defaultLocale

  if (!EMAIL_PATTERN.test(recipientEmail) || recipientEmail.length > 191) {
    return errorResponse('Enter a valid test recipient email address.', 400, 'INVALID_RECIPIENT')
  }

  try {
    const dictionary = await getDictionary(locale)
    const emailCopy = dictionary.emailSettings.testEmail
    const templateCopy = dictionary.emailTemplates.smtp

    const [{ config, transporter }, branding] = await Promise.all([
      resolveCandidateTransport(payload?.config),
      getEmailBranding()
    ])

    const html = await renderBrandedEmail({
      branding,
      locale,
      preheader: emailCopy.body,
      eyebrow: templateCopy.eyebrow,
      title: emailCopy.title,
      content: `
        <div style="margin-bottom:18px;">${getEmailBadge({ label: templateCopy.badge, branding, tone: 'success' })}</div>
        <p style="margin:0;color:#334155;line-height:24px;">${escapeEmailHtml(emailCopy.body)}</p>
        ${getEmailNotice({ title: templateCopy.noticeTitle, content: templateCopy.notice.replace('{host}', config.smtpHost), branding, tone: 'success' })}
      `
    })

    await transporter.verify()
    await transporter.sendMail({
      from: formatFromAddress(config),
      to: recipientEmail,
      subject: emailCopy.subject,
      text: emailCopy.body,
      html
    })

    try {
      await prisma.auditlog.create({
        data: {
          user_id: authorization.session.user.id,
          action: 'SMTP_TEST_EMAIL_SENT',
          module: 'SETUP',
          details: { recipientEmail, smtpHost: config.smtpHost }
        }
      })
    } catch (auditError) {
      console.error('Successful SMTP test could not be added to the audit log.', auditError)
    }

    return Response.json({ success: true, message: `Test email sent successfully to ${recipientEmail}.` })
  } catch (error) {
    console.error('SMTP connection test failed.', error)

    const failure = describeSmtpError(error)

    return errorResponse(failure.message, 502, failure.code, failure.details)
  }
}
