import { array, maxLength, nonEmpty, object, optional, pipe, string, trim } from 'valibot'

export const teamSchema = customMessages => {
  const messages = { required: 'This field is required.', nameTooLong: 'Team name must not exceed 191 characters.', ...customMessages }

  return object({
    name: pipe(string(messages.required), trim(), nonEmpty(messages.required), maxLength(191, messages.nameTooLong)),
    leader_staff_id: pipe(string(messages.leadRequired || messages.required), trim(), nonEmpty(messages.leadRequired || messages.required)),
    member_ids: optional(array(pipe(string(messages.required), trim(), nonEmpty(messages.required))), []),
    description: optional(pipe(string(), trim(), maxLength(5000)), '')
  })
}
