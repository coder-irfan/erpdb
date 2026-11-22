import {
  array,
  date,
  finite,
  integer,
  isoDate,
  literal,
  maxLength,
  minValue,
  nonEmpty,
  number,
  object,
  optional,
  picklist,
  pipe,
  string,
  transform,
  trim,
  union
} from 'valibot'

const defaultMessages = {
  required: 'This field is required.',
  valueTooLong: 'This value is too long.',
  wholeNumberInvalid: 'Enter a whole number of days.',
  dateInvalid: 'Enter a valid date.',
  amountInvalid: 'Enter a valid amount.',
  amountNegative: 'Amount cannot be negative.',
  exchangeRatePositive: 'Exchange rate must be greater than zero.'
}

export const COMPENSATION_TYPES = ['FIXED', 'PROJECT_ONLY', 'FIXED_PLUS_PROJECT']
export const PROJECT_PAY_TYPES = ['NONE', 'FIXED', 'PERCENTAGE']
export const PROJECT_PAY_TRIGGERS = ['PROJECT_APPROVED', 'PAYMENT_COLLECTED']

const requiredText = (messages, length = 191) =>
  pipe(string(messages.required), trim(), nonEmpty(messages.required), maxLength(length, messages.valueTooLong))

const optionalText = (messages, length = 2000) =>
  optional(pipe(string(), trim(), maxLength(length, messages.valueTooLong)), '')

const dateValue = messages =>
  union([
    pipe(string(messages.dateInvalid), trim(), nonEmpty(messages.dateInvalid), isoDate(messages.dateInvalid)),
    date(messages.dateInvalid)
  ])

const optionalDateValue = messages =>
  optional(
    union([
      literal(''),
      pipe(string(messages.dateInvalid), trim(), isoDate(messages.dateInvalid)),
      date(messages.dateInvalid)
    ]),
    ''
  )

const nonNegativeIntegerValue = messages =>
  pipe(
    union([
      pipe(number(messages.wholeNumberInvalid), finite(messages.wholeNumberInvalid)),
      pipe(
        string(messages.wholeNumberInvalid),
        trim(),
        nonEmpty(messages.wholeNumberInvalid),
        transform(value => Number(value)),
        number(messages.wholeNumberInvalid),
        finite(messages.wholeNumberInvalid)
      )
    ]),
    integer(messages.wholeNumberInvalid),
    minValue(0, messages.wholeNumberInvalid)
  )

const nonNegativeMoneyValue = messages =>
  pipe(
    union([
      pipe(number(messages.amountInvalid), finite(messages.amountInvalid)),
      pipe(
        string(messages.amountInvalid),
        trim(),
        nonEmpty(messages.amountInvalid),
        transform(value => Number(value)),
        number(messages.amountInvalid),
        finite(messages.amountInvalid)
      )
    ]),
    minValue(0, messages.amountNegative)
  )

const positiveRateValue = messages =>
  pipe(nonNegativeMoneyValue(messages), minValue(0.0001, messages.exchangeRatePositive))

export const createStaffContractSchema = customMessages => {
  const messages = { ...defaultMessages, ...customMessages }

  return object({
    target_category: optional(literal('HRM'), 'HRM'),
    previous_contract_id: optional(pipe(string(), trim()), ''),
    staff_id: requiredText(messages),
    contract_type_id: requiredText(messages),
    template_id: requiredText(messages),
    contract_duration: optional(pipe(string(), trim()), ''),
    legal_clause_ids: optional(array(requiredText(messages)), []),
    start_date: dateValue(messages),
    end_date: dateValue(messages),
    document_url: optionalText(messages),
    status_id: requiredText(messages),
    probation_days: optional(nonNegativeIntegerValue(messages), 90),
    notice_period_days: optional(nonNegativeIntegerValue(messages), 30),
    annual_leave_days: optional(nonNegativeIntegerValue(messages), 25),
    compensation_type: optional(picklist(COMPENSATION_TYPES, messages.required), 'FIXED'),
    base_salary: nonNegativeMoneyValue(messages),
    salary_currency: picklist(['AFN', 'USD'], messages.required),
    salary_exchange_rate: positiveRateValue(messages),
    project_pay_type: optional(picklist(PROJECT_PAY_TYPES, messages.required), 'NONE'),
    project_pay_value: optional(nonNegativeMoneyValue(messages), 0),
    project_pay_trigger: optional(picklist(PROJECT_PAY_TRIGGERS, messages.required), 'PROJECT_APPROVED'),
    termination_date: optionalDateValue(messages),
    termination_reason: optionalText(messages)
  })
}

export const staffContractSchema = createStaffContractSchema(defaultMessages)
