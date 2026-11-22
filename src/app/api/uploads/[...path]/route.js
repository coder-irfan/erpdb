import { readFile, realpath, stat } from 'node:fs/promises'
import path from 'node:path'

import { getConfidentialUploadPolicy, isPublicUploadDirectory } from '@/configs/uploadAccess'
import { authorizeAction } from '@/libs/actionAuthorization'
import { prisma } from '@/libs/prisma'
import { getLegacyUploadUrl, getUploadUrl, resolveUploadPath } from '@/libs/uploadStorage'
import { hasPermission } from '@/utils/rbac'

export const runtime = 'nodejs'

const CONTENT_TYPES = {
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp'
}

const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })

const canReadTaskAttachment = async (session, uploadUrls) => {
  const attachment = await prisma.taskattachment.findFirst({
    where: { url: { in: uploadUrls } },
    select: {
      task: {
        select: {
          created_by_id: true,
          assignees: { select: { staff_id: true } }
        }
      }
    }
  })

  if (!attachment) return false

  if (
    hasPermission(session, 'tasks:read') ||
    hasPermission(session, 'tasks:write') ||
    hasPermission(session, 'tasks:delete')
  ) {
    return true
  }

  const staff = await prisma.hrmstaff.findFirst({
    where: {
      OR: [{ user_id: session.user.id }, ...(session.user.email ? [{ email: session.user.email }] : [])]
    },
    select: { id: true }
  })

  if (!staff) return false

  return (
    attachment.task.created_by_id === staff.id ||
    attachment.task.assignees.some(assignee => assignee.staff_id === staff.id)
  )
}

const canReadStaffDocument = async uploadUrls =>
  Boolean(
    await prisma.hrmstaffdocument.findFirst({
      where: { url: { in: uploadUrls } },
      select: { id: true }
    })
  )

export async function GET(_request, { params }) {
  const routeParams = await params
  const segments = Array.isArray(routeParams?.path) ? routeParams.path : []
  const resolvedPath = resolveUploadPath(segments)
  const directory = segments[0]
  const filename = segments.at(-1)

  if (!resolvedPath || !directory || !filename) {
    return errorResponse('The requested file was not found.', 404, 'FILE_NOT_FOUND')
  }

  const isPublic = isPublicUploadDirectory(directory)
  const policy = getConfidentialUploadPolicy(directory)

  if (!isPublic && !policy) return errorResponse('Access to this upload location is forbidden.', 403, 'FORBIDDEN')

  if (!isPublic) {
    const authorization = await authorizeAction(policy.permissions)

    if (!authorization.authorized) {
      return errorResponse(authorization.error, authorization.code === 'FORBIDDEN' ? 403 : 401, authorization.code)
    }

    const uploadUrls = [getUploadUrl(segments), getLegacyUploadUrl(segments)]

    if (policy.enforceTaskVisibility && !(await canReadTaskAttachment(authorization.session, uploadUrls))) {
      return errorResponse('You do not have permission to access this file.', 403, 'FORBIDDEN')
    }

    if (policy.enforceStaffDocumentVisibility && !(await canReadStaffDocument(uploadUrls))) {
      return errorResponse('You do not have permission to access this file.', 403, 'FORBIDDEN')
    }
  }

  try {
    const [resolvedRoot, resolvedFile] = await Promise.all([
      realpath(resolvedPath.uploadRoot),
      realpath(resolvedPath.filePath)
    ])

    if (!resolvedFile.startsWith(`${resolvedRoot}${path.sep}`)) {
      return errorResponse('The requested file was not found.', 404, 'FILE_NOT_FOUND')
    }

    const fileStats = await stat(resolvedFile)

    if (!fileStats.isFile()) return errorResponse('The requested file was not found.', 404, 'FILE_NOT_FOUND')

    const contentType = CONTENT_TYPES[path.extname(resolvedFile).toLowerCase()] || 'application/octet-stream'
    const fileBuffer = await readFile(resolvedFile)

    return new Response(fileBuffer, {
      headers: {
        'Cache-Control': isPublic ? 'public, max-age=31536000, immutable' : 'private, no-store, max-age=0',
        'Content-Disposition': `inline; filename="${filename.replaceAll('"', '')}"`,
        'Content-Length': String(fileStats.size),
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff'
      }
    })
  } catch {
    return errorResponse('The requested file was not found.', 404, 'FILE_NOT_FOUND')
  }
}
