import 'server-only'

import { i18n } from '@/configs/i18n'
import {
  escapeEmailHtml,
  getEmailBadge,
  getEmailButton,
  getEmailBranding,
  getEmailDetailTable,
  getEmailNotice,
  renderBrandedEmail
} from '@/libs/email/template'
import { formatFromAddress, getSmtpTransport } from '@/libs/smtpConfig'
import { getDictionary } from '@/utils/getDictionary'

const getRequiredEnvironmentValue = name => {
  const value = process.env[name]

  if (!value) {
    throw new Error(`Missing required email configuration: ${name}`)
  }

  return value
}

const dispatchMail = async (options, fallbackFromName) => {
  try {
    const { config, transporter } = await getSmtpTransport(fallbackFromName)

    return await transporter.sendMail({
      ...options,
      from: options.from || formatFromAddress(config)
    })
  } catch (error) {
    console.error('SMTP mail dispatch failed.', error)
    throw error
  }
}

const replaceEmailTokens = (copy, tokens) =>
  Object.entries(tokens).reduce(
    (message, [token, value]) => message.replaceAll(`{${token}}`, String(value ?? '')),
    copy
  )

const EMAIL_DATE_LOCALES = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

export const sendPasswordResetEmail = async (toEmail, resetToken, requestedLocale) => {
  try {
    const locale = i18n.locales.includes(requestedLocale) ? requestedLocale : i18n.defaultLocale
    const dictionary = await getDictionary(locale)
    const translations = dictionary.auth.email
    const emailCopy = dictionary.emailTemplates.passwordReset
    const applicationUrl = getRequiredEnvironmentValue('NEXTAUTH_URL')
    const resetUrl = new URL(`/${locale}/reset-password`, applicationUrl)

    resetUrl.searchParams.set('token', resetToken)

    const branding = await getEmailBranding()

    const html = await renderBrandedEmail({
      branding,
      locale,
      preheader: translations.intro,
      eyebrow: emailCopy.eyebrow,
      title: translations.title,
      content: `
        <p style="margin:0;color:#334155;line-height:24px;">${escapeEmailHtml(translations.intro)}</p>
        ${getEmailButton({ href: resetUrl.toString(), label: translations.button, branding })}
        <p style="margin:22px 0 0;color:#475569;font-size:14px;line-height:21px;">${escapeEmailHtml(emailCopy.details)}</p>
        ${getEmailNotice({ title: dictionary.profile.emailChangeEmail.noticeTitle, content: translations.expiry, branding, tone: 'warning' })}
      `
    })

    await dispatchMail({
      to: toEmail,
      subject: translations.subject,
      text: `${translations.intro}\n\n${translations.button}: ${resetUrl.toString()}\n\n${emailCopy.details}\n\n${translations.expiry}`,
      html
    })
  } catch (error) {
    console.error('Password reset email delivery failed.', error)
    throw new Error('Unable to deliver the password reset email.', { cause: error })
  }
}

export const sendUserInvitationEmail = async (toEmail, invitationToken, requestedLocale, inviteeName) => {
  try {
    const locale = i18n.locales.includes(requestedLocale) ? requestedLocale : i18n.defaultLocale
    const dictionary = await getDictionary(locale)
    const translations = dictionary.auth.invitationEmail
    const emailCopy = dictionary.emailTemplates.invitation
    const applicationUrl = getRequiredEnvironmentValue('NEXTAUTH_URL')
    const invitationUrl = new URL(`/${locale}/auth/accept-invite`, applicationUrl)
    const greeting = translations.greeting.replace('{name}', inviteeName || toEmail)

    invitationUrl.searchParams.set('token', invitationToken)

    const branding = await getEmailBranding()

    const html = await renderBrandedEmail({
      branding,
      locale,
      preheader: translations.intro,
      eyebrow: emailCopy.eyebrow,
      title: translations.title,
      content: `
        <p style="margin:0 0 12px;color:#1E293B;line-height:24px;">${escapeEmailHtml(greeting)}</p>
        <p style="margin:0;color:#334155;line-height:24px;">${escapeEmailHtml(translations.intro)}</p>
        ${getEmailButton({ href: invitationUrl.toString(), label: translations.button, branding })}
        <p style="margin:22px 0 0;color:#475569;font-size:14px;line-height:21px;">${escapeEmailHtml(emailCopy.details)}</p>
        ${getEmailNotice({ title: dictionary.profile.emailChangeEmail.noticeTitle, content: translations.expiry, branding, tone: 'warning' })}
      `
    })

    await dispatchMail({
      to: toEmail,
      subject: translations.subject,
      text: `${greeting}\n\n${translations.intro}\n\n${translations.button}: ${invitationUrl.toString()}\n\n${emailCopy.details}\n\n${translations.expiry}`,
      html
    })
  } catch (error) {
    console.error('User invitation email delivery failed.', error)
    throw new Error('Unable to deliver the user invitation email.', { cause: error })
  }
}

export const sendContractExpirationEmail = async ({
  toEmail,
  recipientName,
  contractNumber,
  contractTitle,
  endDate,
  remainingDays,
  companyName,
  locale = 'en',
  branding: brandingOverride
}) => {
  const fromName = companyName || 'ERP System'
  const normalizedLocale = i18n.locales.includes(locale) ? locale : i18n.defaultLocale
  const dictionary = await getDictionary(normalizedLocale)
  const copy = dictionary.emailTemplates.contractExpiration

  const formattedEndDate = new Intl.DateTimeFormat(EMAIL_DATE_LOCALES[normalizedLocale], {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC'
  }).format(endDate)

  const subject = replaceEmailTokens(copy.subject, { contractNumber, remainingDays })
  const branding = await getEmailBranding(brandingOverride)

  const html = await renderBrandedEmail({
    branding,
    locale,
    preheader: subject,
    eyebrow: copy.eyebrow,
    reference: contractNumber,
    title: contractTitle,
    content: `
      <p style="margin:0 0 16px;line-height:24px;">${escapeEmailHtml(replaceEmailTokens(copy.greeting, { name: recipientName || toEmail }))}</p>
      <p style="margin:0 0 12px;color:#334155;line-height:24px;">${escapeEmailHtml(copy.intro)}</p>
      <p style="margin:0 0 22px;color:#334155;line-height:24px;"><strong>${escapeEmailHtml(replaceEmailTokens(copy.remaining, { remainingDays }))}</strong></p>
      ${getEmailDetailTable({
        rows: [
          { label: copy.reference, value: contractNumber },
          { label: copy.expirationDate, value: formattedEndDate }
        ],
        branding
      })}
      ${getEmailNotice({ title: copy.noticeTitle, content: replaceEmailTokens(copy.notice, { companyName: companyName || fromName }), branding })}
    `
  })

  await dispatchMail(
    {
      to: toEmail,
      subject,
      text: `${replaceEmailTokens(copy.greeting, { name: recipientName || toEmail })}\n\n${copy.intro}\n\n${replaceEmailTokens(copy.remaining, { remainingDays })}\n${copy.reference}: ${contractNumber}\n${copy.expirationDate}: ${formattedEndDate}\n\n${copy.noticeTitle}: ${replaceEmailTokens(copy.notice, { companyName: companyName || fromName })}`,
      html
    },
    companyName
  )
}

export const sendContractRenewalReviewEmail = async ({
  toEmail,
  recipientName,
  recipientRole,
  contractNumber,
  contractTitle,
  endDate,
  remainingDays,
  companyName,
  locale = 'en',
  branding: brandingOverride
}) => {
  const normalizedLocale = i18n.locales.includes(locale) ? locale : i18n.defaultLocale
  const dictionary = await getDictionary(normalizedLocale)
  const copy = dictionary.emailTemplates.contractRenewal

  const formattedEndDate = new Intl.DateTimeFormat(EMAIL_DATE_LOCALES[normalizedLocale], {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC'
  }).format(endDate)

  const roleMessage = recipientRole === 'ACCOUNT_MANAGER' ? copy.managerNotice : copy.clientNotice

  const branding = await getEmailBranding(brandingOverride)
  const reviewTiming = remainingDays >= 0 ? replaceEmailTokens(copy.dueIn, { remainingDays }) : copy.dueNow

  const html = await renderBrandedEmail({
    branding,
    locale,
    preheader: replaceEmailTokens(copy.subject, { contractNumber }),
    eyebrow: copy.eyebrow,
    reference: contractNumber,
    title: contractTitle,
    content: `
      <p style="margin:0 0 16px;line-height:24px;">${escapeEmailHtml(replaceEmailTokens(copy.greeting, { name: recipientName || toEmail }))}</p>
      <p style="margin:0 0 12px;color:#334155;line-height:24px;">${escapeEmailHtml(copy.intro)}</p>
      <p style="margin:0 0 22px;color:#334155;line-height:24px;"><strong>${escapeEmailHtml(reviewTiming)}</strong></p>
      ${getEmailDetailTable({
        rows: [
          { label: copy.reference, value: contractNumber },
          { label: copy.endDate, value: formattedEndDate },
          { label: copy.status, value: copy.actionRequired }
        ],
        branding
      })}
      <div style="margin-top:18px;">${getEmailBadge({ label: copy.badge, branding, tone: 'warning' })}</div>
      ${getEmailNotice({ title: copy.noticeTitle, content: roleMessage, branding })}
    `
  })

  await dispatchMail(
    {
      to: toEmail,
      subject: replaceEmailTokens(copy.subject, { contractNumber }),
      text: `${replaceEmailTokens(copy.greeting, { name: recipientName || toEmail })}\n\n${copy.intro}\n\n${reviewTiming}\n${copy.reference}: ${contractNumber}\n${copy.endDate}: ${formattedEndDate}\n${copy.status}: ${copy.actionRequired}\n\n${copy.noticeTitle}: ${roleMessage}`,
      html
    },
    companyName
  )
}

export const sendEmailChangeVerificationEmail = async (toEmail, token, requestedLocale, recipientName) => {
  const locale = i18n.locales.includes(requestedLocale) ? requestedLocale : i18n.defaultLocale
  const dictionary = await getDictionary(locale)
  const translations = dictionary.profile.emailChangeEmail
  const applicationUrl = getRequiredEnvironmentValue('NEXTAUTH_URL')
  const verificationUrl = new URL(`/${locale}/auth/confirm-email-change`, applicationUrl)

  verificationUrl.searchParams.set('token', token)
  const branding = await getEmailBranding()
  const greeting = translations.greeting.replace('{name}', recipientName || toEmail)

  const html = await renderBrandedEmail({
    branding,
    locale,
    preheader: translations.intro,
    eyebrow: translations.eyebrow,
    title: translations.title,
    content: `
      <p style="margin:0 0 12px;color:#334155;line-height:24px;">${escapeEmailHtml(greeting)}</p>
      <p style="margin:0;color:#334155;line-height:24px;">${escapeEmailHtml(translations.intro)}</p>
      ${getEmailButton({ href: verificationUrl.toString(), label: translations.button, branding })}
      ${getEmailNotice({ title: translations.noticeTitle, content: translations.expiry, branding, tone: 'warning' })}
    `
  })

  return dispatchMail({
    to: toEmail,
    subject: translations.subject,
    text: `${greeting}\n\n${translations.intro}\n\n${translations.button}: ${verificationUrl}\n\n${translations.expiry}`,
    html
  })
}

export const sendEmailChangeNoticeEmail = async (previousEmail, nextEmail, requestedLocale, recipientName) => {
  if (!previousEmail) return

  const locale = i18n.locales.includes(requestedLocale) ? requestedLocale : i18n.defaultLocale
  const dictionary = await getDictionary(locale)
  const translations = dictionary.profile.emailChangeNotice
  const branding = await getEmailBranding()
  const greeting = translations.greeting.replace('{name}', recipientName || previousEmail)
  const intro = translations.intro.replace('{email}', nextEmail)

  const html = await renderBrandedEmail({
    branding,
    locale,
    preheader: translations.title,
    eyebrow: translations.eyebrow,
    title: translations.title,
    content: `
      <p style="margin:0 0 12px;color:#334155;line-height:24px;">${escapeEmailHtml(greeting)}</p>
      <p style="margin:0;color:#334155;line-height:24px;">${escapeEmailHtml(intro)}</p>
      ${getEmailNotice({ title: translations.noticeTitle, content: translations.notice, branding, tone: 'warning' })}
    `
  })

  return dispatchMail({
    to: previousEmail,
    subject: translations.subject,
    text: `${greeting}\n\n${intro}\n\n${translations.notice}`,
    html
  })
}
