'use server'

import { revalidatePath } from 'next/cache'

import { Prisma } from '@prisma/client'
import sanitizeHtml from 'sanitize-html'
import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { authorizeAction } from '@/libs/actionAuthorization'
import { prisma } from '@/libs/prisma'
import { createOffDaySchema } from '@/schemas/offDays'
import { getDictionary } from '@/utils/getDictionary'
import { toUtcDateOnly, utcDateKey } from '@/utils/utcDate'

const READ_PERMISSIONS = ['options_hrm_off_days:read', 'hrm:read']
const MANAGE_PERMISSIONS = ['options_hrm_off_days:manage', 'hrm:write']
const MAX_PAGE_SIZE = 100

const cleanText = value => sanitizeHtml(String(value || ''), { allowedTags: [], allowedAttributes: {} }).trim()
const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)

const selectedName = (record, locale) =>
  (locale === 'fa' ? record.name_fa : locale === 'ps' ? record.name_ps : record.name_en) ||
  record.name_en ||
  record.name_fa ||
  record.name_ps ||
  record.name

const normalizeRecord = (record, locale) => ({
  id: record.id,
  name: selectedName(record, locale),
  name_en: record.name_en || record.name,
  name_fa: record.name_fa || '',
  name_ps: record.name_ps || '',
  start_date: utcDateKey(record.date),
  end_date: utcDateKey(record.end_date || record.date),
  type: record.type === 'UNPAID' ? 'UNPAID' : 'PAID',
  description: record.description || '',
  is_active: record.is_active,
  created_at: record.created_at.toISOString(),
  updated_at: record.updated_at.toISOString()
})

const getContext = async (payload, permissions) => {
  const locale = normalizeLocale(payload?.locale)
  const dictionary = (await getDictionary(locale)).offDays
  const authorization = await authorizeAction(permissions)

  if (!authorization.authorized) {
    return {
      authorized: false,
      locale,
      dictionary,
      code: authorization.code,
      error:
        authorization.code === 'UNAUTHENTICATED' ? dictionary.messages.unauthenticated : dictionary.messages.forbidden
    }
  }

  return { authorized: true, locale, dictionary, session: authorization.session }
}

const monthsInRange = (start, end) => {
  const months = []
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1))
  const final = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1))

  while (cursor <= final) {
    months.push(cursor.toISOString().slice(0, 7))
    cursor.setUTCMonth(cursor.getUTCMonth() + 1)
  }

  return months
}

const affectedMonths = (...ranges) => [
  ...new Set(ranges.flatMap(range => (range ? monthsInRange(range.start, range.end) : [])))
]

const checkPayrollAndFlagDrafts = async (transaction, months, dictionary) => {
  if (!months.length) return { draftCount: 0 }

  const locked = await transaction.financesalary.findFirst({
    where: { timesheet_month: { in: months }, status: { in: ['FINALIZED', 'PAID'] } },
    select: { timesheet_month: true, status: true }
  })

  if (locked) {
    const error = new Error(dictionary.messages.payrollLocked)

    error.code = 'PAYROLL_PERIOD_LOCKED'
    throw error
  }

  const result = await transaction.financesalary.updateMany({
    where: { timesheet_month: { in: months }, status: 'DRAFT' },
    data: { needs_recalculation: true }
  })

  return { draftCount: result.count }
}

const assertNoOverlap = async (transaction, { id, start, end, isActive }, dictionary) => {
  if (!isActive) return

  const overlap = await transaction.companyholiday.findFirst({
    where: {
      is_active: true,
      ...(id ? { id: { not: id } } : {}),
      date: { lte: end },
      end_date: { gte: start }
    },
    select: { name: true, name_en: true, name_fa: true, name_ps: true }
  })

  if (overlap) {
    const error = new Error(dictionary.messages.overlap.replace('{name}', selectedName(overlap, dictionary.locale)))

    error.code = 'HOLIDAY_RANGE_OVERLAP'
    throw error
  }
}

const validatedPayload = (payload, dictionary) => {
  const validation = safeParse(createOffDaySchema(dictionary.validation), {
    name_en: cleanText(payload?.name_en),
    name_fa: cleanText(payload?.name_fa),
    name_ps: cleanText(payload?.name_ps),
    start_date: payload?.start_date || '',
    end_date: payload?.end_date || '',
    type: payload?.type || 'PAID',
    description: cleanText(payload?.description),
    is_active: payload?.is_active !== false
  })

  if (!validation.success) {
    return { error: validation.issues[0]?.message || dictionary.validation.invalidSubmission }
  }

  const start = toUtcDateOnly(validation.output.start_date)
  const end = toUtcDateOnly(validation.output.end_date)

  if (!start || !end) return { error: dictionary.validation.dateInvalid }
  if (end < start) return { error: dictionary.validation.endBeforeStart }

  return { values: validation.output, start, end }
}

const EXPECTED_ERROR_CODES = new Set(['PAYROLL_PERIOD_LOCKED', 'HOLIDAY_RANGE_OVERLAP', 'HOLIDAY_NOT_FOUND'])

const actionError = (error, dictionary) => {
  const expected = EXPECTED_ERROR_CODES.has(error?.code)

  return {
    success: false,
    code: expected ? error.code : 'OFF_DAY_OPERATION_FAILED',
    error: expected ? error.message : dictionary.messages.operationFailed
  }
}

export const getOffDays = async (payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const page = Math.max(1, Number.parseInt(payload.page || '1', 10) || 1)
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(payload.limit || '10', 10) || 10))
  const search = cleanText(payload.search)
  const status = payload.status === 'active' ? true : payload.status === 'inactive' ? false : null

  const where = {
    ...(status !== null ? { is_active: status } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search } },
            { name_en: { contains: search } },
            { name_fa: { contains: search } },
            { name_ps: { contains: search } },
            { description: { contains: search } }
          ]
        }
      : {})
  }

  try {
    const [records, totalCount, activeCount] = await Promise.all([
      prisma.companyholiday.findMany({
        where,
        orderBy: [{ date: 'desc' }, { created_at: 'desc' }],
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.companyholiday.count({ where }),
      prisma.companyholiday.count({ where: { is_active: true } })
    ])

    return {
      success: true,
      data: {
        records: records.map(record => normalizeRecord(record, context.locale)),
        totalCount,
        activeCount,
        page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit))
      }
    }
  } catch {
    return { success: false, code: 'OFF_DAYS_LOAD_FAILED', error: context.dictionary.messages.loadFailed }
  }
}

export const createOffDay = async payload => {
  const context = await getContext(payload, MANAGE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const parsed = validatedPayload(payload, context.dictionary)

  if (parsed.error) return { success: false, code: 'VALIDATION_ERROR', error: parsed.error }

  try {
    const result = await prisma.$transaction(
      async transaction => {
        await assertNoOverlap(
          transaction,
          { start: parsed.start, end: parsed.end, isActive: parsed.values.is_active },
          { ...context.dictionary, locale: context.locale }
        )

        const payroll = parsed.values.is_active
          ? await checkPayrollAndFlagDrafts(
              transaction,
              affectedMonths({ start: parsed.start, end: parsed.end }),
              context.dictionary
            )
          : { draftCount: 0 }

        const record = await transaction.companyholiday.create({
          data: {
            name: parsed.values.name_en,
            name_en: parsed.values.name_en,
            name_fa: parsed.values.name_fa,
            name_ps: parsed.values.name_ps,
            date: parsed.start,
            end_date: parsed.end,
            type: parsed.values.type,
            description: parsed.values.description || null,
            is_active: parsed.values.is_active
          }
        })

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'COMPANY_HOLIDAY_CREATED',
            module: 'HRM',
            entity_type: 'CompanyHoliday',
            entity_id: record.id,
            details: {
              startDate: parsed.values.start_date,
              endDate: parsed.values.end_date,
              type: parsed.values.type,
              draftPayrollRowsFlagged: payroll.draftCount
            }
          }
        })

        return { record, draftCount: payroll.draftCount }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    revalidatePath(`/${context.locale}/options/hrm/off-days`)

    return {
      success: true,
      data: normalizeRecord(result.record, context.locale),
      message: result.draftCount ? context.dictionary.messages.createdDraftFlagged : context.dictionary.messages.created
    }
  } catch (error) {
    return actionError(error, context.dictionary)
  }
}

export const updateOffDay = async (id, payload) => {
  const context = await getContext(payload, MANAGE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const normalizedId = typeof id === 'string' ? id.trim() : ''
  const parsed = validatedPayload(payload, context.dictionary)

  if (!normalizedId || parsed.error) {
    return { success: false, code: 'VALIDATION_ERROR', error: parsed.error || context.dictionary.messages.notFound }
  }

  try {
    const result = await prisma.$transaction(
      async transaction => {
        const existing = await transaction.companyholiday.findUnique({ where: { id: normalizedId } })

        if (!existing) {
          const error = new Error(context.dictionary.messages.notFound)

          error.code = 'HOLIDAY_NOT_FOUND'
          throw error
        }

        await assertNoOverlap(
          transaction,
          { id: normalizedId, start: parsed.start, end: parsed.end, isActive: parsed.values.is_active },
          { ...context.dictionary, locale: context.locale }
        )

        const payroll =
          existing.is_active || parsed.values.is_active
            ? await checkPayrollAndFlagDrafts(
                transaction,
                affectedMonths(
                  existing.is_active ? { start: existing.date, end: existing.end_date || existing.date } : null,
                  parsed.values.is_active ? { start: parsed.start, end: parsed.end } : null
                ),
                context.dictionary
              )
            : { draftCount: 0 }

        const record = await transaction.companyholiday.update({
          where: { id: normalizedId },
          data: {
            name: parsed.values.name_en,
            name_en: parsed.values.name_en,
            name_fa: parsed.values.name_fa,
            name_ps: parsed.values.name_ps,
            date: parsed.start,
            end_date: parsed.end,
            type: parsed.values.type,
            description: parsed.values.description || null,
            is_active: parsed.values.is_active
          }
        })

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action:
              existing.is_active !== record.is_active ? 'COMPANY_HOLIDAY_STATUS_CHANGED' : 'COMPANY_HOLIDAY_UPDATED',
            module: 'HRM',
            entity_type: 'CompanyHoliday',
            entity_id: record.id,
            details: {
              previousStartDate: utcDateKey(existing.date),
              previousEndDate: utcDateKey(existing.end_date || existing.date),
              startDate: parsed.values.start_date,
              endDate: parsed.values.end_date,
              isActive: record.is_active,
              draftPayrollRowsFlagged: payroll.draftCount
            }
          }
        })

        return { record, draftCount: payroll.draftCount }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    revalidatePath(`/${context.locale}/options/hrm/off-days`)

    return {
      success: true,
      data: normalizeRecord(result.record, context.locale),
      message: result.draftCount ? context.dictionary.messages.updatedDraftFlagged : context.dictionary.messages.updated
    }
  } catch (error) {
    return actionError(error, context.dictionary)
  }
}

export const deleteOffDay = async (id, payload = {}) => {
  const context = await getContext(payload, MANAGE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const normalizedId = typeof id === 'string' ? id.trim() : ''

  try {
    const result = await prisma.$transaction(
      async transaction => {
        const existing = await transaction.companyholiday.findUnique({ where: { id: normalizedId } })

        if (!existing) {
          const error = new Error(context.dictionary.messages.notFound)

          error.code = 'HOLIDAY_NOT_FOUND'
          throw error
        }

        const payroll = existing.is_active
          ? await checkPayrollAndFlagDrafts(
              transaction,
              affectedMonths({ start: existing.date, end: existing.end_date || existing.date }),
              context.dictionary
            )
          : { draftCount: 0 }

        await transaction.companyholiday.delete({ where: { id: normalizedId } })
        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'COMPANY_HOLIDAY_DELETED',
            module: 'HRM',
            entity_type: 'CompanyHoliday',
            entity_id: normalizedId,
            details: {
              name: existing.name,
              startDate: utcDateKey(existing.date),
              endDate: utcDateKey(existing.end_date || existing.date),
              draftPayrollRowsFlagged: payroll.draftCount
            }
          }
        })

        return payroll
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    revalidatePath(`/${context.locale}/options/hrm/off-days`)

    return {
      success: true,
      message: result.draftCount ? context.dictionary.messages.deletedDraftFlagged : context.dictionary.messages.deleted
    }
  } catch (error) {
    return actionError(error, context.dictionary)
  }
}
