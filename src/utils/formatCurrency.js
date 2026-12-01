import { Prisma } from '@prisma/client'

const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }
const SUPPORTED_CURRENCIES = new Set(['AFN', 'USD'])

export const SYSTEM_BASE_CURRENCY = 'AFN'

export const normalizeCurrency = currency => (SUPPORTED_CURRENCIES.has(currency) ? currency : 'AFN')

export const toFiniteNumber = value => {
  const numericValue = Number(value ?? 0)

  return Number.isFinite(numericValue) ? numericValue : 0
}

export const toNullableFiniteNumber = value =>
  value === null || value === undefined || value === '' ? null : toFiniteNumber(value)

export const decimalToNumber = value => toFiniteNumber(value)

/**
 * Monetary calculations must remain Decimal values until they cross an API or
 * formatting boundary. Do not persist a Decimal reconstructed from a Number.
 */
export const toMoneyDecimal = value => {
  try {
    const decimal = new Prisma.Decimal(value ?? 0)

    return decimal.isFinite() ? decimal : new Prisma.Decimal(0)
  } catch {
    return new Prisma.Decimal(0)
  }
}

export const moneyDecimalToNumber = value => toMoneyDecimal(value).toNumber()

const decimalPlaces = fractionDigits => {
  const parsed = Number.parseInt(fractionDigits, 10)

  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 10 ? parsed : 0
}

export const roundMoneyDecimal = (value, fractionDigits = 2) =>
  toMoneyDecimal(value).toDecimalPlaces(decimalPlaces(fractionDigits), Prisma.Decimal.ROUND_HALF_UP)

export const subtractMoneyDecimal = (minuend, subtrahend, fractionDigits = 2) =>
  roundMoneyDecimal(toMoneyDecimal(minuend).minus(toMoneyDecimal(subtrahend)), fractionDigits)

/**
 * Round monetary values at the system boundary instead of truncating them.
 * Keeping this in one place also prevents binary floating-point residue from
 * leaking into API payloads after additions, conversions, or subtractions.
 */
export const roundMoney = (value, fractionDigits = 2) => {
  return roundMoneyDecimal(value, fractionDigits).toNumber()
}

export const roundAfn = value => roundMoney(value, 0)

export const moneyToFixed = (value, fractionDigits = 2) => roundMoney(value, fractionDigits).toFixed(fractionDigits)

export const subtractMoney = (minuend, subtrahend, fractionDigits = 2) =>
  subtractMoneyDecimal(
    roundMoneyDecimal(minuend, fractionDigits),
    roundMoneyDecimal(subtrahend, fractionDigits),
    fractionDigits
  ).toNumber()

export const formatCurrency = (value, locale = 'en', currency = 'AFN') => {
  const resolvedLocale = SUPPORTED_CURRENCIES.has(locale) ? 'en' : locale
  const resolvedCurrency = normalizeCurrency(SUPPORTED_CURRENCIES.has(locale) ? locale : currency)
  const amount = toFiniteNumber(value)
  const isRtl = resolvedLocale === 'fa' || resolvedLocale === 'ps'

  const formatted = new Intl.NumberFormat(localeMap[resolvedLocale] || localeMap.en, {
    minimumFractionDigits: resolvedCurrency === 'USD' ? 2 : 0,
    maximumFractionDigits: resolvedCurrency === 'USD' ? 2 : 0
  }).format(resolvedCurrency === 'AFN' ? roundAfn(amount) : amount)

  // Keep the monetary token in an LTR isolate inside RTL PDFs. This prevents
  // the symbol/code from separating from, or visually reversing around, digits.
  const valueWithCurrency = resolvedCurrency === 'USD' ? `$${formatted}` : `${formatted} AFN`

  return isRtl ? `\u200E${valueWithCurrency}\u200E` : valueWithCurrency
}

// Contract documents keep their financial values visually stable in every
// language: Latin digits plus exactly one ISO currency code.
export const formatContractCurrency = (value, currency = 'AFN') => {
  const resolvedCurrency = normalizeCurrency(currency)
  const amount = toFiniteNumber(value)

  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: resolvedCurrency === 'USD' ? 2 : 0,
    maximumFractionDigits: resolvedCurrency === 'USD' ? 2 : 0
  }).format(resolvedCurrency === 'AFN' ? roundAfn(amount) : amount)

  return `${formatted} ${resolvedCurrency}`
}

export const formatContractNumber = (value, options = {}) =>
  new Intl.NumberFormat('en-US', {
    maximumFractionDigits: options.maximumFractionDigits ?? 0,
    minimumFractionDigits: options.minimumFractionDigits ?? 0,
    useGrouping: options.useGrouping ?? false
  }).format(toFiniteNumber(value))

/**
 * Converts a native monetary amount to the immutable ERP ledger currency.
 * For AFN the effective rate is always 1; for USD the stored/snapshotted rate
 * is the number of AFN per USD.
 */
export const normalizeToAfn = (amount, currency = SYSTEM_BASE_CURRENCY, exchangeRate = 1) => {
  return normalizeToAfnDecimal(amount, currency, exchangeRate).toNumber()
}

export const normalizeToAfnDecimal = (amount, currency = SYSTEM_BASE_CURRENCY, exchangeRate = 1) => {
  const sourceCurrency = normalizeCurrency(currency)
  const numericAmount = toMoneyDecimal(amount)

  if (sourceCurrency === SYSTEM_BASE_CURRENCY) return roundMoneyDecimal(numericAmount)

  const rate = toMoneyDecimal(exchangeRate)

  return rate.greaterThan(0) ? roundMoneyDecimal(numericAmount.mul(rate)) : new Prisma.Decimal(0)
}

export const effectiveAfnExchangeRate = (currency, exchangeRate) =>
  normalizeCurrency(currency) === SYSTEM_BASE_CURRENCY ? 1 : toFiniteNumber(exchangeRate)

export const sumInAfn = (entries, getMoney = entry => entry) =>
  roundMoneyDecimal(
    (entries || []).reduce((total, entry) => {
      const money = getMoney(entry) || {}

      return total.plus(normalizeToAfnDecimal(money.amount, money.currency, money.exchangeRate))
    }, new Prisma.Decimal(0))
  ).toNumber()

export const convertToBaseCurrency = (amount, currency, exchangeRate, baseCurrency = 'AFN') => {
  return convertToBaseCurrencyDecimal(amount, currency, exchangeRate, baseCurrency).toNumber()
}

/**
 * Converts an amount using the exchange-rate snapshot saved with that record.
 *
 * This must be used for historical transaction display.  The application-wide
 * Setup rate is only a default for a new entry; using it here would make a
 * prior transaction appear to change value when today's rate changes.
 */
export const convertAtLockedExchangeRate = (amount, currency, exchangeRate, targetCurrency = SYSTEM_BASE_CURRENCY) => {
  return convertToBaseCurrency(amount, currency, exchangeRate, targetCurrency)
}

export const convertToBaseCurrencyDecimal = (amount, currency, exchangeRate, baseCurrency = 'AFN') => {
  const sourceCurrency = normalizeCurrency(currency)
  const targetCurrency = normalizeCurrency(baseCurrency)
  const numericAmount = toMoneyDecimal(amount)
  const rate = toMoneyDecimal(exchangeRate)

  if (targetCurrency === SYSTEM_BASE_CURRENCY) return normalizeToAfnDecimal(numericAmount, sourceCurrency, exchangeRate)
  if (sourceCurrency === targetCurrency) return roundMoneyDecimal(numericAmount)
  if (!rate.isFinite() || rate.lessThanOrEqualTo(0)) return new Prisma.Decimal(0)

  return roundMoneyDecimal(sourceCurrency === 'USD' ? numericAmount.mul(rate) : numericAmount.div(rate))
}

export const convertAfnToUsd = (amountInAfn, exchangeRate) => {
  return convertAfnToUsdDecimal(amountInAfn, exchangeRate).toNumber()
}

export const convertAfnToUsdDecimal = (amountInAfn, exchangeRate) => {
  const amount = toMoneyDecimal(amountInAfn)
  const rate = toMoneyDecimal(exchangeRate)

  return rate.greaterThan(0) ? roundMoneyDecimal(amount.div(rate)) : new Prisma.Decimal(0)
}

/**
 * Builds a USD total from immutable AFN ledger values.  Each entry is divided
 * by the exchange-rate snapshot saved on that entry before the values are
 * added together.  Converting one already-summed AFN total with today's rate
 * would silently revalue historical transactions.
 */
export const sumBaseAtLockedRatesToUsd = (entries, getEntry = entry => entry) =>
  roundMoneyDecimal(
    (entries || []).reduce((total, entry) => {
      const value = getEntry(entry) || {}
      const amountBase = toMoneyDecimal(value.amountBase ?? value.amount_base)
      const rate = toMoneyDecimal(value.exchangeRate ?? value.exchange_rate)

      return rate.greaterThan(0) ? total.plus(amountBase.div(rate)) : total
    }, new Prisma.Decimal(0))
  ).toNumber()
