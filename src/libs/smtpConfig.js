import 'server-only'

import nodemailer from 'nodemailer'

import { prisma } from '@/libs/prisma'
import { decryptSmtpPassword } from '@/libs/smtpEncryption'

export const SMTP_CONFIG_ID = 'global'
export const SMTP_PASSWORD_MASK = '••••••••••••'
export const SMTP_READ_PERMISSIONS = ['setup_email:read']
export const SMTP_UPDATE_PERMISSIONS = ['setup_email:update']
export const SMTP_TEST_PERMISSIONS = ['setup_email:test']

const isConfigured = config =>
  Boolean(
    config?.smtpHost?.trim() &&
      config?.smtpUser?.trim() &&
      config?.smtpPass &&
      config?.emailFromAddress?.trim() &&
      Number.isInteger(config?.smtpPort) &&
      config.smtpPort > 0
  )

export const createSmtpTransport = config =>
  nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpSecure,
    connectionTimeout: 10_000,
    socketTimeout: 10_000,
    greetingTimeout: 5_000,
    auth: {
      user: config.smtpUser,
      pass: config.smtpPass
    }
  })

const getRequiredEnvironmentValue = name => {
  const value = process.env[name]?.trim()

  if (!value) throw new Error(`Missing required email configuration: ${name}`)

  return value
}

const parseEnvironmentSecure = port => {
  const value = process.env.SMTP_SECURE?.trim().toLowerCase()

  if (value === 'true') return true
  if (value === 'false') return false

  return port === 465
}

const getEnvironmentConfig = fallbackFromName => {
  const smtpPort = Number.parseInt(process.env.SMTP_PORT || '465', 10)
  const smtpUser = getRequiredEnvironmentValue('EMAIL_USER')

  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    throw new Error('SMTP_PORT must be an integer between 1 and 65535.')
  }

  return {
    source: 'environment',
    smtpHost: getRequiredEnvironmentValue('SMTP_HOST'),
    smtpPort,
    smtpSecure: parseEnvironmentSecure(smtpPort),
    smtpUser,
    smtpPass: getRequiredEnvironmentValue('EMAIL_PASS'),
    emailFromName: process.env.EMAIL_FROM_NAME?.trim() || fallbackFromName || 'ERP System',
    emailFromAddress: process.env.EMAIL_FROM_ADDRESS?.trim() || smtpUser
  }
}

export const getDatabaseSmtpConfig = async () => {
  const stored = await prisma.smtpconfig.findUnique({ where: { id: SMTP_CONFIG_ID } })

  if (!stored) throw new Error('Save SMTP settings before sending a test email.')
  if (!stored.isSmtpActive) throw new Error('SMTP settings are inactive. Enable them before sending a test email.')
  if (!isConfigured(stored)) throw new Error('The saved SMTP settings are incomplete.')

  return {
    source: 'database',
    smtpHost: stored.smtpHost,
    smtpPort: stored.smtpPort,
    smtpSecure: stored.smtpSecure,
    smtpUser: stored.smtpUser,
    smtpPass: decryptSmtpPassword(stored.smtpPass),
    emailFromName: stored.emailFromName,
    emailFromAddress: stored.emailFromAddress
  }
}

export const getDatabaseSmtpTransport = async () => {
  const config = await getDatabaseSmtpConfig()

  return { config, transporter: createSmtpTransport(config) }
}

export const getSmtpTransport = async fallbackFromName => {
  try {
    const stored = await prisma.smtpconfig.findUnique({ where: { id: SMTP_CONFIG_ID } })

    if (stored?.isSmtpActive && isConfigured(stored)) {
      const config = {
        source: 'database',
        smtpHost: stored.smtpHost,
        smtpPort: stored.smtpPort,
        smtpSecure: stored.smtpSecure,
        smtpUser: stored.smtpUser,
        smtpPass: decryptSmtpPassword(stored.smtpPass),
        emailFromName: stored.emailFromName,
        emailFromAddress: stored.emailFromAddress
      }

      return { config, transporter: createSmtpTransport(config) }
    }
  } catch (error) {
    console.error('Dynamic SMTP configuration could not be loaded; using environment fallback.', error)
  }

  const config = getEnvironmentConfig(fallbackFromName)

  return { config, transporter: createSmtpTransport(config) }
}

export const formatFromAddress = config => ({
  name: config.emailFromName,
  address: config.emailFromAddress
})
