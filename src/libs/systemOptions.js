import 'server-only'

import { SYSTEM_CONTRACT_PAYMENT_INCOME_OPTION } from '@/data/systemOptions'

export const getSystemOption = async (client, category, value, { activeOnly = true } = {}) =>
  client.option.findFirst({
    where: { category, value, ...(activeOnly ? { is_active: true } : {}) },
    select: { id: true, label: true, value: true, is_default: true }
  })

export const resolveInvoicePaymentSystemOptions = async (client, paymentMethodId) => {
  const [paymentMethod, incomeType] = await Promise.all([
    client.option.findFirst({
      where: paymentMethodId
        ? { id: paymentMethodId, category: 'PAYMENT_METHOD', is_active: true }
        : { category: 'PAYMENT_METHOD', is_active: true },
      select: { id: true, label: true, value: true, is_default: true },
      orderBy: paymentMethodId ? undefined : [{ is_default: 'desc' }, { sort_order: 'asc' }]
    }),
    getSystemOption(client, 'INCOME_TYPE', SYSTEM_CONTRACT_PAYMENT_INCOME_OPTION.value)
  ])

  if (paymentMethodId && !paymentMethod) {
    throw new Error('PAYMENT_METHOD_NOT_CONFIGURED')
  }

  if (!paymentMethod || !incomeType) {
    throw new Error('INVOICE_PAYMENT_OPTIONS_NOT_CONFIGURED')
  }

  return { paymentMethod, incomeType }
}
