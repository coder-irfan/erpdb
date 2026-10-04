import path from 'node:path'

export const SAFE_UPLOAD_PATH_SEGMENT = /^(?!\.{1,2}$)[a-zA-Z0-9._-]+$/

export const getUploadRoot = () => {
  const configuredDirectory = process.env.UPLOAD_DIR?.trim()

  return path.resolve(configuredDirectory || path.join(process.cwd(), 'persistent_uploads'))
}

export const resolveUploadPath = segments => {
  if (
    !Array.isArray(segments) ||
    segments.length < 2 ||
    segments.some(segment => !SAFE_UPLOAD_PATH_SEGMENT.test(segment))
  ) {
    return null
  }

  const uploadRoot = getUploadRoot()
  const filePath = path.resolve(uploadRoot, ...segments)

  if (!filePath.startsWith(`${uploadRoot}${path.sep}`)) return null

  return { uploadRoot, filePath }
}

export const getUploadUrl = segments => path.posix.join('/api/uploads', ...segments)

export const getLegacyUploadUrl = segments => path.posix.join('/uploads', ...segments)
