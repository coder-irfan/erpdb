import {
  boolean,
  email,
  literal,
  maxLength,
  nonEmpty,
  object,
  optional,
  picklist,
  pipe,
  regex,
  string,
  trim,
  union
} from 'valibot'

const defaultMessages = {
  required: 'This field is required.',
  emailInvalid: 'Enter a valid company email address.',
  valueTooLong: 'This value is too long.',
  invalidImagePath: 'Select a valid locally uploaded image.',
  invalidTime: 'Enter a valid time in HH:mm format.',
  invalidExchangeRate: 'Enter a valid USD/AFN exchange rate.',
  invalidWeekendDays: 'Friday is the only supported weekend day.',
  invalidThemeColor: 'Enter a valid hexadecimal theme color.',
  invalidLetterheadMargin: 'Enter a letterhead margin from 0 to 100 millimeters.'
}

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const HEX_COLOR_PATTERN = /^#(?:[\da-f]{3}|[\da-f]{6})$/i
const LETTERHEAD_MARGIN_PATTERN = /^(?:0|[1-9]\d?|100)$/

const requiredText = (messages, length = 191) =>
  pipe(string(messages.required), trim(), nonEmpty(messages.required), maxLength(length, messages.valueTooLong))

const optionalText = (messages, length = 500) =>
  optional(pipe(string(), trim(), maxLength(length, messages.valueTooLong)), '')

const optionalEmail = messages =>
  optional(
    union([
      literal(''),
      pipe(string(messages.emailInvalid), trim(), email(messages.emailInvalid), maxLength(191, messages.valueTooLong))
    ]),
    ''
  )

const requiredTime = messages =>
  pipe(string(messages.invalidTime), trim(), nonEmpty(messages.required), regex(TIME_PATTERN, messages.invalidTime))

export const createCompanySetupSchema = customMessages => {
  const messages = { ...defaultMessages, ...customMessages }

  return object({
    app_name: requiredText(messages),
    company_name: requiredText(messages),
    company_logo: optionalText(messages, 2000),
    letterhead_url: optionalText(messages, 2000),
    letterhead_margin_top_mm: pipe(string(messages.invalidLetterheadMargin), trim(), regex(LETTERHEAD_MARGIN_PATTERN, messages.invalidLetterheadMargin)),
    letterhead_margin_right_mm: pipe(string(messages.invalidLetterheadMargin), trim(), regex(LETTERHEAD_MARGIN_PATTERN, messages.invalidLetterheadMargin)),
    letterhead_margin_bottom_mm: pipe(string(messages.invalidLetterheadMargin), trim(), regex(LETTERHEAD_MARGIN_PATTERN, messages.invalidLetterheadMargin)),
    letterhead_margin_left_mm: pipe(string(messages.invalidLetterheadMargin), trim(), regex(LETTERHEAD_MARGIN_PATTERN, messages.invalidLetterheadMargin)),
    company_email: optionalEmail(messages),
    company_phone: optionalText(messages, 100),
    company_address: optionalText(messages, 2000),
    company_tax_id: optionalText(messages, 191),
    signatory_name: optionalText(messages, 191),
    signatory_title: optionalText(messages, 191),
    signatory_stamp: optionalText(messages, 2000),
    currency_code: picklist(['AFN', 'USD'], messages.required),
    usd_afn_exchange_rate: pipe(
      string(messages.invalidExchangeRate),
      trim(),
      regex(/^\d+(?:\.\d{1,4})?$/, messages.invalidExchangeRate)
    ),
    default_work_start: requiredTime(messages),
    default_work_end: requiredTime(messages),
    weekend_days: pipe(string(messages.invalidWeekendDays), trim(), regex(/^5$/, messages.invalidWeekendDays)),
    lightLogoUrl: optionalText(messages, 2000),
    darkLogoUrl: optionalText(messages, 2000),
    faviconUrl: optionalText(messages, 2000),
    primaryColorLight: pipe(
      string(messages.invalidThemeColor),
      trim(),
      regex(HEX_COLOR_PATTERN, messages.invalidThemeColor)
    ),
    secondaryColorLight: pipe(
      string(messages.invalidThemeColor),
      trim(),
      regex(HEX_COLOR_PATTERN, messages.invalidThemeColor)
    ),
    primaryColorDark: pipe(
      string(messages.invalidThemeColor),
      trim(),
      regex(HEX_COLOR_PATTERN, messages.invalidThemeColor)
    ),
    secondaryColorDark: pipe(
      string(messages.invalidThemeColor),
      trim(),
      regex(HEX_COLOR_PATTERN, messages.invalidThemeColor)
    ),
    updateNavigationBranding: optional(boolean(), true)
  })
}

export const companySetupSchema = createCompanySetupSchema(defaultMessages)
