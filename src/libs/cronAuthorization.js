import 'server-only'

import { timingSafeEqual } from 'node:crypto'

export const isCronRequestAuthorized = request => {
  const configuredSecret = process.env.CRON_SECRET

  if (!configuredSecret) return false

  const authorization = request.headers.get('authorization') || ''
  const headerSecret = request.headers.get('x-cron-secret')
  const suppliedSecret = authorization.startsWith('Bearer ') ? authorization.slice(7) : headerSecret

  if (!suppliedSecret) return false

  const expected = Buffer.from(configuredSecret)
  const received = Buffer.from(suppliedSecret)

  return expected.length === received.length && timingSafeEqual(expected, received)
}
