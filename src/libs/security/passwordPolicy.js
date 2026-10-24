import { createHash } from 'node:crypto'

const MIN_PASSWORD_LENGTH = 12

const COMMON_PASSWORDS = new Set([
  '12345678', '123456789', '1234567890', 'password', 'password123', 'qwerty123', 'admin123',
  'welcome123', 'letmein123', 'iloveyou', 'afghanistan', 'asantech', 'erp123456', 'changeme', 'test123456'
])

export const getPasswordPolicyError = async password => {
  const candidate = String(password || '')

  if (candidate.length < MIN_PASSWORD_LENGTH) return 'PASSWORD_TOO_SHORT'
  if (COMMON_PASSWORDS.has(candidate.toLowerCase())) return 'PASSWORD_TOO_COMMON'

  try {
    const hash = createHash('sha1').update(candidate).digest('hex').toUpperCase()

    const response = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      headers: { 'Add-Padding': 'true' },
      signal: AbortSignal.timeout(3000),
      cache: 'no-store'
    })

    if (response.ok) {
      const suffixes = await response.text()

      if (suffixes.split(/\r?\n/).some(line => line.split(':', 1)[0] === hash.slice(5))) return 'PASSWORD_BREACHED'
    }
  } catch {
    // A network outage must not prevent a user from recovering account access. The local weak-password policy remains active.
  }

  return null
}

export const PASSWORD_MIN_LENGTH = MIN_PASSWORD_LENGTH
