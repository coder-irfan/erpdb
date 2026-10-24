import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12
const TOTP_STEP_SECONDS = 30
const TOTP_DIGITS = 6
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

const securityKey = () => {
  const source = process.env.PROFILE_SECURITY_ENCRYPTION_KEY || process.env.NEXTAUTH_SECRET

  if (!source) throw new Error('PROFILE_SECURITY_ENCRYPTION_KEY or NEXTAUTH_SECRET is required.')

  return createHash('sha256').update(source).digest()
}

export const encryptProfileSecret = value => {
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, securityKey(), iv)
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()

  return `v1.${iv.toString('base64url')}.${tag.toString('base64url')}.${ciphertext.toString('base64url')}`
}

export const decryptProfileSecret = value => {
  const [version, ivValue, tagValue, ciphertextValue, ...rest] = String(value || '').split('.')

  if (version !== 'v1' || !ivValue || !tagValue || !ciphertextValue || rest.length)
    throw new Error('Invalid encrypted secret.')

  const iv = Buffer.from(ivValue, 'base64url')
  const tag = Buffer.from(tagValue, 'base64url')
  const ciphertext = Buffer.from(ciphertextValue, 'base64url')
  const decipher = createDecipheriv(ALGORITHM, securityKey(), iv)

  decipher.setAuthTag(tag)

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
}

export const base32Encode = value => {
  const buffer = Buffer.isBuffer(value) ? value : Buffer.from(value)
  let bits = ''

  for (const byte of buffer) bits += byte.toString(2).padStart(8, '0')

  let encoded = ''

  for (let index = 0; index < bits.length; index += 5) {
    const chunk = bits.slice(index, index + 5).padEnd(5, '0')

    encoded += BASE32_ALPHABET[Number.parseInt(chunk, 2)]
  }

  return encoded
}

const base32Decode = value => {
  const normalized = String(value || '')
    .toUpperCase()
    .replace(/[^A-Z2-7]/g, '')

  let bits = ''

  for (const character of normalized) {
    const index = BASE32_ALPHABET.indexOf(character)

    if (index < 0) throw new Error('Invalid Base32 secret.')
    bits += index.toString(2).padStart(5, '0')
  }

  const bytes = []

  for (let index = 0; index + 8 <= bits.length; index += 8) bytes.push(Number.parseInt(bits.slice(index, index + 8), 2))

  return Buffer.from(bytes)
}

export const createTotpSecret = () => base32Encode(randomBytes(20))

const totpAt = (secret, counter) => {
  const counterBuffer = Buffer.alloc(8)

  counterBuffer.writeBigUInt64BE(BigInt(counter))
  const digest = createHmac('sha1', base32Decode(secret)).update(counterBuffer).digest()
  const offset = digest.at(-1) & 0x0f

  const binary =
    ((digest[offset] & 0x7f) << 24) | (digest[offset + 1] << 16) | (digest[offset + 2] << 8) | digest[offset + 3]

  return String(binary % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, '0')
}

export const verifyTotpCode = (secret, code, now = Date.now()) => {
  const normalizedCode = String(code || '').replace(/\s/g, '')

  if (!/^\d{6}$/.test(normalizedCode)) return false

  const currentCounter = Math.floor(now / 1000 / TOTP_STEP_SECONDS)

  return [-1, 0, 1].some(offset => totpAt(secret, currentCounter + offset) === normalizedCode)
}

export const normalizeRecoveryCode = value =>
  String(value || '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
export const hashRecoveryCode = value => createHash('sha256').update(normalizeRecoveryCode(value)).digest('hex')

export const createRecoveryCodes = () =>
  Array.from(
    { length: 8 },
    () =>
      `${randomBytes(4).toString('hex').toUpperCase().slice(0, 4)}-${randomBytes(4).toString('hex').toUpperCase().slice(0, 4)}`
  )

export const createOtpAuthUri = ({ secret, email, issuer = 'ERP Dashboard' }) => {
  const label = `${issuer}:${email || 'account'}`

  const query = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITS),
    period: String(TOTP_STEP_SECONDS)
  })

  return `otpauth://totp/${encodeURIComponent(label)}?${query.toString()}`
}
