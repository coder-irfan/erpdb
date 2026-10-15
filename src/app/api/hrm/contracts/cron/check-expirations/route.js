import { NextResponse } from 'next/server'

import { runStaffContractExpiration } from '@/actions/hrm/contracts'
import { recordScheduledJobFailure } from '@/libs/actionableNotifications'
import { isCronRequestAuthorized } from '@/libs/cronAuthorization'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

const runExpiration = async request => {
  if (!isCronRequestAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized cron request.' }, { status: 401 })
  }

  try {
    const data = await runStaffContractExpiration()

    return NextResponse.json({ success: true, executedAt: new Date().toISOString(), data })
  } catch (error) {
    console.error('Staff contract expiration failed.', error)
    await recordScheduledJobFailure({ source: 'STAFF_CONTRACT_EXPIRATION', error })

    return NextResponse.json({ success: false, error: 'Staff contract expiration failed.' }, { status: 500 })
  }
}

export const GET = runExpiration
export const POST = runExpiration
