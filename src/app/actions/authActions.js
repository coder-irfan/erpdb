'use server'

import { randomBytes } from 'node:crypto'

import { cookies, headers } from 'next/headers'

import bcrypt from 'bcrypt'
import { safeParse } from 'valibot'

import { isAccessDeactivated, USER_DEACTIVATED_CODE, USER_DEACTIVATED_MESSAGE } from '@/libs/authDeactivation'
import { prisma } from '@/libs/prisma'
import {
  createMfaLoginChallenge,
  getMfaLoginChallengeCookieOptions,
  hashMfaLoginChallenge,
  MFA_LOGIN_CHALLENGE_COOKIE,
  MFA_LOGIN_CHALLENGE_MAX_ATTEMPTS,
  MFA_LOGIN_CHALLENGE_PREFIX,
  MFA_LOGIN_CHALLENGE_TTL_SECONDS,
  readMfaLoginChallenge,
  refreshMfaLoginChallenge
} from '@/libs/security/mfaLoginChallenge'
import { sendPasswordResetEmail } from '@/libs/mailer'
import { REMEMBERED_SESSION_MAX_AGE, STANDARD_SESSION_MAX_AGE } from '@/libs/auth'
import { getPasswordPolicyError } from '@/libs/security/passwordPolicy'
import { i18n } from '@/configs/i18n'
import { getDictionary } from '@/utils/getDictionary'
import {
  createForgotPasswordSchema,
  createLoginSchema,
  createMfaLoginSchema,
  createResetPasswordSchema
} from '@/utils/validation/authSchemas'

const PASSWORD_RESET_EXPIRATION_MS = 60 * 60 * 1000

const passwordPolicyMessage = (translations, code) => {
  const validation = translations?.validation || translations || {}
  const key = code === 'PASSWORD_BREACHED' ? 'passwordBreached' : code === 'PASSWORD_TOO_COMMON' ? 'passwordTooCommon' : 'passwordMinLength'

  return validation[key] || validation.passwordMinLength || 'Choose a different password and try again.'
}

const getFormValues = (formData, fields) =>
  Object.fromEntries(fields.map(field => [field, formData?.get ? formData.get(field) : formData?.[field]]))

const getValidationMessage = (result, fallback) => result.issues?.[0]?.message || fallback

const getBooleanValue = value => value === true || value === 'true' || value === 'on' || value === '1'

const getLocalizedAuth = async formData => {
  const submittedLocale = formData?.get ? formData.get('locale') : formData?.locale
  const locale = i18n.locales.includes(submittedLocale) ? submittedLocale : i18n.defaultLocale
  const dictionary = await getDictionary(locale)
  const authTranslations = dictionary.auth

  return {
    locale,
    translations: {
      ...authTranslations,
      validation: {
        ...authTranslations.validation,
        passwordTooCommon: authTranslations.validation.passwordTooCommon || dictionary.profile?.validation?.passwordTooCommon,
        passwordBreached: authTranslations.validation.passwordBreached || dictionary.profile?.validation?.passwordBreached
      }
    }
  }
}

const getApplicationUrl = async () => {
  if (process.env.NEXTAUTH_URL) {
    return new URL(process.env.NEXTAUTH_URL).origin
  }

  const requestHeaders = await headers()
  const host = requestHeaders.get('x-forwarded-host') || requestHeaders.get('host')
  const protocol = requestHeaders.get('x-forwarded-proto') || 'http'

  if (!host) throw new Error('Unable to determine the application URL.')

  return `${protocol}://${host}`
}

const getSetCookieHeaders = response => {
  if (typeof response.headers.getSetCookie === 'function') {
    return response.headers.getSetCookie()
  }

  const setCookie = response.headers.get('set-cookie')

  return setCookie ? [setCookie] : []
}

const getCookiePair = setCookieHeader => setCookieHeader.split(';', 1)[0]

const parseResponseCookie = setCookieHeader => {
  const [nameValue, ...attributes] = setCookieHeader.split(';').map(part => part.trim())
  const separatorIndex = nameValue.indexOf('=')
  const name = nameValue.slice(0, separatorIndex)
  const encodedValue = nameValue.slice(separatorIndex + 1)
  const options = {}

  for (const attribute of attributes) {
    const [attributeName, ...attributeValueParts] = attribute.split('=')
    const attributeValue = attributeValueParts.join('=')

    switch (attributeName.toLowerCase()) {
      case 'domain':
        options.domain = attributeValue
        break
      case 'expires':
        options.expires = new Date(attributeValue)
        break
      case 'httponly':
        options.httpOnly = true
        break
      case 'max-age':
        options.maxAge = Number(attributeValue)
        break
      case 'path':
        options.path = attributeValue
        break
      case 'samesite':
        options.sameSite = attributeValue.toLowerCase()
        break
      case 'secure':
        options.secure = true
        break
      default:
        break
    }
  }

  let value = encodedValue

  try {
    value = decodeURIComponent(encodedValue)
  } catch {
    // Keep the original cookie value when it is not URI encoded.
  }

  return { name, value, options }
}

// NextAuth v4 does not expose a server-side signIn helper. This performs the
// equivalent credentials callback and forwards the resulting session cookies.
const signIn = async (provider, options) => {
  if (provider !== 'credentials') throw new Error('Unsupported authentication provider.')

  const applicationUrl = await getApplicationUrl()
  const cookieStore = await cookies()

  const requestCookieHeader = cookieStore
    .getAll()
    .map(cookie => `${cookie.name}=${cookie.value}`)
    .join('; ')

  const csrfResponse = await fetch(`${applicationUrl}/api/auth/csrf`, {
    headers: requestCookieHeader ? { cookie: requestCookieHeader } : undefined,
    cache: 'no-store'
  })

  if (!csrfResponse.ok) throw new Error('Unable to initialize authentication.')

  const { csrfToken } = await csrfResponse.json()
  const csrfCookies = getSetCookieHeaders(csrfResponse)
  const callbackCookieHeader = [requestCookieHeader, ...csrfCookies.map(getCookiePair)].filter(Boolean).join('; ')

  const callbackResponse = await fetch(`${applicationUrl}/api/auth/callback/credentials`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      cookie: callbackCookieHeader
    },
    body: new URLSearchParams({
      email: options.email,
      password: options.password,
      mfaCode: options.mfaCode || '',
      loginChallenge: options.loginChallenge || '',
      rememberMe: String(options.rememberMe === true),
      csrfToken,
      callbackUrl: options.callbackUrl || applicationUrl,
      json: 'true'
    }),
    cache: 'no-store',
    redirect: 'manual'
  })

  const responseBody = await callbackResponse.json()
  const redirectUrl = new URL(responseBody.url, applicationUrl)
  const error = redirectUrl.searchParams.get('error')

  if (!callbackResponse.ok || error) {
    return { ok: false, error: error || 'CredentialsSignin' }
  }

  for (const setCookieHeader of getSetCookieHeaders(callbackResponse)) {
    const responseCookie = parseResponseCookie(setCookieHeader)

    if (responseCookie.name.endsWith('session-token')) {
      const sessionMaxAge = options.rememberMe ? REMEMBERED_SESSION_MAX_AGE : STANDARD_SESSION_MAX_AGE

      responseCookie.options.maxAge = sessionMaxAge
      responseCookie.options.expires = new Date(Date.now() + sessionMaxAge * 1000)
    }

    cookieStore.set(responseCookie.name, responseCookie.value, responseCookie.options)
  }

  return { ok: true, error: null }
}

const getRequestUserAgent = async () => {
  try {
    return (await headers()).get('user-agent')?.slice(0, 2_000) || ''
  } catch {
    return ''
  }
}

const clearMfaLoginChallenge = async () => {
  const cookieStore = await cookies()

  cookieStore.set(MFA_LOGIN_CHALLENGE_COOKIE, '', getMfaLoginChallengeCookieOptions({ maxAge: 0 }))
}

const persistLoginChallenge = async ({ userId, token, expiresAt, flow }) => {
  const identifier = `${MFA_LOGIN_CHALLENGE_PREFIX}${userId}:${flow}`

  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier: { startsWith: `${MFA_LOGIN_CHALLENGE_PREFIX}${userId}:` } } }),
    prisma.verificationToken.create({
      data: { identifier, token: hashMfaLoginChallenge(token), expires: expiresAt }
    })
  ])
}

const createDirectLoginChallenge = () => {
  const token = randomBytes(32).toString('base64url')

  return {
    token,
    expiresAt: new Date(Date.now() + MFA_LOGIN_CHALLENGE_TTL_SECONDS * 1000)
  }
}

const getLoginUser = email =>
  prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      password_hash: true,
      account_status: true,
      staff: { select: { status: true } },
      profile_security: { select: { mfa_enabled: true } }
    }
  })

export const loginAction = async formData => {
  const { translations } = await getLocalizedAuth(formData)
  const values = getFormValues(formData, ['email', 'password', 'rememberMe'])

  values.rememberMe = getBooleanValue(values.rememberMe)

  const validation = safeParse(createLoginSchema(translations.validation), values)

  if (!validation.success) {
    return { success: false, message: getValidationMessage(validation, translations.validation.invalidSubmission) }
  }

  try {
    await clearMfaLoginChallenge()
    const user = await getLoginUser(validation.output.email)

    if (!user?.password_hash || !(await bcrypt.compare(validation.output.password, user.password_hash))) {
      return { success: false, message: translations.messages.invalidCredentials }
    }

    if (isAccessDeactivated(user)) {
      return { success: false, code: USER_DEACTIVATED_CODE, message: USER_DEACTIVATED_MESSAGE }
    }

    const requiresMfa = user.profile_security?.mfa_enabled === true

    if (requiresMfa) {
      const userAgent = await getRequestUserAgent()

      const challenge = createMfaLoginChallenge({
        userId: user.id,
        rememberMe: validation.output.rememberMe,
        userAgent
      })

      await persistLoginChallenge({ userId: user.id, token: challenge.token, expiresAt: challenge.expiresAt, flow: 'MFA' })
      const cookieStore = await cookies()

      cookieStore.set(MFA_LOGIN_CHALLENGE_COOKIE, challenge.cookieValue, getMfaLoginChallengeCookieOptions())

      return { success: false, code: 'MFA_REQUIRED', message: translations.messages.mfaRequired }
    }

    const challenge = createDirectLoginChallenge()

    await persistLoginChallenge({ userId: user.id, token: challenge.token, expiresAt: challenge.expiresAt, flow: 'DIRECT' })

    const result = await signIn('credentials', {
      loginChallenge: challenge.token,
      rememberMe: validation.output.rememberMe,
      redirect: false
    })

    if (!result.ok) return { success: false, message: translations.messages.invalidCredentials }

    return { success: true, message: translations.messages.signInSuccess }
  } catch {
    return { success: false, message: translations.messages.signInUnavailable }
  }
}

export const verifyMfaLoginAction = async formData => {
  const { translations } = await getLocalizedAuth(formData)
  const values = getFormValues(formData, ['code'])
  const validation = safeParse(createMfaLoginSchema(translations.validation), values)

  if (!validation.success) {
    return { success: false, code: 'VALIDATION_ERROR', message: getValidationMessage(validation, translations.validation.mfaCodeInvalid) }
  }

  try {
    const cookieStore = await cookies()
    const userAgent = await getRequestUserAgent()

    const challenge = readMfaLoginChallenge({
      cookieValue: cookieStore.get(MFA_LOGIN_CHALLENGE_COOKIE)?.value,
      userAgent
    })

    if (!challenge || challenge.attempts >= MFA_LOGIN_CHALLENGE_MAX_ATTEMPTS) {
      await clearMfaLoginChallenge()

      return { success: false, code: 'MFA_CHALLENGE_EXPIRED', message: translations.messages.mfaChallengeExpired }
    }

    const result = await signIn('credentials', {
      loginChallenge: challenge.token,
      mfaCode: validation.output.code,
      rememberMe: challenge.rememberMe,
      redirect: false
    })

    if (result.ok) {
      await clearMfaLoginChallenge()

      return { success: true, message: translations.messages.signInSuccess }
    }

    const attempts = challenge.attempts + 1

    if (attempts >= MFA_LOGIN_CHALLENGE_MAX_ATTEMPTS) {
      await clearMfaLoginChallenge()

      return { success: false, code: 'MFA_ATTEMPTS_EXCEEDED', message: translations.messages.mfaAttemptsExceeded }
    }

    cookieStore.set(
      MFA_LOGIN_CHALLENGE_COOKIE,
      refreshMfaLoginChallenge({ challenge, userAgent, attempts }),
      getMfaLoginChallengeCookieOptions({ maxAge: Math.max(1, Math.floor((challenge.expiresAt - Date.now()) / 1000)) })
    )

    return { success: false, code: 'INVALID_MFA_CODE', message: translations.messages.mfaInvalidCode }
  } catch {
    return { success: false, message: translations.messages.signInUnavailable }
  }
}

export const forgotPasswordAction = async formData => {
  const { locale, translations } = await getLocalizedAuth(formData)
  const validation = safeParse(createForgotPasswordSchema(translations.validation), getFormValues(formData, ['email']))

  if (!validation.success) {
    return { success: false, message: getValidationMessage(validation, translations.validation.invalidSubmission) }
  }

  const email = validation.output.email

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true }
    })

    if (!user?.email) {
      return { success: true, message: translations.messages.resetRequestSuccess }
    }

    const resetToken = randomBytes(32).toString('hex')
    const expires = new Date(Date.now() + PASSWORD_RESET_EXPIRATION_MS)

    await prisma.$transaction([
      prisma.verificationToken.deleteMany({ where: { identifier: user.email } }),
      prisma.verificationToken.create({
        data: {
          identifier: user.email,
          token: resetToken,
          expires
        }
      }),
      prisma.auditlog.create({
        data: {
          user_id: user.id,
          action: 'PASSWORD_RESET_REQUESTED',
          module: 'AUTH',
          details: { email: user.email }
        }
      })
    ])

    try {
      await sendPasswordResetEmail(user.email, resetToken, locale)
    } catch {
      await prisma.verificationToken.deleteMany({ where: { token: resetToken } }).catch(() => undefined)
    }

    return { success: true, message: translations.messages.resetRequestSuccess }
  } catch {
    return { success: true, message: translations.messages.resetRequestSuccess }
  }
}

export const resetPasswordAction = async formData => {
  const { translations } = await getLocalizedAuth(formData)

  const validation = safeParse(
    createResetPasswordSchema(translations.validation),
    getFormValues(formData, ['token', 'password', 'confirmPassword'])
  )

  if (!validation.success) {
    return { success: false, message: getValidationMessage(validation, translations.validation.invalidSubmission) }
  }

  const { token, password } = validation.output
  const passwordPolicyError = await getPasswordPolicyError(password)

  if (passwordPolicyError) {
    return { success: false, message: passwordPolicyMessage(translations, passwordPolicyError) }
  }

  const now = new Date()

  try {
    const verificationToken = await prisma.verificationToken.findUnique({
      where: { token }
    })

    if (!verificationToken || verificationToken.expires <= now) {
      if (verificationToken) {
        await prisma.verificationToken.delete({ where: { token } }).catch(() => undefined)
      }

      return { success: false, message: translations.messages.invalidResetToken }
    }

    const passwordHash = await bcrypt.hash(password, 12)

    const passwordWasReset = await prisma.$transaction(async transaction => {
      const consumedToken = await transaction.verificationToken.deleteMany({
        where: {
          token,
          identifier: verificationToken.identifier,
          expires: { gt: now }
        }
      })

      if (consumedToken.count !== 1) return false

      const user = await transaction.user.findUnique({
        where: { email: verificationToken.identifier },
        select: { id: true }
      })

      if (!user) return false

      await transaction.user.update({
        where: { id: user.id },
        data: { password_hash: passwordHash, session_version: { increment: 1 } }
      })

      await transaction.verificationToken.deleteMany({
        where: { identifier: verificationToken.identifier }
      })

      await transaction.auditlog.create({
        data: {
          user_id: user.id,
          action: 'PASSWORD_RESET_COMPLETED',
          module: 'AUTH'
        }
      })

      return true
    })

    if (!passwordWasReset) {
      return { success: false, message: translations.messages.invalidResetToken }
    }

    return { success: true, message: translations.messages.resetSuccess }
  } catch {
    return { success: false, message: translations.messages.resetUnavailable }
  }
}
