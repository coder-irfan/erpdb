'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

import {
  convertAtLockedExchangeRate,
  convertToBaseCurrency,
  formatCurrency as formatMoney,
  normalizeCurrency,
  toFiniteNumber
} from '@/utils/formatCurrency'

const CURRENCY_PREFERENCE_KEY = 'services-dashboard.display-currency'

const CurrencyContext = createContext(null)

export const CurrencyProvider = ({ children, initialCurrency = 'AFN', exchangeRate = 65 }) => {
  const defaultCurrency = normalizeCurrency(initialCurrency)
  const [currentCurrency, setCurrentCurrency] = useState(defaultCurrency)
  const normalizedExchangeRate = toFiniteNumber(exchangeRate) || 65

  useEffect(() => {
    const savedCurrency = window.localStorage.getItem(CURRENCY_PREFERENCE_KEY)

    if (savedCurrency) {
      const normalizedCurrency = normalizeCurrency(savedCurrency)

      setCurrentCurrency(current => (current === normalizedCurrency ? current : normalizedCurrency))
    }
  }, [])

  const selectCurrency = useCallback(nextCurrency => {
    const normalizedCurrency = normalizeCurrency(nextCurrency)

    setCurrentCurrency(current => (current === normalizedCurrency ? current : normalizedCurrency))
    window.localStorage.setItem(CURRENCY_PREFERENCE_KEY, normalizedCurrency)
  }, [])

  const convertCurrency = useCallback(
    (amount, sourceCurrency = 'AFN', targetCurrency = currentCurrency) =>
      convertToBaseCurrency(amount, sourceCurrency, normalizedExchangeRate, targetCurrency),
    [currentCurrency, normalizedExchangeRate]
  )

  // Formatting a stored amount must never silently revalue it with the latest
  // global quote. Components that have a record's rate use
  // `formatHistoricalCurrency`; aggregate views receive a pre-calculated
  // historical total from the server.
  const formatCurrency = useCallback(
    (amount, locale = 'en', currency = 'AFN') => formatMoney(amount, locale, currency),
    []
  )

  // Use a record's own exchange-rate snapshot when showing historical money.
  // `convertCurrency` intentionally remains available for live/current-rate
  // valuation widgets, such as aggregate dashboard forecasts.
  const convertHistoricalCurrency = useCallback(
    (amount, sourceCurrency, exchangeRate, targetCurrency = currentCurrency) =>
      convertAtLockedExchangeRate(amount, sourceCurrency, exchangeRate, targetCurrency),
    [currentCurrency]
  )

  const formatHistoricalCurrency = useCallback(
    (amount, locale = 'en', sourceCurrency = 'AFN', exchangeRate = 1, targetCurrency = currentCurrency) =>
      formatMoney(
        convertHistoricalCurrency(amount, sourceCurrency, exchangeRate, targetCurrency),
        locale,
        targetCurrency
      ),
    [convertHistoricalCurrency, currentCurrency]
  )

  // Aggregate endpoints provide both their ledger-AFN amount (`total`) and
  // their historical USD total (`totalUsd`).  Select the pre-calculated value
  // here so a preference change never applies the current Setup rate to old
  // records. Preserve null for users who cannot view monetary amounts.
  const getHistoricalAggregate = useCallback(
    (summary, key, targetCurrency = currentCurrency) => {
      if (!summary || summary[key] == null) return summary?.[key] ?? null

      return targetCurrency === 'USD' ? summary[`${key}Usd`] ?? null : summary[key]
    },
    [currentCurrency]
  )

  const value = useMemo(
    () => ({
      currentCurrency,

      // Kept as an alias while existing consumers migrate to the clearer name.
      currency: currentCurrency,
      exchangeRate: normalizedExchangeRate,
      setCurrency: selectCurrency,
      convertCurrency,
      formatCurrency,
      convertHistoricalCurrency,
      formatHistoricalCurrency,
      getHistoricalAggregate
    }),
    [
      convertCurrency,
      convertHistoricalCurrency,
      currentCurrency,
      formatCurrency,
      formatHistoricalCurrency,
      getHistoricalAggregate,
      normalizedExchangeRate,
      selectCurrency
    ]
  )

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>
}

export const useCurrency = () => {
  const context = useContext(CurrencyContext)

  if (!context) throw new Error('useCurrency must be used within a CurrencyProvider')

  return context
}
