import { NextResponse } from 'next/server'

import { runStaffContractExpiration } from '@/actions/hrm/contracts'
import { isCronRequestAuthorized } from '@/libs/cronAuthorization'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(request) {
  if (!isCronRequestAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized cron request.' }, { status: 401 })
  }

  try {
    await runStaffContractExpiration()

    return NextResponse.json({ success: true, executedAt: new Date().toISOString() })
  } catch {
    return NextResponse.json({ success: false, error: 'Staff contract expiration failed.' }, { status: 500 })
  }
}
