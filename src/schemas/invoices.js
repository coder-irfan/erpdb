import { array, literal, maxLength, minLength, nonEmpty, object, optional, pipe, regex, string, trim, variant } from 'valibot'

import { createClientSchema } from './crm/clients'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const POSITIVE_NUMBER_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d+)?$/
const ITEM_NUMBER_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/

const defaults = {
  required: 'This field is required.',
  amountInvalid: 'Enter a valid amount greater than zero.',
  dateInvalid: 'Enter a valid date.',
  notesTooLong: 'Payment details are too long.',
  itemsRequired: 'Add at least one invoice item.',
  descriptionTooLong: 'Item descriptions must not exceed 191 characters.'
}

const sharedInvoiceFields = messages => ({
  currency: pipe(string(messages.required), trim(), regex(/^(AFN|USD)$/, messages.required)),
  exchange_rate: pipe(string(messages.amountInvalid), trim(), regex(POSITIVE_NUMBER_PATTERN, messages.amountInvalid)),
  issued_date: pipe(string(messages.dateInvalid), trim(), regex(DATE_PATTERN, messages.dateInvalid)),
  due_date: pipe(string(messages.dateInvalid), trim(), regex(DATE_PATTERN, messages.dateInvalid)),
  status_id: pipe(string(messages.required), trim(), nonEmpty(messages.required))
})

export const createInvoiceSchema = customMessages => {
  const messages = { ...defaults, ...customMessages }

  return variant('invoice_type', [
    object({
      invoice_type: optional(literal('CONTRACT'), 'CONTRACT'),
      contract_id: pipe(string(messages.required), trim(), nonEmpty(messages.required)),
      client_id: pipe(string(messages.required), trim(), nonEmpty(messages.required)),
      amount: pipe(string(messages.amountInvalid), trim(), regex(POSITIVE_NUMBER_PATTERN, messages.amountInvalid)),
      ...sharedInvoiceFields(messages)
    }),
    object({
      invoice_type: literal('DIRECT'),
      contract_id: optional(pipe(string(), trim()), ''),
      client_id: optional(pipe(string(), trim()), ''),
      new_client: optional(createClientSchema()),
      items: pipe(
        array(
          object({
            description: pipe(
              string(messages.required),
              trim(),
              nonEmpty(messages.required),
              maxLength(191, messages.descriptionTooLong)
            ),
            quantity: pipe(string(messages.amountInvalid), trim(), regex(ITEM_NUMBER_PATTERN, messages.amountInvalid)),
            unit_price: pipe(string(messages.amountInvalid), trim(), regex(ITEM_NUMBER_PATTERN, messages.amountInvalid))
          })
        ),
        minLength(1, messages.itemsRequired)
      ),
      ...sharedInvoiceFields(messages)
    })
  ])
}

export const recordInvoicePaymentSchema = customMessages => {
  const messages = { ...defaults, ...customMessages }

  return object({
    payment_date: pipe(string(messages.dateInvalid), trim(), regex(DATE_PATTERN, messages.dateInvalid)),
    amount: pipe(string(messages.amountInvalid), trim(), regex(POSITIVE_NUMBER_PATTERN, messages.amountInvalid)),
    payment_method_id: optional(pipe(string(), trim()), ''),
    notes: pipe(string(), trim(), maxLength(1000, messages.notesTooLong))
  })
}
