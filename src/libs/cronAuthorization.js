import 'server-only'

import { timingSafeEqual } from 'node:crypto'

export const isCronRequestAuthorized = request => {
  const configuredSecret = process.env.CRON_SECRET

  if (!configuredSecret) return false

  const authorization = request.headers.get('authorization') || ''
  const headerSecret = request.headers.get('x-cron-secret')
  const querySecret = new URL(request.url).searchParams.get('secret')
  const bearerSecret = authorization.startsWith('Bearer ') ? authorization.slice(7) : null
  const suppliedSecrets = [querySecret, bearerSecret, headerSecret].filter(Boolean)

  if (suppliedSecrets.length === 0) return false

  const expected = Buffer.from(configuredSecret)

  return suppliedSecrets.some(suppliedSecret => {
    const received = Buffer.from(suppliedSecret)

    return expected.length === received.length && timingSafeEqual(expected, received)
  })
}
