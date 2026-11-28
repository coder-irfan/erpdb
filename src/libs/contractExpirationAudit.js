import 'server-only'

import { hasAgencyServices } from '@/libs/appMode'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { sendContractExpirationEmail } from '@/libs/mailer'
import { prisma } from '@/libs/prisma'
import { toUtcDateOnly } from '@/utils/contractDuration'

const REMINDERS = [
  { days: 30, type: '30_DAY' },
  { days: 15, type: '15_DAY' },
  { days: 7, type: '7_DAY' }
]

const HOSTING_DOMAIN_SERVICE_TYPE = 'HOSTING_DOMAIN'
const agencyServicesEnabled = hasAgencyServices()

const getTargetRange = (now, days) => {
  const start = toUtcDateOnly(now)

  start.setUTCDate(start.getUTCDate() + days)

  const end = new Date(start)

  end.setUTCDate(end.getUTCDate() + 1)

  return { start, end }
}

const getInternalRecipients = (contract, companyEmail, companyName) => {
  const accountManager = contract.account_manager || contract.client?.account_manager

  const recipients = accountManager?.email
    ? [
        {
          email: accountManager.email,
          name: `${accountManager.first_name} ${accountManager.last_name}`.trim(),
          role: 'ACCOUNT_MANAGER'
        }
      ]
    : companyEmail
      ? [
          {
            email: companyEmail,
            name: companyName || companyEmail,
            role: 'COMPANY'
          }
        ]
      : []

  return [
    ...new Map(
      recipients
        .filter(recipient => recipient.email && !recipient.email.toLowerCase().endsWith('.invalid'))
        .map(recipient => [recipient.email.toLowerCase(), recipient])
    ).values()
  ]
}

const expireEndedContracts = async ({ today, expiredStatusId, initiatedBy }) => {
  const contracts = await prisma.contract.findMany({
    where: {
      end_date: { lt: today },
      status: { is: { value: 'ACTIVE' } },
      ...(!agencyServicesEnabled && {
        OR: [{ service_type_id: null }, { vendor_id: { not: null } }]
      })
    },
    select: { id: true, contract_number: true, end_date: true }
  })

  let expired = 0

  for (const contract of contracts) {
    const didExpire = await prisma.$transaction(async transaction => {
      const update = await transaction.contract.updateMany({
        where: { id: contract.id, status: { is: { value: 'ACTIVE' } }, end_date: { lt: today } },
        data: { status_id: expiredStatusId, renewal_status: 'EXPIRED' }
      })

      if (update.count === 0) return false

      await transaction.auditlog.create({
        data: {
          user_id: initiatedBy,
          action: 'CONTRACT_EXPIRED',
          module: 'CONTRACTS',
          details: {
            contractId: contract.id,
            contractNumber: contract.contract_number,
            endDate: contract.end_date.toISOString(),
            source: 'DAILY_CONTRACT_CRON'
          }
        }
      })

      return true
    })

    if (didExpire) expired += 1
  }

  return expired
}

const dispatchNotification = async ({ contract, recipient, reminderType, send, result }) => {
  const reservation = await prisma.$transaction(async transaction => {
    await transaction.$queryRaw`SELECT id FROM contract WHERE id = ${contract.id} FOR UPDATE`

    const existing = await transaction.contractnotification.findFirst({
      where: {
        contract_id: contract.id,
        reminder_type: reminderType,
        recipient_email: recipient.email
      },
      select: { id: true, status: true }
    })

    if (existing?.status === 'FAILED') {
      return transaction.contractnotification.update({
        where: { id: existing.id },
        data: { status: 'SENDING', sent_at: new Date() },
        select: { id: true }
      })
    }

    if (existing) return null

    return transaction.contractnotification.create({
      data: {
        contract_id: contract.id,
        reminder_type: reminderType,
        recipient_email: recipient.email,
        status: 'SENDING'
      },
      select: { id: true }
    })
  })

  if (!reservation) {
    result.skipped += 1

    return false
  }

  try {
    await send()
  } catch {
    await prisma.contractnotification.updateMany({
      where: { id: reservation.id, status: 'SENDING' },
      data: { status: 'FAILED', sent_at: new Date() }
    })
    result.failed += 1

    return false
  }

  try {
    await prisma.contractnotification.update({
      where: { id: reservation.id },
      data: { status: 'SENT', sent_at: new Date() }
    })
  } catch {
    result.failed += 1

    return false
  }

  result.sent += 1

  return true
}

export const runContractExpirationAuditCore = async ({ locale = 'en', initiatedBy = null, now = new Date() } = {}) => {
  const today = toUtcDateOnly(now)
  const ranges = REMINDERS.map(reminder => ({ ...reminder, ...getTargetRange(now, reminder.days) }))

  const [expiredStatus, setup] = await Promise.all([
    prisma.option.findFirst({
      where: { category: 'CONTRACT_STATUS', value: 'EXPIRED', is_active: true },
      select: { id: true }
    }),
    getCompanySetupRecord()
  ])

  if (!expiredStatus) throw new Error('The active EXPIRED contract status is not configured.')

  const expired = await expireEndedContracts({ today, expiredStatusId: expiredStatus.id, initiatedBy })

  const contracts = agencyServicesEnabled
    ? await prisma.contract.findMany({
        where: {
          status: { is: { value: 'ACTIVE' } },
          client_id: { not: null },
          service_type: { is: { value: HOSTING_DOMAIN_SERVICE_TYPE } },
          OR: ranges.map(range => ({ end_date: { gte: range.start, lt: range.end } }))
        },
        select: {
          id: true,
          contract_number: true,
          title: true,
          end_date: true,
          client: {
            select: {
              company_name: true,
              primary_contact_name: true,
              email: true,
              account_manager: { select: { first_name: true, last_name: true, email: true } }
            }
          },
          account_manager: { select: { first_name: true, last_name: true, email: true } }
        }
      })
    : []

  const result = {
    checked: contracts.length,
    sent: 0,
    skipped: 0,
    failed: 0,
    expired,
    locale
  }

  for (const contract of contracts) {
    const recipients = getInternalRecipients(contract, setup.company_email, setup.company_name)

    const reminder = ranges.find(range => contract.end_date >= range.start && contract.end_date < range.end)

    if (!reminder) continue

    for (const recipient of recipients) {
      await dispatchNotification({
        contract,
        recipient,
        reminderType: reminder.type,
        result,
        send: () =>
          sendContractExpirationEmail({
            toEmail: recipient.email,
            recipientName: recipient.name,
            contractNumber: contract.contract_number,
            contractTitle: contract.title,
            endDate: contract.end_date,
            remainingDays: reminder.days,
            companyName: setup.company_name,
            locale,
            branding: setup
          })
      })
    }
  }

  await prisma.auditlog.create({
    data: {
      user_id: initiatedBy,
      action: 'CONTRACT_EXPIRATION_AUDIT_RUN',
      module: 'CONTRACTS',
      details: result
    }
  })

  return result
}
