import { enUS } from 'date-fns/locale'
import { faIR } from 'date-fns-jalali/locale'

import { getSharedDictionary } from '@/data/dictionaries/shared'
import { normalizeAppLocale } from '@/utils/afghanDate'

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export const AFGHAN_CALENDAR_TRANSLATIONS = Object.fromEntries(
  ['fa', 'ps'].map(locale => [locale, getSharedDictionary(locale).afghanCalendar])
)

const createAfghanLocale = locale => {
  const translations = AFGHAN_CALENDAR_TRANSLATIONS[locale]

  return {
    ...faIR,
    code: locale === 'ps' ? 'ps-AF' : 'fa-AF',
    localize: {
      ...faIR.localize,
      month: (index, options = {}) => {
        const month = translations.months[index]

        return options.width === 'narrow' ? month?.slice(0, 1) : month
      },
      day: (index, options = {}) => {
        const day = translations.weekdays[index]

        return options.width === 'narrow' || options.width === 'short' ? day?.slice(0, 1) : day
      }
    }
  }
}

export const DATE_PICKER_LOCALES = {
  en: enUS,
  fa: createAfghanLocale('fa'),
  ps: createAfghanLocale('ps')
}

export const isSolarLocale = locale => ['fa', 'ps'].includes(normalizeAppLocale(locale))

export const getDatePickerLocale = locale => DATE_PICKER_LOCALES[normalizeAppLocale(locale)]

export const isoToPickerValue = (isoString, locale = 'en') => {
  if (!isoString) return null

  const match = String(isoString).slice(0, 10).match(ISO_DATE_PATTERN)

  if (!match) return null

  const [, yearValue, monthValue, dayValue] = match
  const year = Number(yearValue)
  const month = Number(monthValue)
  const day = Number(dayValue)
  const date = new Date(year, month - 1, day, 12)

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  )
    return null

  // Locale determines presentation in the picker; the Date always represents
  // the same Gregorian civil day and deliberately uses local noon to avoid DST edges.
  normalizeAppLocale(locale)

  return date
}

export const pickerValueToIso = (pickerValue, locale = 'en') => {
  if (!pickerValue) return ''

  const date = pickerValue instanceof Date ? pickerValue : new Date(pickerValue)

  if (Number.isNaN(date.getTime())) return ''

  // MUI adapters expose the selected calendar day as a JavaScript Date. Reading
  // local civil fields avoids the UTC offset shift caused by toISOString().
  normalizeAppLocale(locale)

  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

export const isoDateTimeToPickerValue = (value, locale = 'en') => {
  if (!value) return null

  const localDateTime = String(value).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)

  if (!localDateTime) {
    const date = new Date(value)

    if (Number.isNaN(date.getTime())) return null

    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes())
  }

  const [, yearValue, monthValue, dayValue, hourValue, minuteValue] = localDateTime
  const year = Number(yearValue)
  const month = Number(monthValue)
  const day = Number(dayValue)
  const hour = Number(hourValue)
  const minute = Number(minuteValue)
  const date = new Date(year, month - 1, day, hour, minute)

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute
  )
    return null

  normalizeAppLocale(locale)

  return date
}

export const pickerValueToIsoDateTime = (pickerValue, locale = 'en') => {
  const date = pickerValue instanceof Date ? pickerValue : new Date(pickerValue)

  if (!pickerValue || Number.isNaN(date.getTime())) return ''

  normalizeAppLocale(locale)

  const datePart = pickerValueToIso(date, locale)
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')

  return `${datePart}T${hours}:${minutes}`
}
