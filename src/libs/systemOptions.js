import 'server-only'

import {
  SYSTEM_CONTRACT_PAYMENT_INCOME_OPTION,
  SYSTEM_INVOICE_STATUS_OPTIONS,
  SYSTEM_PAYMENT_METHOD_OPTIONS
} from '@/data/systemOptions'

const optionSelect = { id: true, label: true, value: true, is_default: true }

export const getSystemOption = async (client, category, value, { activeOnly = true } = {}) =>
  client.option.findFirst({
    where: { category, value, ...(activeOnly ? { is_active: true } : {}) },
    select: { id: true, label: true, value: true, is_default: true }
  })

export const getInvoicePaymentSystemOptions = async client => {
  const [statuses, paymentMethods, incomeType] = await Promise.all([
    client.option.findMany({
      where: {
        category: 'INVOICE_STATUS',
        value: { in: SYSTEM_INVOICE_STATUS_OPTIONS.map(option => option.value) },
        is_active: true
      },
      select: optionSelect,
      orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
    }),
    client.option.findMany({
      where: {
        category: 'PAYMENT_METHOD',
        value: { in: SYSTEM_PAYMENT_METHOD_OPTIONS.map(option => option.value) },
        is_active: true
      },
      select: optionSelect,
      orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
    }),
    getSystemOption(client, 'INCOME_TYPE', SYSTEM_CONTRACT_PAYMENT_INCOME_OPTION.value)
  ])

  return {
    statuses,
    paymentMethods,
    defaultPaymentMethod: paymentMethods.find(method => method.is_default) || paymentMethods[0],
    incomeType
  }
}

export const resolveInvoicePaymentSystemOptions = async (client, paymentMethodId) => {
  const systemOptions = await getInvoicePaymentSystemOptions(client)
  const requestedPaymentMethod = paymentMethodId
    ? await client.option.findFirst({
        where: { id: paymentMethodId, category: 'PAYMENT_METHOD', is_active: true },
        select: { id: true, label: true, value: true, is_default: true }
      })
    : null

  if (paymentMethodId && !requestedPaymentMethod) {
    throw new Error('PAYMENT_METHOD_NOT_CONFIGURED')
  }

  if (!systemOptions.defaultPaymentMethod || !systemOptions.incomeType) {
    throw new Error('INVOICE_PAYMENT_OPTIONS_NOT_CONFIGURED')
  }

  return {
    paymentMethod: requestedPaymentMethod || systemOptions.defaultPaymentMethod,
    incomeType: systemOptions.incomeType
  }
}
