import {
  array,
  check,
  email,
  forward,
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
  union,
  unknown
} from 'valibot'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const POSITIVE_NUMBER_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d+)?$/

const defaults = {
  required: 'This field is required.',
  amountInvalid: 'Enter a valid amount greater than zero.',
  exchangeRateInvalid: 'Enter a valid exchange rate greater than zero.',
  dateInvalid: 'Enter a valid start date.',
  titleTooLong: 'The contract title must not exceed 191 characters.',
  emailInvalid: 'Enter a valid email address.'
}

export const createContractSchema = customMessages => {
  const messages = { ...defaults, ...customMessages }

  return pipe(
    object({
      target_category: optional(picklist(['HRM', 'CUSTOMER', 'OTHERS'], messages.required), 'CUSTOMER'),
      client_id: optional(pipe(string(), trim()), ''),
      vendor_id: optional(pipe(string(), trim()), ''),
      vendor_name: optional(pipe(string(), trim(), maxLength(191, messages.titleTooLong)), ''),
      vendor_contact_name: optional(pipe(string(), trim(), maxLength(191, messages.titleTooLong)), ''),
      vendor_contact_email: optional(union([literal(''), pipe(string(), trim(), email(messages.emailInvalid))]), ''),
      vendor_phone: optional(pipe(string(), trim(), maxLength(191, messages.titleTooLong)), ''),
      vendor_address: optional(pipe(string(), trim(), maxLength(1000)), ''),
      previous_contract_id: optional(pipe(string(), trim()), ''),
      lead_id: optional(pipe(string(), trim()), ''),
      title: pipe(string(messages.required), trim(), nonEmpty(messages.required), maxLength(191, messages.titleTooLong)),
      contract_type_id: pipe(string(messages.required), trim(), nonEmpty(messages.required)),
      service_type_id: optional(pipe(string(), trim()), ''),
      service_metadata: optional(unknown()),
      template_id: pipe(string(messages.required), trim(), nonEmpty(messages.required)),
      contract_duration: optional(pipe(string(), trim()), ''),
      legal_clause_ids: optional(array(pipe(string(), trim(), nonEmpty(messages.required))), []),

      // Service contracts with itemized pricing calculate this server-side.
      // Other contract forms still receive the same amount validation in their
      // preparation step before they can be saved.
      total_amount: optional(
        union([literal(''), pipe(string(messages.amountInvalid), trim(), regex(POSITIVE_NUMBER_PATTERN, messages.amountInvalid))]),
        ''
      ),
      currency: picklist(['AFN', 'USD'], messages.required),
      exchange_rate: pipe(
        string(messages.exchangeRateInvalid),
        trim(),
        regex(POSITIVE_NUMBER_PATTERN, messages.exchangeRateInvalid)
      ),
      start_date: pipe(string(messages.dateInvalid), trim(), regex(DATE_PATTERN, messages.dateInvalid)),
      end_date: pipe(string(messages.dateInvalid), trim(), regex(DATE_PATTERN, messages.dateInvalid)),
      status_id: pipe(string(messages.required), trim(), nonEmpty(messages.required)),
      country_id: optional(pipe(string(), trim()), ''),
      level_id: optional(pipe(string(), trim()), ''),
      account_manager_id: optional(pipe(string(), trim()), ''),
      termination_reason: optional(pipe(string(), trim(), maxLength(1000)), '')
    }),
    forward(
      check(values => values.target_category !== 'OTHERS' || Boolean(values.vendor_name), messages.required),
      ['vendor_name']
    ),
    forward(
      check(values => values.target_category !== 'OTHERS' || Boolean(values.vendor_contact_name), messages.required),
      ['vendor_contact_name']
    ),
    forward(
      check(values => values.target_category !== 'OTHERS' || Boolean(values.vendor_contact_email), messages.required),
      ['vendor_contact_email']
    ),
    forward(
      check(values => values.target_category !== 'OTHERS' || Boolean(values.country_id), messages.required),
      ['country_id']
    ),
    forward(
      check(values => values.target_category !== 'OTHERS' || Boolean(values.account_manager_id), messages.required),
      ['account_manager_id']
    )
  )
}
