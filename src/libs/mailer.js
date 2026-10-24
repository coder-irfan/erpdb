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

export const sendPasswordResetEmail = async (toEmail, resetToken, requestedLocale) => {
  try {
    const locale = i18n.locales.includes(requestedLocale) ? requestedLocale : i18n.defaultLocale
    const dictionary = await getDictionary(locale)
    const translations = dictionary.auth.email
    const applicationUrl = getRequiredEnvironmentValue('NEXTAUTH_URL')
    const resetUrl = new URL(`/${locale}/reset-password`, applicationUrl)

    resetUrl.searchParams.set('token', resetToken)

    const branding = await getEmailBranding()

    const html = await renderBrandedEmail({
      branding,
      locale,
      preheader: translations.intro,
      eyebrow: 'Account security',
      title: translations.title,
      content: `
        <p style="margin:0;color:#334155;line-height:24px;">${escapeEmailHtml(translations.intro)}</p>
        ${getEmailButton({ href: resetUrl.toString(), label: translations.button, branding })}
        ${getEmailNotice({ title: 'Security notice', content: translations.expiry, branding, tone: 'warning' })}
      `
    })

    await dispatchMail({
      to: toEmail,
      subject: translations.subject,
      text: `${translations.intro}\n\n${translations.button}: ${resetUrl.toString()}\n\n${translations.expiry}`,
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
    const applicationUrl = getRequiredEnvironmentValue('NEXTAUTH_URL')
    const invitationUrl = new URL(`/${locale}/auth/accept-invite`, applicationUrl)
    const greeting = translations.greeting.replace('{name}', inviteeName || toEmail)

    invitationUrl.searchParams.set('token', invitationToken)

    const branding = await getEmailBranding()

    const html = await renderBrandedEmail({
      branding,
      locale,
      preheader: translations.intro,
      eyebrow: 'Secure invitation',
      title: translations.title,
      content: `
        <p style="margin:0 0 12px;color:#1E293B;line-height:24px;">${escapeEmailHtml(greeting)}</p>
        <p style="margin:0;color:#334155;line-height:24px;">${escapeEmailHtml(translations.intro)}</p>
        ${getEmailButton({ href: invitationUrl.toString(), label: translations.button, branding })}
        ${getEmailNotice({ title: 'Security notice', content: translations.expiry, branding, tone: 'warning' })}
      `
    })

    await dispatchMail({
      to: toEmail,
      subject: translations.subject,
      text: `${greeting}\n\n${translations.intro}\n\n${translations.button}: ${invitationUrl.toString()}\n\n${translations.expiry}`,
      html
    })
  } catch (error) {
    console.error('User invitation email delivery failed.', error)
    throw new Error('Unable to deliver the user invitation email.', { cause: error })
  }
}

export const sendContractExpirationEmail = async ({
  toEmail,
  clientName,
  contractNumber,
  contractTitle,
  endDate,
  remainingDays,
  companyName,
  locale = 'en',
  branding: brandingOverride
}) => {
  const fromName = companyName || 'ERP System'

  const formattedEndDate = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC'
  }).format(endDate)

  const subject = `${contractNumber} expires in ${remainingDays} days`
  const branding = await getEmailBranding(brandingOverride)

  const html = await renderBrandedEmail({
    branding,
    locale,
    preheader: subject,
    eyebrow: 'Contract expiration notice',
    reference: contractNumber,
    title: contractTitle,
    content: `
      <p style="margin:0 0 16px;line-height:24px;">Hello ${escapeEmailHtml(clientName || toEmail)},</p>
      <p style="margin:0 0 22px;color:#334155;line-height:24px;">Your contract will expire in <strong>${escapeEmailHtml(remainingDays)} days</strong>.</p>
      ${getEmailDetailTable({
        rows: [
          { label: 'Contract reference', value: contractNumber },
          { label: 'Expiration date', value: formattedEndDate }
        ],
        branding
      })}
      ${getEmailNotice({ title: 'Renewal assistance', content: `Please contact ${companyName || fromName} to discuss renewal or changes to your service.`, branding })}
    `
  })

  await dispatchMail(
    {
      to: toEmail,
      subject,
      text: `Hello ${clientName || ''},\n\nContract ${contractNumber} (${contractTitle}) expires on ${formattedEndDate}, in ${remainingDays} days. Please contact ${companyName || fromName} to discuss renewal.`,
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
  const formattedEndDate = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC'
  }).format(endDate)

  const roleMessage =
    recipientRole === 'ACCOUNT_MANAGER'
      ? 'Please review the agreement with the client and record the renewal decision.'
      : 'Your agreement is ready for renewal review. Your account manager will contact you about the next term.'

  const branding = await getEmailBranding(brandingOverride)
  const reviewTiming = remainingDays >= 0 ? `in ${remainingDays} days` : 'now'

  const html = await renderBrandedEmail({
    branding,
    locale,
    preheader: `Renewal review required for ${contractNumber}`,
    eyebrow: 'Renewal review',
    reference: contractNumber,
    title: contractTitle,
    content: `
      <p style="margin:0 0 16px;line-height:24px;">Hello ${escapeEmailHtml(recipientName || toEmail)},</p>
      <p style="margin:0 0 22px;color:#334155;line-height:24px;">This agreement is due for renewal review <strong>${escapeEmailHtml(reviewTiming)}</strong>.</p>
      ${getEmailDetailTable({
        rows: [
          { label: 'Contract reference', value: contractNumber },
          { label: 'Current end date', value: formattedEndDate },
          { label: 'Review status', value: 'Action required' }
        ],
        branding
      })}
      <div style="margin-top:18px;">${getEmailBadge({ label: 'Renewal review required', branding, tone: 'warning' })}</div>
      ${getEmailNotice({ title: 'Next step', content: roleMessage, branding })}
    `
  })

  await dispatchMail(
    {
      to: toEmail,
      subject: `Renewal review required: ${contractNumber}`,
      text: `Hello ${recipientName || ''},\n\nContract ${contractNumber} (${contractTitle}) reaches its end date on ${formattedEndDate}. ${roleMessage}`,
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

  return dispatchMail({ to: previousEmail, subject: translations.subject, text: `${greeting}\n\n${intro}\n\n${translations.notice}`, html })
}
