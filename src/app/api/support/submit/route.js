import { randomInt } from 'node:crypto'
import { readFile, realpath, stat } from 'node:fs/promises'
import path from 'node:path'

import sanitizeHtml from 'sanitize-html'

import { i18n } from '@/configs/i18n'
import { authorizeAction } from '@/libs/actionAuthorization'
import { prisma } from '@/libs/prisma'
import { sendSupportTicketEmail } from '@/libs/supportMailer'
import { resolveUploadPath } from '@/libs/uploadStorage'

const SUPPORT_CREATE_PERMISSIONS = ['support.tickets.create']
const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024

const ATTACHMENT_PATH_PATTERN =
  /^\/(?:api\/)?uploads\/support-attachments\/[a-zA-Z0-9-]+\.(?:avif|bmp|docx|gif|jpe?g|pdf|png|txt|webp)$/

const CATEGORY_LABELS = {
  BUG_REPORT: 'Bug Report',
  DATA_DISCREPANCY: 'Database / Data Discrepancy',
  FEATURE_REQUEST: 'Feature Request',
  INTERFACE_ISSUE: 'Interface Issue',
  GENERAL_INQUIRY: 'General Inquiry'
}

const MODULE_LABELS = {
  CLIENTS: 'Clients',
  FINANCE: 'Finance',
  HRM: 'HRM',
  PRINT_ENGINE: 'Print Engine',
  DATABASE: 'Database',
  PROJECTS: 'Projects',
  TASKS: 'Tasks',
  CONTRACTS: 'Contracts',
  GENERAL: 'General'
}

const URGENCY_LABELS = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  CRITICAL: 'Critical'
}

const CONTENT_TYPES = {
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.txt': 'text/plain',
  '.webp': 'image/webp'
}

const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })

const cleanText = (value, maxLength) =>
  sanitizeHtml(typeof value === 'string' ? value : '', { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)

const cleanDescription = value =>
  sanitizeHtml(typeof value === 'string' ? value.slice(0, 30_000) : '', {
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
    allowedAttributes: { a: ['href'] },
    allowedSchemes: ['http', 'https', 'mailto']
  })

const hasContent = html => sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).trim().length > 0

const cleanDiagnosticText = (value, maxLength = 1000) => cleanText(value, maxLength) || 'Not available'

const normalizeDiagnostics = (diagnostics, locale) => ({
  activeUrl: cleanDiagnosticText(diagnostics?.activeUrl, 500),
  direction: diagnostics?.direction === 'rtl' ? 'rtl' : 'ltr',
  language: i18n.locales.includes(diagnostics?.language) ? diagnostics.language : locale,
  localTimestamp: cleanDiagnosticText(diagnostics?.localTimestamp, 120),
  os: cleanDiagnosticText(diagnostics?.os, 120),
  routeHistory: Array.isArray(diagnostics?.routeHistory)
    ? diagnostics.routeHistory.slice(-12).map(route => cleanDiagnosticText(route, 300))
    : [],
  screenResolution: cleanDiagnosticText(diagnostics?.screenResolution, 80),
  userAgent: cleanDiagnosticText(diagnostics?.userAgent, 1000),
  utcTimestamp: cleanDiagnosticText(diagnostics?.utcTimestamp, 120),
  viewport: cleanDiagnosticText(diagnostics?.viewport, 80)
})

const loadAttachment = async attachment => {
  const attachmentUrl = cleanText(attachment?.url, 500)

  if (!attachmentUrl) return null
  if (!ATTACHMENT_PATH_PATTERN.test(attachmentUrl)) throw new Error('INVALID_ATTACHMENT')

  const relativePath = attachmentUrl.replace(/^\/(?:api\/)?uploads\//, '').split('/')
  const resolvedPath = resolveUploadPath(relativePath)

  if (!resolvedPath || relativePath[0] !== 'support-attachments') throw new Error('INVALID_ATTACHMENT')

  const [uploadsRoot, filePath] = await Promise.all([
    realpath(resolvedPath.uploadRoot),
    realpath(resolvedPath.filePath)
  ])

  if (!filePath.startsWith(`${uploadsRoot}${path.sep}`)) throw new Error('INVALID_ATTACHMENT')

  const fileStats = await stat(filePath)

  if (!fileStats.isFile() || fileStats.size < 1 || fileStats.size > MAX_ATTACHMENT_BYTES) {
    throw new Error('INVALID_ATTACHMENT')
  }

  const extension = path.extname(filePath).toLowerCase()
  const requestedName = cleanText(attachment?.originalName, 180)
  const requestedBasename = path.basename(requestedName || `support-attachment${extension}`).replace(/[\r\n"]/g, '')

  const filename =
    path.extname(requestedBasename).toLowerCase() === extension
      ? requestedBasename
      : `${path.basename(requestedBasename, path.extname(requestedBasename)) || 'support-attachment'}${extension}`

  return {
    content: await readFile(filePath),
    contentType: CONTENT_TYPES[extension] || 'application/octet-stream',
    filename
  }
}

export async function POST(request) {
  const authorization = await authorizeAction(SUPPORT_CREATE_PERMISSIONS)

  if (!authorization.authorized) {
    return errorResponse(
      authorization.code === 'FORBIDDEN'
        ? 'You do not have permission to submit support tickets.'
        : authorization.error,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )
  }

  let payload

  try {
    payload = await request.json()
  } catch {
    return errorResponse('The support request is invalid.', 400, 'INVALID_REQUEST')
  }

  const locale = i18n.locales.includes(payload?.locale) ? payload.locale : i18n.defaultLocale
  const categoryKey = cleanText(payload?.category, 50)
  const moduleKey = cleanText(payload?.module, 50)
  const urgencyKey = cleanText(payload?.urgency, 50)
  const subject = cleanText(payload?.subject, 180)
  const descriptionHtml = cleanDescription(payload?.description)
  const otherCategory = cleanText(payload?.otherCategory, 100)

  const category = categoryKey === 'OTHER' ? otherCategory : CATEGORY_LABELS[categoryKey]
  const affectedModule = MODULE_LABELS[moduleKey]
  const urgency = URGENCY_LABELS[urgencyKey]

  if (!category || !affectedModule || !urgency || subject.length < 3 || !hasContent(descriptionHtml)) {
    return errorResponse('Complete all required support ticket fields.', 400, 'VALIDATION_ERROR')
  }

  let attachment

  try {
    attachment = await loadAttachment(payload?.attachment)
  } catch {
    return errorResponse('The attachment is missing or invalid.', 400, 'INVALID_ATTACHMENT')
  }

  const referenceId = `SUP-${randomInt(10000, 100000)}`
  const sessionUser = authorization.session.user

  const ticket = {
    referenceId,
    subject,
    category,
    module: affectedModule,
    urgency,
    descriptionHtml,
    diagnostics: normalizeDiagnostics(payload?.diagnostics, locale),
    user: {
      id: cleanText(sessionUser.id, 191),
      name: cleanText(sessionUser.name, 191) || 'Unnamed user',
      email: cleanText(sessionUser.email, 191),
      roleKeys: Array.isArray(sessionUser.roles)
        ? sessionUser.roles.map(role => cleanText(role, 100)).filter(Boolean)
        : []
    }
  }

  try {
    await sendSupportTicketEmail({ ticket, attachment })
  } catch (error) {
    console.error('Support ticket email delivery failed.', error)

    await prisma.auditlog
      .create({
        data: {
          user_id: sessionUser.id,
          action: 'SUPPORT_TICKET_EMAIL_FAILED',
          module: 'SUPPORT',
          user_agent: ticket.diagnostics.userAgent,
          details: { referenceId, category, urgency, affectedModule }
        }
      })
      .catch(() => undefined)

    return errorResponse(
      'The support email could not be sent. Check the saved SMTP settings and try again.',
      502,
      'EMAIL_DELIVERY_FAILED'
    )
  }

  try {
    await prisma.auditlog.create({
      data: {
        user_id: sessionUser.id,
        action: 'SUPPORT_TICKET_SUBMITTED',
        module: 'SUPPORT',
        user_agent: ticket.diagnostics.userAgent,
        details: {
          referenceId,
          category,
          urgency,
          affectedModule,
          hasAttachment: Boolean(attachment)
        }
      }
    })
  } catch (auditError) {
    console.error('Submitted support ticket could not be added to the audit log.', auditError)
  }

  return Response.json({ success: true, referenceId })
}
