// Third-party Imports
import { randomUUID } from 'node:crypto'

import { headers } from 'next/headers'

import CredentialProvider from 'next-auth/providers/credentials'
import GoogleProvider from 'next-auth/providers/google'
import { encode as encodeJwt } from 'next-auth/jwt'
import { PrismaAdapter } from '@auth/prisma-adapter'


// Lib Imports
import { prisma } from '@/libs/prisma'
import { isAccessDeactivated, USER_DEACTIVATED_CODE } from '@/libs/authDeactivation'
import { MFA_CREDENTIALS_REQUIRED_CODE, SESSION_REVOKED_CODE } from '@/libs/authSession'
import { hashMfaLoginChallenge, MFA_LOGIN_CHALLENGE_PREFIX } from '@/libs/security/mfaLoginChallenge'
import { decryptProfileSecret, hashRecoveryCode, verifyTotpCode } from '@/libs/security/profileSecurity'

export const STANDARD_SESSION_MAX_AGE = 2 * 24 * 60 * 60
export const REMEMBERED_SESSION_MAX_AGE = 7 * 24 * 60 * 60

const getUserAccess = userId =>
  prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      locale: true,
      account_status: true,
      session_version: true,
      last_login_at: true,
      staff: { select: { status: true, profile_image: true } },
      roles: {
        where: { is_active: true },
        select: {
          name: true,
          role_permissions: { select: { permission: { select: { key: true } } } }
        }
      }
    }
  })

const getAccessClaims = user => {
  const roles = user.roles.map(role => role.name)
  const allPermissions = roles.includes('system_owner') || roles.includes('super_admin')
  const rolePermissions = [...new Set(user.roles.flatMap(role => role.role_permissions.map(rolePermission => rolePermission.permission.key)))]

  // Every active role needs a safe landing destination after sign-in. More
  // specific modules remain permission-gated, but a role can always reach the
  // dashboard instead of being redirected immediately to Access Denied.
  if (roles.length > 0 && !allPermissions && !rolePermissions.includes('dashboard:read')) {
    rolePermissions.push('dashboard:read')
  }

  return {
    roles,
    all_permissions: allPermissions,
    permissions: allPermissions ? ['*'] : rolePermissions
  }
}

const requestSessionMetadata = async () => {
  try {
    const requestHeaders = await headers()
    const forwardedFor = requestHeaders.get('x-forwarded-for') || requestHeaders.get('x-real-ip') || ''

    return {
      ip_address: forwardedFor.split(',')[0]?.trim().slice(0, 64) || null,
      user_agent: requestHeaders.get('user-agent')?.slice(0, 2_000) || null
    }
  } catch {
    return { ip_address: null, user_agent: null }
  }
}

const isRecoveryCode = (hashes, code) => {
  if (!Array.isArray(hashes)) return false

  return hashes.includes(hashRecoveryCode(code))
}

const parseLoginChallengeIdentifier = identifier => {
  const match = new RegExp(`^${MFA_LOGIN_CHALLENGE_PREFIX}([^:]+):(DIRECT|MFA)$`).exec(String(identifier || ''))

  return match ? { userId: match[1], flow: match[2] } : null
}

const authorizeLoginChallenge = async ({ loginChallenge, mfaCode }) =>
  prisma.$transaction(async transaction => {
    const now = new Date()

    const challenge = await transaction.verificationToken.findUnique({
      where: { token: hashMfaLoginChallenge(loginChallenge) }
    })

    const parsed = parseLoginChallengeIdentifier(challenge?.identifier)

    if (!challenge || !parsed || challenge.expires <= now) return null

    const user = await transaction.user.findUnique({
      where: { id: parsed.userId },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        account_status: true,
        staff: { select: { status: true } },
        profile_security: {
          select: { mfa_enabled: true, mfa_secret_encrypted: true, recovery_code_hashes: true }
        }
      }
    })

    if (!user || isAccessDeactivated(user)) return null

    const requiresMfa = user.profile_security?.mfa_enabled === true

    if ((parsed.flow === 'MFA') !== requiresMfa) return null

    let recoveryCodeHashes = []
    let usesRecoveryCode = false

    if (requiresMfa) {
      let verified = false

      try {
        const secret = decryptProfileSecret(user.profile_security.mfa_secret_encrypted)

        verified = verifyTotpCode(secret, mfaCode)
      } catch {
        verified = false
      }

      recoveryCodeHashes = Array.isArray(user.profile_security.recovery_code_hashes)
        ? user.profile_security.recovery_code_hashes
        : []

      if (!verified && isRecoveryCode(recoveryCodeHashes, mfaCode)) {
        verified = true
        usesRecoveryCode = true
      }

      if (!verified) return null
    }

    const consumed = await transaction.verificationToken.deleteMany({
      where: { identifier: challenge.identifier, token: challenge.token, expires: { gt: now } }
    })

    if (consumed.count !== 1) return null

    if (usesRecoveryCode) {
      const usedCodeHash = hashRecoveryCode(mfaCode)
      const remainingRecoveryCodes = recoveryCodeHashes.filter(codeHash => codeHash !== usedCodeHash)

      const updated = await transaction.profilesecurity.updateMany({
        where: { user_id: user.id, recovery_code_hashes: { equals: recoveryCodeHashes } },
        data: { recovery_code_hashes: remainingRecoveryCodes }
      })

      if (updated.count !== 1) throw new Error('Recovery code could not be consumed.')
    }

    return user
  })

export const authOptions = {
  adapter: PrismaAdapter(prisma),
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    CredentialProvider({
      name: 'Credentials',
      type: 'credentials',
      credentials: {
        loginChallenge: { label: 'Login challenge', type: 'text' },
        mfaCode: { label: 'Authentication code', type: 'text' },
        rememberMe: { label: 'Remember Me', type: 'checkbox' }
      },
      async authorize(credentials) {
        const loginChallenge = String(credentials?.loginChallenge || '').trim()

        if (!loginChallenge) return null

        const user = await authorizeLoginChallenge({
          loginChallenge,
          mfaCode: String(credentials?.mfaCode || '').trim()
        })

        if (!user) return null

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          rememberMe: credentials?.rememberMe === 'true'
        }
      }
    }),
    GoogleProvider({ clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET })
  ],
  session: { strategy: 'jwt', maxAge: REMEMBERED_SESSION_MAX_AGE },
  jwt: {
    encode: params =>
      encodeJwt({ ...params, maxAge: params.token?.rememberMe ? REMEMBERED_SESSION_MAX_AGE : STANDARD_SESSION_MAX_AGE })
  },
  pages: { signIn: '/login' },
  callbacks: {
    async signIn({ user, account }) {
      // TOTP is verified by the Credentials provider. Do not let an OAuth sign-in
      // bypass it for an account that has chosen to protect itself with MFA.
      if (account?.provider === 'credentials' || (!user?.id && !user?.email)) return true

      const protectedUser = await prisma.user.findFirst({
        where: {
          OR: [
            ...(user.id ? [{ id: user.id }] : []),
            ...(user.email ? [{ email: user.email.trim().toLowerCase() }] : [])
          ]
        },
        select: {
          locale: true,
          profile_security: { select: { mfa_enabled: true } }
        }
      })

      if (!protectedUser?.profile_security?.mfa_enabled) return true

      const locale = protectedUser.locale || 'en'

      return `/${locale}/login?error=${MFA_CREDENTIALS_REQUIRED_CODE}`
    },
    async jwt({ token, user }) {
      const userId = user?.id || token.sub

      if (user) token.rememberMe = user.rememberMe === true
      if (!userId) return token

      const accessUser = await getUserAccess(userId)

      if (!accessUser) {
        token.accountStatus = 'INACTIVE'
        token.staffStatus = null
        token.error = USER_DEACTIVATED_CODE
        token.roles = []
        token.permissions = []
        token.all_permissions = false

        return token
      }

      const deactivated = isAccessDeactivated(accessUser)

      if (user && !deactivated) {
        const currentSessionStartedAt = new Date()
        const sessionId = randomUUID()
        const metadata = await requestSessionMetadata()

        token.previousLoginAt = accessUser.last_login_at?.toISOString() ?? null
        token.currentSessionStartedAt = currentSessionStartedAt.toISOString()
        token.sessionId = sessionId
        token.sessionVersion = accessUser.session_version

        await prisma.$transaction([
          prisma.user.update({ where: { id: accessUser.id }, data: { last_login_at: currentSessionStartedAt } }),
          prisma.useractivesession.create({
            data: { id: sessionId, user_id: accessUser.id, issued_at: currentSessionStartedAt, last_active_at: currentSessionStartedAt, ...metadata }
          })
        ])
      }

      if (!user) {
        const activeSession =
          typeof token.sessionId === 'string'
            ? await prisma.useractivesession.findFirst({
                where: { id: token.sessionId, user_id: accessUser.id, revoked_at: null },
                select: { id: true, last_active_at: true }
              })
            : null

        if (!activeSession || token.sessionVersion !== accessUser.session_version) {
          token.error = SESSION_REVOKED_CODE
          token.roles = []
          token.permissions = []
          token.all_permissions = false

          return token
        }

        if (activeSession.last_active_at.getTime() < Date.now() - 5 * 60 * 1000) {
          await prisma.useractivesession.update({ where: { id: activeSession.id }, data: { last_active_at: new Date() } })
        }
      }

      const accessClaims = deactivated ? { roles: [], permissions: [], all_permissions: false } : getAccessClaims(accessUser)

      token.id = accessUser.id
      token.name = accessUser.name
      token.email = accessUser.email
      token.picture = accessUser.staff?.profile_image || accessUser.image
      token.locale = accessUser.locale
      token.accountStatus = accessUser.account_status
      token.staffStatus = accessUser.staff?.status ?? null
      token.error = deactivated ? USER_DEACTIVATED_CODE : undefined
      token.roles = accessClaims.roles
      token.permissions = accessClaims.permissions
      token.all_permissions = accessClaims.all_permissions

      return token
    },
    async session({ session, token }) {
      const sessionMaxAge = token.rememberMe ? REMEMBERED_SESSION_MAX_AGE : STANDARD_SESSION_MAX_AGE

      session.expires = new Date(Date.now() + sessionMaxAge * 1000).toISOString()

      if (session.user) {
        session.user.id = token.id || token.sub
        session.user.name = token.name
        session.user.email = token.email
        session.user.image = token.picture
        session.user.locale = token.locale
        session.user.accountStatus = token.accountStatus
        session.user.staffStatus = token.staffStatus
        session.user.roles = token.roles || []
        session.user.permissions = token.permissions || []
        session.user.all_permissions = token.all_permissions === true
        session.user.rememberMe = token.rememberMe === true
        session.user.currentSessionStartedAt = token.currentSessionStartedAt || null
        session.user.previousLoginAt = token.previousLoginAt || null
        session.user.sessionId = token.sessionId || null
      }

      session.error = token.error || null

      return session
    }
  }
}
