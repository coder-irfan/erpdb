import { NextResponse } from 'next/server'

import { runContractExpirationAuditCore } from '@/libs/contractExpirationAudit'
import { isCronRequestAuthorized } from '@/libs/cronAuthorization'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

const runAudit = async request => {
  if (!isCronRequestAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized cron request.' }, { status: 401 })
  }

  try {
    const data = await runContractExpirationAuditCore()

    return NextResponse.json({ success: true, executedAt: new Date().toISOString(), data })
  } catch {
    return NextResponse.json({ success: false, error: 'Contract expiration audit failed.' }, { status: 500 })
  }
}

export const GET = runAudit
export const POST = runAudit
