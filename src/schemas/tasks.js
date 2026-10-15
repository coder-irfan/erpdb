import { array, boolean, maxLength, nonEmpty, object, optional, picklist, pipe, regex, string, trim } from 'valibot'

const NUMBER_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d+)?$/
const OPTIONAL_DATE_PATTERN = /^(?:|\d{4}-\d{2}-\d{2})$/

export const createTaskSchema = customMessages => {
  const messages = {
    required: 'This field is required.',
    titleTooLong: 'Title must not exceed 191 characters.',
    numberInvalid: 'Enter a valid non-negative number.',
    dateInvalid: 'Enter a valid date.',
    ...customMessages
  }

  return object({
    title: pipe(string(messages.required), trim(), nonEmpty(messages.required), maxLength(191, messages.titleTooLong)),
    project_id: optional(pipe(string(), trim()), ''),
    description: optional(pipe(string(), trim()), ''),
    assignee_ids: optional(array(pipe(string(), trim(), nonEmpty(messages.required))), []),
    status_id: pipe(string(messages.required), trim(), nonEmpty(messages.required)),
    priority_id: pipe(string(messages.required), trim(), nonEmpty(messages.required)),
    migrate_time_records: optional(boolean(), false),
    estimated_hours: optional(
      pipe(string(messages.numberInvalid), trim(), regex(NUMBER_PATTERN, messages.numberInvalid)),
      '0'
    ),
    due_date: optional(
      pipe(string(messages.dateInvalid), trim(), regex(OPTIONAL_DATE_PATTERN, messages.dateInvalid)),
      ''
    )
  })
}

export const logTaskHoursSchema = customMessages => {
  const messages = {
    positiveInvalid: 'Enter a number greater than zero.',
    dateInvalid: 'Enter a valid date.',
    notesTooLong: 'Notes must not exceed 2,000 characters.',
    ...customMessages
  }

  return object({
    hours: pipe(
      string(messages.positiveInvalid),
      trim(),
      regex(/^(?:0*[1-9]\d*|0*\.\d*[1-9]\d*)$/, messages.positiveInvalid)
    ),
    work_date: pipe(string(messages.dateInvalid), trim(), regex(/^\d{4}-\d{2}-\d{2}$/, messages.dateInvalid)),
    notes: optional(pipe(string(), trim(), maxLength(2000, messages.notesTooLong)), '')
  })
}

export const correctTaskTimeLogSchema = customMessages => {
  const messages = {
    positiveInvalid: 'Enter a number greater than zero.',
    dateInvalid: 'Enter a valid date.',
    notesTooLong: 'Notes must not exceed 2,000 characters.',
    correctionReasonRequired: 'Give a reason for this correction.',
    ...customMessages
  }

  return object({
    action: picklist(['CORRECT', 'REVERSE']),
    hours: optional(pipe(string(), trim(), regex(/^(?:0*[1-9]\d*|0*\.\d*[1-9]\d*)$/, messages.positiveInvalid)), ''),
    work_date: optional(pipe(string(), trim(), regex(/^(?:|\d{4}-\d{2}-\d{2})$/, messages.dateInvalid)), ''),
    notes: optional(pipe(string(), trim(), maxLength(2000, messages.notesTooLong)), ''),
    reason: pipe(string(messages.correctionReasonRequired), trim(), nonEmpty(messages.correctionReasonRequired), maxLength(2000, messages.notesTooLong))
  })
}
