import { NextResponse } from 'next/server'

import { expirePendingLeaves } from '@/libs/hrmLeaves'
import { isCronRequestAuthorized } from '@/libs/cronAuthorization'
import { prisma } from '@/libs/prisma'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

const expirePending = async request => {
  if (!isCronRequestAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized cron request.' }, { status: 401 })
  }

  try {
    const expiredCount = await expirePendingLeaves(prisma)

    return NextResponse.json({ success: true, executedAt: new Date().toISOString(), expiredCount })
  } catch {
    return NextResponse.json({ success: false, error: 'Pending leave expiry failed.' }, { status: 500 })
  }
}

export const GET = expirePending
export const POST = expirePending
