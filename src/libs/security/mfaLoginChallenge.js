import 'server-only'

import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

export const MFA_LOGIN_CHALLENGE_COOKIE = 'erp-mfa-login-challenge'
export const MFA_LOGIN_CHALLENGE_PREFIX = 'mfa-login:'
export const MFA_LOGIN_CHALLENGE_TTL_SECONDS = 5 * 60
export const MFA_LOGIN_CHALLENGE_MAX_ATTEMPTS = 5

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12

const key = () => {
  const secret = process.env.PROFILE_SECURITY_ENCRYPTION_KEY || process.env.NEXTAUTH_SECRET

  if (!secret) throw new Error('PROFILE_SECURITY_ENCRYPTION_KEY or NEXTAUTH_SECRET is required.')

  return createHash('sha256').update(`mfa-login-challenge:${secret}`).digest()
}

const encrypt = value => {
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, key(), iv)
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()

  return `v1.${iv.toString('base64url')}.${tag.toString('base64url')}.${ciphertext.toString('base64url')}`
}

const decrypt = value => {
  const [version, ivValue, tagValue, ciphertextValue, ...rest] = String(value || '').split('.')

  if (version !== 'v1' || !ivValue || !tagValue || !ciphertextValue || rest.length) return null

  try {
    const decipher = createDecipheriv(ALGORITHM, key(), Buffer.from(ivValue, 'base64url'))

    decipher.setAuthTag(Buffer.from(tagValue, 'base64url'))

    return JSON.parse(Buffer.concat([decipher.update(Buffer.from(ciphertextValue, 'base64url')), decipher.final()]).toString('utf8'))
  } catch {
    return null
  }
}

const userAgentHash = userAgent => createHash('sha256').update(String(userAgent || '')).digest('hex')

export const hashMfaLoginChallenge = value => createHash('sha256').update(String(value || '')).digest('hex')

export const createMfaLoginChallenge = ({ userId, rememberMe, userAgent }) => {
  const expiresAt = Date.now() + MFA_LOGIN_CHALLENGE_TTL_SECONDS * 1000
  const token = randomBytes(32).toString('base64url')

  const payload = {
    userId,
    token,
    rememberMe: rememberMe === true,
    userAgentHash: userAgentHash(userAgent),
    expiresAt,
    attempts: 0
  }

  return { token, expiresAt: new Date(expiresAt), cookieValue: encrypt(payload) }
}

export const readMfaLoginChallenge = ({ cookieValue, userAgent }) => {
  const payload = decrypt(cookieValue)

  if (
    !payload ||
    typeof payload.userId !== 'string' ||
    typeof payload.token !== 'string' ||
    typeof payload.expiresAt !== 'number' ||
    payload.expiresAt <= Date.now() ||
    payload.userAgentHash !== userAgentHash(userAgent)
  ) {
    return null
  }

  return {
    userId: payload.userId,
    token: payload.token,
    rememberMe: payload.rememberMe === true,
    expiresAt: payload.expiresAt,
    attempts: Number.isInteger(payload.attempts) && payload.attempts >= 0 ? payload.attempts : 0
  }
}

export const refreshMfaLoginChallenge = ({ challenge, userAgent, attempts }) =>
  encrypt({
    userId: challenge.userId,
    token: challenge.token,
    rememberMe: challenge.rememberMe,
    userAgentHash: userAgentHash(userAgent),
    expiresAt: challenge.expiresAt,
    attempts
  })

export const getMfaLoginChallengeCookieOptions = ({ maxAge = MFA_LOGIN_CHALLENGE_TTL_SECONDS } = {}) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge
})
