import 'server-only'

import sanitizeHtml from 'sanitize-html'

import { getEmailBadge, getEmailBranding, getEmailDetailTable, renderBrandedEmail } from '@/libs/email/template'
import { formatFromAddress, getDatabaseSmtpTransport } from '@/libs/smtpConfig'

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

const buildPlainText = ticket => {
  const description = sanitizeHtml(ticket.descriptionHtml, { allowedTags: [], allowedAttributes: {} }).trim()

  return [
    `Support ticket #${ticket.referenceId}`,
    `Subject: ${ticket.subject}`,
    `Category: ${ticket.category}`,
    `Urgency: ${ticket.urgency}`,
    `Module: ${ticket.module}`,
    `User: ${ticket.user.name} <${ticket.user.email}>`,
    `Role key: ${ticket.user.roleKeys.join(', ') || 'Not assigned'}`,
    `User ID: ${ticket.user.id}`,
    '',
    description,
    '',
    'System diagnostics',
    `Active URL: ${ticket.diagnostics.activeUrl}`,
    `Route history: ${ticket.diagnostics.routeHistory.join(' -> ') || 'Not available'}`,
    `Browser: ${ticket.diagnostics.userAgent}`,
    `Operating system: ${ticket.diagnostics.os}`,
    `Screen: ${ticket.diagnostics.screenResolution}`,
    `Viewport: ${ticket.diagnostics.viewport}`,
    `Language / direction: ${ticket.diagnostics.language} / ${ticket.diagnostics.direction}`,
    `Local timestamp: ${ticket.diagnostics.localTimestamp}`,
    `UTC timestamp: ${ticket.diagnostics.utcTimestamp}`
  ].join('\n')
}

export const sendSupportTicketEmail = async ({ ticket, attachment }) => {
  const [{ config, transporter }, branding] = await Promise.all([getDatabaseSmtpTransport(), getEmailBranding()])
  const diagnostics = ticket.diagnostics
  const safeBody = safeDescriptionHtml(ticket.descriptionHtml)

  const html = await renderBrandedEmail({
    branding,
    locale: diagnostics.language,
    direction: diagnostics.direction,
    preheader: `${ticket.category}: ${ticket.subject}`,
    eyebrow: 'Support & Feedback',
    reference: `#${ticket.referenceId}`,
    title: ticket.subject,
    content: `
      ${getEmailDetailTable({
        rows: [
          { label: 'Category', value: ticket.category },
          { label: 'Urgency', value: ticket.urgency },
          { label: 'Module', value: ticket.module },
          { label: 'User name', value: ticket.user.name },
          { label: 'Email', value: ticket.user.email }
        ]
      })}
      <div style="margin-top:24px;">
        <div style="margin-bottom:10px;color:${branding.primaryColor};font-size:12px;font-weight:700;line-height:18px;letter-spacing:.07em;text-transform:uppercase;">Detailed description</div>
        <div class="rich-content" style="padding:18px 20px;border:1px solid #E2E8F0;border-radius:10px;color:#334155;line-height:24px;overflow-wrap:anywhere;">${safeBody}</div>
      </div>
      <div style="margin-top:24px;padding:18px;border:1px solid ${branding.primaryColor};border-radius:10px;background:${branding.primaryTint};">
        <div style="margin-bottom:12px;">${getEmailBadge({ label: 'System diagnostics attached', branding })}</div>
        ${getEmailDetailTable({
          rows: [
            { label: 'User ID', value: ticket.user.id },
            { label: 'Role key(s)', value: ticket.user.roleKeys.join(', ') || 'Not assigned' },
            { label: 'Active URL', value: diagnostics.activeUrl },
            { label: 'Route history', value: diagnostics.routeHistory.join(' -> ') },
            { label: 'Browser / user agent', value: diagnostics.userAgent },
            { label: 'Operating system', value: diagnostics.os },
            { label: 'Screen resolution', value: diagnostics.screenResolution },
            { label: 'Viewport', value: diagnostics.viewport },
            { label: 'Language / direction', value: `${diagnostics.language} / ${diagnostics.direction}` },
            { label: 'Local timestamp', value: diagnostics.localTimestamp },
            { label: 'UTC timestamp', value: diagnostics.utcTimestamp }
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
    text: buildPlainText(ticket),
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
