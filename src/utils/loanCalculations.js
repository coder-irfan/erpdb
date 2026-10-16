import { Prisma } from '@prisma/client'

import { toMoneyDecimal } from './formatCurrency'

export const addUtcMonths = (value, months) => {
  const date = new Date(value)
  const day = date.getUTCDate()

  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + months)
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()

  date.setUTCDate(Math.min(day, lastDay))

  return date
}

export const calculateAmortizationSchedule = ({
  principal,
  annualInterestRate,
  tenureMonths,
  repaymentStartDate,
  issueDate
}) => {
  const amount = toMoneyDecimal(principal)
  const annualRate = toMoneyDecimal(annualInterestRate)
  const months = Math.max(0, Math.trunc(toMoneyDecimal(tenureMonths).toNumber()))
  const start = repaymentStartDate ? new Date(repaymentStartDate) : addUtcMonths(issueDate, 1)

  if (!amount.greaterThan(0) || months <= 0 || Number.isNaN(start.getTime())) return []

  const monthlyRate = annualRate.div(1200)

  const regularPayment =
    monthlyRate.greaterThan(0)
      ? amount.mul(monthlyRate).div(new Prisma.Decimal(1).minus(new Prisma.Decimal(1).plus(monthlyRate).pow(-months)))
      : amount.div(months)

  const roundedPayment = regularPayment.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
  let balance = amount.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)

  return Array.from({ length: months }, (_, index) => {
    const interest = monthlyRate.greaterThan(0)
      ? balance.mul(monthlyRate).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
      : new Prisma.Decimal(0)

    const principalPayment = index === months - 1
      ? balance
      : Prisma.Decimal.min(balance, Prisma.Decimal.max(new Prisma.Decimal(0), roundedPayment.minus(interest)))

    const payment = principalPayment.plus(interest)
    const opening = balance

    balance = index === months - 1
      ? new Prisma.Decimal(0)
      : Prisma.Decimal.max(new Prisma.Decimal(0), balance.minus(principalPayment))

    return {
      installment_number: index + 1,
      due_date: addUtcMonths(start, index),
      opening_principal: opening.toFixed(2),
      principal_amount: principalPayment.toFixed(2),
      interest_amount: interest.toFixed(2),
      payment_amount: payment.toFixed(2),
      remaining_principal: balance.toFixed(2)
    }
  })
}
