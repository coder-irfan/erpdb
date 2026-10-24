import {
  boolean,
  check,
  email,
  forward,
  maxLength,
  minLength,
  nonEmpty,
  nullable,
  object,
  optional,
  picklist,
  pipe,
  regex,
  string,
  toLowerCase,
  trim
} from 'valibot'

const passwordField = (message, minLengthMessage) =>
  pipe(string(message), nonEmpty(message), minLength(12, minLengthMessage))

export const createProfileAccountSchema = messages =>
  object({
    name: pipe(
      string(messages.nameRequired),
      trim(),
      nonEmpty(messages.nameRequired),
      minLength(2, messages.nameTooShort),
      maxLength(100, messages.nameTooLong)
    ),
    locale: picklist(['en', 'fa', 'ps'], messages.localeInvalid),
    image: optional(nullable(pipe(string(), trim(), maxLength(500, messages.imageInvalid))), null)
  })

export const createEmailChangeSchema = messages =>
  object({
    email: pipe(
      string(messages.emailRequired),
      trim(),
      nonEmpty(messages.emailRequired),
      email(messages.emailInvalid),
      maxLength(191, messages.emailTooLong),
      toLowerCase()
    ),
    currentPassword: pipe(string(messages.currentPasswordRequired), nonEmpty(messages.currentPasswordRequired))
  })

export const createChangePasswordSchema = messages =>
  pipe(
    object({
      currentPassword: pipe(string(messages.currentPasswordRequired), nonEmpty(messages.currentPasswordRequired)),
      newPassword: passwordField(messages.newPasswordRequired, messages.passwordMinLength),
      confirmPassword: pipe(string(messages.confirmPasswordRequired), nonEmpty(messages.confirmPasswordRequired))
    }),
    forward(check(input => input.newPassword === input.confirmPassword, messages.passwordsDoNotMatch), ['confirmPassword']),
    forward(check(input => input.newPassword !== input.currentPassword, messages.passwordUnchanged), ['newPassword'])
  )

export const createMfaCodeSchema = messages =>
  object({ code: pipe(string(messages.mfaCodeRequired), trim(), regex(/^\d{6}$/, messages.mfaCodeInvalid)) })

export const createProfilePreferencesSchema = () =>
  object({
    emailNotifications: boolean(),
    inAppNotifications: boolean(),
    approvalNotifications: boolean(),
    supportNotifications: boolean()
  })
