import { boolean, maxLength, nonEmpty, object, optional, picklist, pipe, regex, string, trim } from 'valibot'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const defaults = {
  required: 'This field is required.',
  nameTooLong: 'The holiday name must not exceed 191 characters.',
  dateInvalid: 'Select a valid date.',
  typeInvalid: 'Select a valid closure type.',
  descriptionTooLong: 'The description is too long.'
}

export const createOffDaySchema = customMessages => {
  const messages = { ...defaults, ...customMessages }

  const name = pipe(
    string(messages.required),
    trim(),
    nonEmpty(messages.required),
    maxLength(191, messages.nameTooLong)
  )

  return object({
    name_en: name,
    name_fa: name,
    name_ps: name,
    start_date: pipe(string(messages.dateInvalid), trim(), regex(DATE_PATTERN, messages.dateInvalid)),
    end_date: pipe(string(messages.dateInvalid), trim(), regex(DATE_PATTERN, messages.dateInvalid)),
    type: picklist(['PAID', 'UNPAID'], messages.typeInvalid),
    description: optional(pipe(string(), trim(), maxLength(65000, messages.descriptionTooLong)), ''),
    is_active: optional(boolean(), true)
  })
}
