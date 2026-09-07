import 'server-only'

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12
const ENCRYPTED_VALUE_VERSION = 'v1'

const getEncryptionKey = () => {
  const configuredKey = process.env.SMTP_ENCRYPTION_KEY?.trim()

  if (!configuredKey) {
    throw new Error('SMTP_ENCRYPTION_KEY is required to encrypt SMTP credentials.')
  }

  const key = /^[a-f\d]{64}$/i.test(configuredKey)
    ? Buffer.from(configuredKey, 'hex')
    : Buffer.from(configuredKey, 'base64')

  if (key.length !== 32) {
    throw new Error('SMTP_ENCRYPTION_KEY must be a 32-byte key encoded as 64 hexadecimal characters or Base64.')
  }

  return key
}

export const encryptSmtpPassword = password => {
  if (typeof password !== 'string' || password.length === 0) {
    throw new Error('An SMTP password is required.')
  }

  const initializationVector = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), initializationVector)
  const ciphertext = Buffer.concat([cipher.update(password, 'utf8'), cipher.final()])
  const authenticationTag = cipher.getAuthTag()

  return [
    ENCRYPTED_VALUE_VERSION,
    initializationVector.toString('base64url'),
    authenticationTag.toString('base64url'),
    ciphertext.toString('base64url')
  ].join('.')
}

export const decryptSmtpPassword = encryptedPassword => {
  const [version, encodedIv, encodedTag, encodedCiphertext, ...unexpected] = String(encryptedPassword || '').split('.')

  if (
    version !== ENCRYPTED_VALUE_VERSION ||
    !encodedIv ||
    !encodedTag ||
    !encodedCiphertext ||
    unexpected.length > 0
  ) {
    throw new Error('The stored SMTP password is not in a supported encrypted format.')
  }

  const initializationVector = Buffer.from(encodedIv, 'base64url')
  const authenticationTag = Buffer.from(encodedTag, 'base64url')
  const ciphertext = Buffer.from(encodedCiphertext, 'base64url')

  if (initializationVector.length !== IV_LENGTH || authenticationTag.length !== 16) {
    throw new Error('The stored SMTP password is invalid.')
  }

  const decipher = createDecipheriv(ALGORITHM, getEncryptionKey(), initializationVector)

  decipher.setAuthTag(authenticationTag)

  try {
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
  } catch (error) {
    throw new Error('The stored SMTP password could not be decrypted.', { cause: error })
  }
}
