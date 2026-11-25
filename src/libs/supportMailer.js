import 'server-only'

import sanitizeHtml from 'sanitize-html'

import { getEmailBadge, getEmailBranding, getEmailDetailTable, renderBrandedEmail } from '@/libs/email/template'
import { formatFromAddress, getDatabaseSmtpTransport } from '@/libs/smtpConfig'
import { getDictionary } from '@/utils/getDictionary'

export const SUPPORT_EMAIL_RECIPIENT = 'irfan.noorzada123@gmail.com'

const safeDescriptionHtml = html =>
  sanitizeHtml(html, {
    allowedTags: [
      'p',
      'br',
      'strong',
      'b',
      'em',
      'i',
      's',
      'ul',
      'ol',
      'li',
      'pre',
      'code',
      'h2',
      'h3',
      'blockquote',
      'hr',
      'a'
    ],
    allowedAttributes: { a: ['href', 'target', 'rel'] },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer' })
    }
  })

const buildPlainText = (ticket, copy) => {
  const description = sanitizeHtml(ticket.descriptionHtml, { allowedTags: [], allowedAttributes: {} }).trim()

  return [
    `#${ticket.referenceId}`,
    `${copy.category}: ${ticket.category}`,
    `${copy.urgency}: ${ticket.urgency}`,
    `${copy.module}: ${ticket.module}`,
    `${copy.userName}: ${ticket.user.name} <${ticket.user.email}>`,
    `${copy.roleKeys}: ${ticket.user.roleKeys.join(', ') || copy.notAssigned}`,
    `${copy.userId}: ${ticket.user.id}`,
    '',
    description,
    '',
    copy.diagnostics,
    `${copy.activeUrl}: ${ticket.diagnostics.activeUrl}`,
    `${copy.routeHistory}: ${ticket.diagnostics.routeHistory.join(' -> ') || copy.notAssigned}`,
    `${copy.browser}: ${ticket.diagnostics.userAgent}`,
    `${copy.operatingSystem}: ${ticket.diagnostics.os}`,
    `${copy.screen}: ${ticket.diagnostics.screenResolution}`,
    `${copy.viewport}: ${ticket.diagnostics.viewport}`,
    `${copy.language}: ${ticket.diagnostics.language} / ${ticket.diagnostics.direction}`,
    `${copy.localTime}: ${ticket.diagnostics.localTimestamp}`,
    `${copy.utcTime}: ${ticket.diagnostics.utcTimestamp}`
  ].join('\n')
}

export const sendSupportTicketEmail = async ({ ticket, attachment }) => {
  const [{ config, transporter }, branding, dictionary] = await Promise.all([
    getDatabaseSmtpTransport(),
    getEmailBranding(),
    getDictionary(ticket.diagnostics.language)
  ])

  const diagnostics = ticket.diagnostics
  const copy = dictionary.emailTemplates.support

  const safeBody = safeDescriptionHtml(ticket.descriptionHtml)

  const html = await renderBrandedEmail({
    branding,
    locale: diagnostics.language,
    direction: diagnostics.direction,
    preheader: `${ticket.category}: ${ticket.subject}`,
    eyebrow: copy.eyebrow,
    reference: `#${ticket.referenceId}`,
    title: ticket.subject,
    content: `
      ${getEmailDetailTable({
        rows: [
          { label: copy.category, value: ticket.category },
          { label: copy.urgency, value: ticket.urgency },
          { label: copy.module, value: ticket.module },
          { label: copy.userName, value: ticket.user.name },
          { label: copy.email, value: ticket.user.email }
        ]
      })}
      <div style="margin-top:24px;">
        <div style="margin-bottom:10px;color:${branding.primaryColor};font-size:12px;font-weight:700;line-height:18px;letter-spacing:.07em;text-transform:uppercase;">${copy.descriptionTitle}</div>
        <div class="rich-content" style="padding:18px 20px;border:1px solid #E2E8F0;border-radius:10px;color:#334155;line-height:24px;overflow-wrap:anywhere;">${safeBody}</div>
      </div>
      <div style="margin-top:24px;padding:18px;border:1px solid ${branding.primaryColor};border-radius:10px;background:${branding.primaryTint};">
        <div style="margin-bottom:12px;">${getEmailBadge({ label: copy.diagnosticsBadge, branding })}</div>
        ${getEmailDetailTable({
          rows: [
            { label: copy.userId, value: ticket.user.id },
            { label: copy.roleKeys, value: ticket.user.roleKeys.join(', ') || copy.notAssigned },
            { label: copy.activeUrl, value: diagnostics.activeUrl },
            { label: copy.routeHistory, value: diagnostics.routeHistory.join(' -> ') },
            { label: copy.browser, value: diagnostics.userAgent },
            { label: copy.operatingSystem, value: diagnostics.os },
            { label: copy.screen, value: diagnostics.screenResolution },
            { label: copy.viewport, value: diagnostics.viewport },
            { label: copy.language, value: `${diagnostics.language} / ${diagnostics.direction}` },
            { label: copy.localTime, value: diagnostics.localTimestamp },
            { label: copy.utcTime, value: diagnostics.utcTimestamp }
          ]
        })}
      </div>
    `
  })

  return transporter.sendMail({
    from: formatFromAddress(config),
    to: SUPPORT_EMAIL_RECIPIENT,
    replyTo: ticket.user.email,
    subject: `[#${ticket.referenceId}] ${ticket.urgency} · ${ticket.subject}`,
    text: buildPlainText(ticket, copy),
    html,
    attachments: attachment
      ? [
          {
            filename: attachment.filename,
            content: attachment.content,
            contentType: attachment.contentType
          }
        ]
      : []
  })
}
