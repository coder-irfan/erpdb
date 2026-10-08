'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import MenuItem from '@mui/material/MenuItem'
import { useColorScheme } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import FileUpload from '@/components/common/FileUpload'
import RichTextEditor from '@/components/forms/RichTextEditor'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import { ROUTE_HISTORY_STORAGE_KEY } from '@/components/system/RouteTelemetry'

import SupportPageSkeleton from './SupportPageSkeleton'

const EMPTY_FORM = {
  category: 'BUG_REPORT',
  otherCategory: '',
  subject: '',
  module: 'GENERAL',
  urgency: 'MEDIUM',
  description: ''
}

const SUPPORT_ACCEPT = {
  'image/avif': ['.avif'],
  'image/bmp': ['.bmp'],
  'image/gif': ['.gif'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'text/plain': ['.txt']
}

const getSafeReferrerPath = () => {
  if (!document.referrer) return null

  try {
    const referrer = new URL(document.referrer)

    return referrer.origin === window.location.origin ? referrer.pathname : null
  } catch {
    return null
  }
}

const collectDiagnostics = (locale, direction) => {
  const now = new Date()
  let routeHistory = []

  try {
    const stored = JSON.parse(window.sessionStorage.getItem(ROUTE_HISTORY_STORAGE_KEY) || '[]')

    if (Array.isArray(stored)) routeHistory = stored.filter(value => typeof value === 'string')
  } catch {
    routeHistory = []
  }

  const referrerPath = getSafeReferrerPath()

  if (referrerPath && routeHistory.at(-1) !== referrerPath) routeHistory.push(referrerPath)
  if (routeHistory.at(-1) !== window.location.pathname) routeHistory.push(window.location.pathname)

  return {
    activeUrl: `${window.location.origin}${window.location.pathname}`,
    direction,
    language: locale,
    localTimestamp: now.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' }),
    os: navigator.userAgentData?.platform || navigator.platform || 'Not available',
    routeHistory: routeHistory.slice(-12),
    screenResolution: `${window.screen.width} × ${window.screen.height}`,
    userAgent: navigator.userAgent,
    utcTimestamp: now.toISOString(),
    viewport: `${window.innerWidth} × ${window.innerHeight} @ ${window.devicePixelRatio || 1}x`
  }
}

const stripHtml = html =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim()

const QuickContactCard = ({ dictionary }) => {
  const { mode } = useColorScheme()

  const contactItems = [
    { icon: 'tabler-phone', label: dictionary.phone, value: '+93 745 62 5625', href: 'tel:+93745625625' },
    {
      icon: 'tabler-brand-whatsapp',
      label: dictionary.whatsApp,
      value: '+93 745 62 5625',
      href: 'https://wa.me/93745625625',
      external: true
    },
    {
      icon: 'tabler-map-pin',
      label: dictionary.address,
      value: 'Kabul, Shar-e-Naw, Faryab Market',
      href: 'https://www.google.com/maps/search/?api=1&query=Kabul%2C%20Shar-e-Naw%2C%20Faryab%20Market',
      external: true
    }
  ]

  return (
    <Card className='overflow-hidden border border-divider bg-paper shadow-none'>
      <CardContent className='relative overflow-hidden p-5 sm:p-6'>
        <div className='pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/15 via-transparent to-primary/5' />
        <div className='relative flex flex-col gap-5'>
          <div className='flex items-start justify-between gap-4'>
            <div>
              <Typography variant='h6'>{dictionary.title}</Typography>
              <Typography variant='body2' color='text.secondary' className='mt-1'>
                {dictionary.directSupport}
              </Typography>
            </div>
            <span className='flex size-11 shrink-0 items-center justify-center rounded-lg border border-divider bg-paper p-2'>
              <img
                src={mode === 'dark' ? '/images/asantech-logo.svg' : '/images/asantech-logo-white.svg'}
                alt='Asantech'
                className='max-bs-full max-is-full object-contain'
              />
            </span>
          </div>

          <div className='flex flex-col gap-3'>
            {contactItems.map(item => (
              <a
                key={item.label}
                href={item.href}
                target={item.external ? '_blank' : undefined}
                rel={item.external ? 'noreferrer' : undefined}
                className='group flex items-center gap-3 rounded-lg border border-divider bg-actionHover p-3 transition-colors hover:border-primary hover:bg-primaryLighter'
              >
                <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary group-hover:bg-primary group-hover:text-primaryContrast'>
                  <i className={`${item.icon} text-xl`} />
                </span>
                <span className='min-is-0 flex-1'>
                  <Typography variant='caption' color='text.secondary' className='block'>
                    {item.label}
                  </Typography>
                  <Typography variant='body2' className='break-words font-medium'>
                    {item.value}
                  </Typography>
                </span>
                <i
                  className={
                    item.external
                      ? 'tabler-external-link text-textSecondary'
                      : 'tabler-chevron-right text-textSecondary'
                  }
                />
              </a>
            ))}
          </div>

          <div className='flex items-center gap-2 text-textSecondary'>
            <i className='tabler-map-2 text-lg text-primary' />
            <Typography variant='caption'>{dictionary.location}</Typography>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

const SupportFeedbackView = ({ dictionary, locale, direction, canCreate }) => {
  const [form, setForm] = useState(EMPTY_FORM)
  const [attachment, setAttachment] = useState(null)
  const [isInitializing, setIsInitializing] = useState(true)
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    setIsInitializing(false)
  }, [])

  const updateField = event => {
    const { name, value } = event.target

    setForm(current => ({ ...current, [name]: value }))
    setErrors(current => ({ ...current, [name]: false }))
  }

  const validate = () => {
    const nextErrors = {
      category: !form.category || (form.category === 'OTHER' && form.otherCategory.trim().length < 3),
      subject: form.subject.trim().length < 3,
      module: !form.module,
      urgency: !form.urgency,
      description: stripHtml(form.description).length < 5
    }

    setErrors(nextErrors)

    return !Object.values(nextErrors).some(Boolean)
  }

  const handleSubmit = async event => {
    event.preventDefault()

    if (!canCreate) {
      toast.error(dictionary.messages.forbidden)

      return
    }

    if (!validate()) {
      toast.error(dictionary.messages.invalidForm)

      return
    }

    setIsSubmitting(true)

    try {
      const response = await fetch('/api/support/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          attachment,
          diagnostics: collectDiagnostics(locale, direction),
          locale
        })
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        throw new Error(result.code === 'EMAIL_DELIVERY_FAILED' ? dictionary.messages.emailFailed : result.error)
      }

      toast.success(`${dictionary.messages.success} #${result.referenceId}`)
      setForm(EMPTY_FORM)
      setAttachment(null)
      setErrors({})
    } catch (error) {
      toast.error(error.message || dictionary.messages.submitFailed)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isInitializing) return <SupportPageSkeleton label={dictionary.loading} />

  const disabled = !canCreate || isSubmitting

  return (
    <div className='grid grid-cols-1 gap-6 xl:grid-cols-12'>
      <div className='xl:col-span-8'>
        <Card>
          <CardContent className='flex flex-col gap-5'>
            <header data-tour='support-header' className='flex items-start gap-3'>
              <span className='flex size-11 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
                <i className='tabler-lifebuoy text-2xl' />
              </span>
              <div className='min-w-0 flex-1'>
                <Typography variant='h6'>{dictionary.title}</Typography>
                <Typography variant='body2' color='text.secondary'>
                  {dictionary.description}
                </Typography>
              </div>
            </header>

            {!canCreate && <Alert severity='warning'>{dictionary.messages.forbidden}</Alert>}

            <form className='flex flex-col gap-5' onSubmit={handleSubmit} noValidate>
              <section data-tour='support-request' className='rounded-lg bg-actionHover p-4 sm:p-5'>
                <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
                  <CustomTextField
                    select
                    fullWidth
                    required
                    disabled={disabled}
                    name='category'
                    label={dictionary.fields.category}
                    value={form.category}
                    error={errors.category}
                    helperText={errors.category ? dictionary.validation.category : undefined}
                    onChange={updateField}
                  >
                    {Object.entries(dictionary.categories).map(([value, label]) => (
                      <MenuItem key={value} value={value}>
                        {label}
                      </MenuItem>
                    ))}
                  </CustomTextField>

                  {form.category === 'OTHER' ? (
                    <CustomTextField
                      fullWidth
                      required
                      disabled={disabled}
                      name='otherCategory'
                      label={dictionary.fields.otherCategory}
                      placeholder={dictionary.placeholders.otherCategory}
                      value={form.otherCategory}
                      error={errors.category}
                      helperText={errors.category ? dictionary.validation.category : undefined}
                      onChange={updateField}
                      slotProps={{ htmlInput: { maxLength: 100 } }}
                    />
                  ) : (
                    <CustomTextField
                      select
                      fullWidth
                      required
                      disabled={disabled}
                      name='module'
                      label={dictionary.fields.module}
                      value={form.module}
                      error={errors.module}
                      onChange={updateField}
                    >
                      {Object.entries(dictionary.modules).map(([value, label]) => (
                        <MenuItem key={value} value={value}>
                          {label}
                        </MenuItem>
                      ))}
                    </CustomTextField>
                  )}

                  <CustomTextField
                    fullWidth
                    required
                    disabled={disabled}
                    name='subject'
                    label={dictionary.fields.subject}
                    placeholder={dictionary.placeholders.subject}
                    value={form.subject}
                    error={errors.subject}
                    helperText={errors.subject ? dictionary.validation.subject : undefined}
                    onChange={updateField}
                    slotProps={{ htmlInput: { maxLength: 180 } }}
                  />

                  <CustomTextField
                    select
                    fullWidth
                    required
                    disabled={disabled}
                    name='urgency'
                    label={dictionary.fields.urgency}
                    value={form.urgency}
                    error={errors.urgency}
                    onChange={updateField}
                  >
                    {Object.entries(dictionary.urgencies).map(([value, label]) => (
                      <MenuItem key={value} value={value}>
                        {label}
                      </MenuItem>
                    ))}
                  </CustomTextField>

                  {form.category === 'OTHER' && (
                    <CustomTextField
                      select
                      fullWidth
                      required
                      disabled={disabled}
                      name='module'
                      label={dictionary.fields.module}
                      value={form.module}
                      error={errors.module}
                      onChange={updateField}
                    >
                      {Object.entries(dictionary.modules).map(([value, label]) => (
                        <MenuItem key={value} value={value}>
                          {label}
                        </MenuItem>
                      ))}
                    </CustomTextField>
                  )}
                </div>
              </section>

              <section data-tour='support-description' className='rounded-lg bg-actionHover p-4 sm:p-5'>
                <RichTextEditor
                  value={form.description}
                  onChange={value => {
                    setForm(current => ({ ...current, description: value }))
                    setErrors(current => ({ ...current, description: false }))
                  }}
                  label={dictionary.fields.description}
                  helperText={errors.description ? dictionary.validation.description : undefined}
                  error={errors.description}
                  disabled={disabled}
                  toolbarLabels={dictionary.editor}
                />
              </section>

              <section
                data-tour='support-attachment'
                className='rounded-lg border border-divider bg-actionHover p-4 sm:p-5'
              >
                <FileUpload
                  compact
                  value={attachment?.url || null}
                  onChange={(url, metadata) =>
                    setAttachment(url ? { url, originalName: metadata?.originalName || '' } : null)
                  }
                  label={dictionary.fields.attachment}
                  accept={SUPPORT_ACCEPT}
                  maxSizeMB={4}
                  uploadType='supportAttachment'
                  translations={dictionary.upload}
                  disabled={disabled}
                />
              </section>

              <div className='flex justify-end'>
                <Button
                  data-tour='support-submit'
                  type='submit'
                  variant='contained'
                  disabled={disabled}
                  startIcon={!isSubmitting ? <i className='tabler-send' /> : undefined}
                >
                  <LoadingButtonContent loading={isSubmitting} loadingText={dictionary.actions.submitting}>
                    {dictionary.actions.submit}
                  </LoadingButtonContent>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
      <aside className='xl:col-span-4'>
        <div className='sticky top-6'>
          <QuickContactCard dictionary={dictionary.quickContact} />
        </div>
      </aside>
    </div>
  )
}

export default SupportFeedbackView
