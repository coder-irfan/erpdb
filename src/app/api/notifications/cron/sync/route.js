import { NextResponse } from 'next/server'

import { recordScheduledJobFailure, syncActionableNotifications } from '@/libs/actionableNotifications'
import { isCronRequestAuthorized } from '@/libs/cronAuthorization'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

const sync = async request => {
  if (!isCronRequestAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized cron request.' }, { status: 401 })
  }

  try {
    const generated = await syncActionableNotifications()

    return NextResponse.json({ success: true, generated, executedAt: new Date().toISOString() })
  } catch (error) {
    console.error('Notification synchronization failed.', error)
    await recordScheduledJobFailure({ source: 'NOTIFICATION_SYNC', error })

    return NextResponse.json({ success: false, error: 'Notification synchronization failed.' }, { status: 500 })
  }
}

export const GET = sync
export const POST = sync
