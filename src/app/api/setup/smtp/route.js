import { authorizeAction } from '@/libs/actionAuthorization'
import { prisma } from '@/libs/prisma'
import { encryptSmtpPassword } from '@/libs/smtpEncryption'
import { SMTP_CONFIG_ID, SMTP_PASSWORD_MASK, SMTP_READ_PERMISSIONS, SMTP_UPDATE_PERMISSIONS } from '@/libs/smtpConfig'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })

const authorize = async permissions => {
  const authorization = await authorizeAction(permissions)

  if (authorization.authorized) return { authorization, response: null }

  return {
    authorization,
    response: errorResponse(
      authorization.code === 'FORBIDDEN'
        ? 'You do not have permission to manage company SMTP settings.'
        : authorization.error,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )
  }
}

const normalizeConfig = config =>
  config
    ? {
        smtpHost: config.smtpHost,
        smtpPort: config.smtpPort,
        smtpSecure: config.smtpSecure,
        smtpUser: config.smtpUser,
        smtpPass: config.smtpPass ? SMTP_PASSWORD_MASK : '',
        emailFromName: config.emailFromName,
        emailFromAddress: config.emailFromAddress,
        isSmtpActive: config.isSmtpActive,
        updatedAt: config.updatedAt.toISOString()
      }
    : {
        smtpHost: '',
        smtpPort: 465,
        smtpSecure: true,
        smtpUser: '',
        smtpPass: '',
        emailFromName: '',
        emailFromAddress: '',
        isSmtpActive: true,
        updatedAt: null
      }

const cleanText = (value, maxLength = 191) =>
  typeof value === 'string' && value.trim().length <= maxLength ? value.trim() : null

const validatePayload = payload => {
  const smtpHost = cleanText(payload?.smtpHost)
  const smtpUser = cleanText(payload?.smtpUser)
  const smtpPass = typeof payload?.smtpPass === 'string' ? payload.smtpPass : null
  const emailFromName = cleanText(payload?.emailFromName)
  const emailFromAddress = cleanText(payload?.emailFromAddress)?.toLowerCase()
  const smtpPort = Number(payload?.smtpPort)

  if (!smtpHost) return { error: 'Enter a valid SMTP host.' }

  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    return { error: 'SMTP port must be an integer between 1 and 65535.' }
  }

  if (typeof payload?.smtpSecure !== 'boolean') return { error: 'Choose whether SMTP uses SSL/TLS.' }
  if (!smtpUser) return { error: 'Enter an SMTP username.' }
  if (smtpPass === null || smtpPass.length > 4096) return { error: 'Enter a valid SMTP password.' }
  if (!emailFromName) return { error: 'Enter a sender name.' }

  if (!emailFromAddress || emailFromAddress.length > 191 || !EMAIL_PATTERN.test(emailFromAddress)) {
    return { error: 'Enter a valid From email address.' }
  }

  if (typeof payload?.isSmtpActive !== 'boolean') return { error: 'Choose whether SMTP is active.' }

  return {
    data: {
      smtpHost,
      smtpPort,
      smtpSecure: payload.smtpSecure,
      smtpUser,
      smtpPass,
      emailFromName,
      emailFromAddress,
      isSmtpActive: payload.isSmtpActive
    }
  }
}

export async function GET() {
  const { response } = await authorize(SMTP_READ_PERMISSIONS)

  if (response) return response

  try {
    const config = await prisma.smtpconfig.findUnique({ where: { id: SMTP_CONFIG_ID } })

    return Response.json(
      { success: true, data: normalizeConfig(config) },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    )
  } catch (error) {
    console.error('SMTP settings could not be loaded.', error)

    return errorResponse('SMTP settings could not be loaded.', 500, 'SMTP_LOAD_FAILED')
  }
}

const saveConfig = async request => {
  const { authorization, response } = await authorize(SMTP_UPDATE_PERMISSIONS)

  if (response) return response

  let payload

  try {
    payload = await request.json()
  } catch {
    return errorResponse('The SMTP settings request is invalid.', 400, 'INVALID_REQUEST')
  }

  const validation = validatePayload(payload)

  if (validation.error) return errorResponse(validation.error, 400, 'VALIDATION_ERROR')

  try {
    const existing = await prisma.smtpconfig.findUnique({
      where: { id: SMTP_CONFIG_ID },
      select: { smtpPass: true }
    })

    const passwordIsMasked = validation.data.smtpPass === SMTP_PASSWORD_MASK
    const isCreating = !existing

    if (isCreating && (passwordIsMasked || validation.data.smtpPass.length === 0)) {
      return errorResponse(
        'App Password is required when creating SMTP configuration for the first time.',
        400,
        'SMTP_PASSWORD_REQUIRED'
      )
    }

    if (validation.data.smtpPass.length === 0) {
      return errorResponse('Enter an SMTP password before saving.', 400, 'SMTP_PASSWORD_REQUIRED')
    }

    const encryptedSmtpPass = passwordIsMasked ? existing.smtpPass : encryptSmtpPassword(validation.data.smtpPass)
    const { smtpPass: _smtpPass, ...smtpValues } = validation.data
    const passwordUpdate = passwordIsMasked ? {} : { smtpPass: encryptedSmtpPass }

    const stored = await prisma.$transaction(async transaction => {
      const config = await transaction.smtpconfig.upsert({
        where: { id: SMTP_CONFIG_ID },
        update: {
          smtpHost: validation.data.smtpHost,
          smtpPort: validation.data.smtpPort,
          smtpSecure: validation.data.smtpSecure,
          smtpUser: validation.data.smtpUser,
          emailFromName: validation.data.emailFromName,
          emailFromAddress: validation.data.emailFromAddress,
          isSmtpActive: validation.data.isSmtpActive,
          ...passwordUpdate
        },
        create: {
          id: SMTP_CONFIG_ID,
          ...smtpValues,
          smtpPass: encryptedSmtpPass
        }
      })

      await transaction.auditlog.create({
        data: {
          user_id: authorization.session.user.id,
          action: 'SMTP_SETTINGS_UPDATED',
          module: 'SETUP',
          details: {
            smtpHost: validation.data.smtpHost,
            smtpPort: validation.data.smtpPort,
            smtpSecure: validation.data.smtpSecure,
            smtpUser: validation.data.smtpUser,
            emailFromAddress: validation.data.emailFromAddress,
            isSmtpActive: validation.data.isSmtpActive,
            passwordChanged: Boolean(passwordUpdate.smtpPass)
          }
        }
      })

      return config
    })

    return Response.json({
      success: true,
      data: normalizeConfig(stored),
      message: 'Email and SMTP settings saved successfully.'
    })
  } catch (error) {
    console.error('SMTP settings could not be saved.', error)

    const encryptionConfigurationError = String(error?.message || '').startsWith('SMTP_ENCRYPTION_KEY')
    const encryptionKeyMissing = String(error?.message || '').startsWith('SMTP_ENCRYPTION_KEY is required')

    return errorResponse(
      encryptionConfigurationError
        ? encryptionKeyMissing
          ? 'SMTP encryption is not configured on the server. Set SMTP_ENCRYPTION_KEY to a stable 32-byte key.'
          : 'SMTP_ENCRYPTION_KEY is invalid. Set it to exactly 32 random bytes encoded as 64 hexadecimal characters or Base64.'
        : 'SMTP settings could not be saved.',
      500,
      encryptionConfigurationError
        ? encryptionKeyMissing
          ? 'SMTP_ENCRYPTION_NOT_CONFIGURED'
          : 'SMTP_ENCRYPTION_INVALID_KEY'
        : 'SMTP_SAVE_FAILED'
    )
  }
}

export async function PUT(request) {
  return saveConfig(request)
}

export async function POST(request) {
  return saveConfig(request)
}
