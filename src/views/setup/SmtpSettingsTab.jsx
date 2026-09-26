'use client'

import { useEffect, useMemo, useState } from 'react'

import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import Skeleton from '@mui/material/Skeleton'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import FormModal from '@/components/dialogs/FormModal'
import LoadingButtonContent from '@/components/LoadingButtonContent'

const SMTP_PASSWORD_MASK = '••••••••••••'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const DEFAULT_FORM = {
  smtpHost: '',
  smtpPort: 465,
  smtpSecure: true,
  smtpUser: '',
  smtpPass: '',
  emailFromName: '',
  emailFromAddress: '',
  isSmtpActive: true
}

const localizedError = message => Object.assign(new Error(message), { localized: true })

const getCredentialSignature = values =>
  JSON.stringify({
    smtpHost: values.smtpHost.trim(),
    smtpPort: Number(values.smtpPort),
    smtpUser: values.smtpUser.trim(),
    smtpPass: values.smtpPass
  })

const getLocalizedError = (dictionary, result, fallbackKey) => {
  const keyByCode = {
    SMTP_AUTH_FAILED: 'authenticationFailed',
    SMTP_CONNECTION_FAILED: 'connectionFailed',
    SMTP_ADDRESS_REJECTED: 'addressRejected',
    SMTP_DECRYPTION_FAILED: 'decryptionError',
    SMTP_INACTIVE: 'inactive',
    SMTP_NOT_CONFIGURED: 'notConfigured',
    SMTP_ENCRYPTION_NOT_CONFIGURED: 'encryptionNotConfigured',
    SMTP_PASSWORD_REQUIRED: 'passwordRequired'
  }

  const messageKey = keyByCode[result?.code] || fallbackKey

  return dictionary.messages[messageKey]
}

const SmtpSettingsTab = ({ dictionary, locale, canUpdate, canTest }) => {
  const [form, setForm] = useState(DEFAULT_FORM)
  const [savedForm, setSavedForm] = useState(DEFAULT_FORM)
  const [recipientEmail, setRecipientEmail] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [activeAction, setActiveAction] = useState(null)
  const [testError, setTestError] = useState(null)
  const [validatedCredentialSignature, setValidatedCredentialSignature] = useState(null)
  const [confirmationOpen, setConfirmationOpen] = useState(false)
  const [hasSavedConfig, setHasSavedConfig] = useState(false)

  const isDirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(savedForm), [form, savedForm])
  const credentialSignature = useMemo(() => getCredentialSignature(form), [form])
  const savedCredentialSignature = useMemo(() => getCredentialSignature(savedForm), [savedForm])
  const credentialsModified = credentialSignature !== savedCredentialSignature

  const credentialsNeedTest = canTest && credentialsModified && credentialSignature !== validatedCredentialSignature

  useEffect(() => {
    let active = true

    const loadSettings = async () => {
      try {
        const response = await fetch(`/api/setup/email-settings?locale=${locale}`, { cache: 'no-store' })
        const result = await response.json()

        if (!response.ok || !result.success) throw localizedError(dictionary.messages.loadFailed)
        if (!active) return

        const nextForm = { ...DEFAULT_FORM, ...result.data }

        setHasSavedConfig(Boolean(nextForm.updatedAt))
        delete nextForm.updatedAt
        setForm(nextForm)
        setSavedForm(nextForm)
        setValidatedCredentialSignature(null)
        setRecipientEmail(result.data.emailFromAddress || '')
      } catch {
        if (active) toast.error(dictionary.messages.loadFailed)
      } finally {
        if (active) setIsLoading(false)
      }
    }

    loadSettings()

    return () => {
      active = false
    }
  }, [dictionary.messages.loadFailed, locale])

  const updateTextField = event => {
    const { name, value } = event.target

    setForm(current => ({ ...current, [name]: value }))
  }

  const updateSwitch = event => {
    const { name, checked } = event.target

    setForm(current => ({ ...current, [name]: checked }))
  }

  const validate = () => {
    const port = Number(form.smtpPort)

    return Boolean(
      form.smtpHost.trim() &&
        Number.isInteger(port) &&
        port >= 1 &&
        port <= 65535 &&
        form.smtpUser.trim() &&
        (form.smtpPass === SMTP_PASSWORD_MASK || form.smtpPass.length > 0) &&
        form.emailFromName.trim() &&
        EMAIL_PATTERN.test(form.emailFromAddress.trim())
    )
  }

  const persistConfig = async showSuccess => {
    if (!validate()) {
      toast.error(dictionary.messages.invalidForm)

      return null
    }

    const response = await fetch('/api/setup/email-settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, smtpPort: Number(form.smtpPort), locale })
    })

    const result = await response.json()

    if (!response.ok || !result.success) {
      throw localizedError(getLocalizedError(dictionary, result, 'saveFailed'))
    }

    const nextForm = { ...DEFAULT_FORM, ...result.data }

    setHasSavedConfig(Boolean(nextForm.updatedAt))
    delete nextForm.updatedAt
    setForm(nextForm)
    setSavedForm(nextForm)

    if (showSuccess) toast.success(dictionary.messages.saved)

    return nextForm
  }

  const handleSave = () => {
    if (credentialsNeedTest) {
      toast.error(dictionary.messages.testRequired)

      return
    }

    setConfirmationOpen(true)
  }

  const handleConfirmSave = async () => {
    setActiveAction('save')

    try {
      const saved = await persistConfig(true)

      if (saved) {
        setConfirmationOpen(false)
        setValidatedCredentialSignature(null)
      }
    } catch (error) {
      toast.error(error.localized ? error.message : dictionary.messages.networkError)
    } finally {
      setActiveAction(null)
    }
  }

  const handleTest = async () => {
    const recipient = recipientEmail.trim().toLowerCase()

    if (!EMAIL_PATTERN.test(recipient)) {
      toast.error(dictionary.messages.invalidRecipient)

      return
    }

    if (!validate()) {
      toast.error(dictionary.messages.invalidForm)

      return
    }

    setActiveAction('test')
    setTestError(null)

    try {
      const response = await fetch('/api/setup/email-settings/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientEmail: recipient,
          locale,
          config: { ...form, smtpPort: Number(form.smtpPort) }
        })
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        setTestError({
          message: getLocalizedError(dictionary, result, 'testFailed'),
          details: result.details
        })

        return
      }

      setValidatedCredentialSignature(credentialSignature)
      toast.success(dictionary.messages.testSuccess.replace('{email}', recipient))
    } catch (error) {
      setTestError({ message: error.localized ? error.message : dictionary.messages.networkError })
    } finally {
      setActiveAction(null)
    }
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className='flex flex-col gap-5' aria-label={dictionary.loading}>
          <div className='flex items-start gap-3'>
            <Skeleton variant='rounded' width={44} height={44} animation='wave' className='shrink-0' />
            <div className='min-w-0 flex-1'>
              <div className='flex flex-wrap items-center gap-2'>
                <Skeleton width={230} height={28} animation='wave' />
                <Skeleton variant='rounded' width={92} height={24} animation='wave' />
              </div>
              <Skeleton width='min(100%, 520px)' height={20} animation='wave' />
            </div>
          </div>
          {Array.from({ length: 3 }, (_, sectionIndex) => (
            <div key={sectionIndex} className='rounded-lg bg-actionHover p-4 sm:p-5'>
              <Skeleton width={150} height={24} animation='wave' className='mb-4' />
              <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
                {Array.from({ length: sectionIndex === 0 ? 4 : 2 }, (_, index) => (
                  <Skeleton key={index} variant='rounded' width='100%' height={56} animation='wave' />
                ))}
              </div>
            </div>
          ))}
          <div className='rounded-lg border border-divider p-4 sm:p-5'>
            <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
              <Skeleton variant='rounded' width='100%' height={56} animation='wave' />
              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                <Skeleton variant='rounded' width='100%' height={38} animation='wave' />
                <Skeleton variant='rounded' width='100%' height={38} animation='wave' />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  const isDatabaseSmtpActive = hasSavedConfig && savedForm.isSmtpActive

  return (
    <>
      <Card>
        <CardContent className='flex flex-col gap-5'>
          <header className='flex items-start gap-3'>
            <span className='flex size-11 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
              <i className='tabler-mail-cog text-2xl' />
            </span>
            <div className='min-w-0 flex-1'>
              <div className='flex flex-wrap items-center gap-2'>
                <Typography variant='h6'>{dictionary.title}</Typography>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    isDatabaseSmtpActive ? 'bg-successLighter text-success' : 'bg-actionHover text-textSecondary'
                  }`}
                >
                  <span
                    aria-hidden='true'
                    className={`size-1.5 rounded-full ${isDatabaseSmtpActive ? 'bg-success' : 'bg-textDisabled'}`}
                  />
                  {isDatabaseSmtpActive ? dictionary.status.activeLabel : dictionary.status.inactiveLabel}
                </span>
              </div>
              <Typography variant='body2' color='text.secondary'>
                {dictionary.description}
              </Typography>
              <div className='mt-2 flex items-start gap-1.5 text-textSecondary'>
                <i className='tabler-info-circle mt-0.5 shrink-0 text-base' aria-hidden='true' />
                <Typography variant='caption' color='inherit'>
                  {dictionary.safety.compactNotice}
                </Typography>
              </div>
            </div>
          </header>

          <section className='rounded-lg bg-actionHover p-4 sm:p-5'>
            <div className='mb-4'>
              <Typography variant='subtitle1' className='font-semibold'>
                {dictionary.sections.connection}
              </Typography>
              <Typography variant='body2' color='text.secondary'>
                {dictionary.sections.connectionDescription}
              </Typography>
            </div>
            <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
              <CustomTextField
                fullWidth
                required
                name='smtpHost'
                label={dictionary.fields.host}
                value={form.smtpHost}
                onChange={updateTextField}
              />
              <CustomTextField
                fullWidth
                required
                type='number'
                name='smtpPort'
                label={dictionary.fields.port}
                value={form.smtpPort}
                slotProps={{ htmlInput: { min: 1, max: 65535, step: 1 } }}
                onChange={updateTextField}
              />
              <CustomTextField
                fullWidth
                required
                name='smtpUser'
                label={dictionary.fields.username}
                value={form.smtpUser}
                onChange={updateTextField}
              />
              <CustomTextField
                fullWidth
                required
                type='password'
                name='smtpPass'
                label={dictionary.fields.password}
                value={form.smtpPass}
                onFocus={() => {
                  if (form.smtpPass === SMTP_PASSWORD_MASK) {
                    setForm(current => ({ ...current, smtpPass: '' }))
                  }
                }}
                onBlur={() => {
                  if (!form.smtpPass && savedForm.smtpPass === SMTP_PASSWORD_MASK) {
                    setForm(current => ({ ...current, smtpPass: SMTP_PASSWORD_MASK }))
                  }
                }}
                onChange={updateTextField}
                helperText={dictionary.hints.password}
                autoComplete='new-password'
              />
            </div>
          </section>

          <section className='rounded-lg bg-actionHover p-4 sm:p-5'>
            <div className='mb-4'>
              <Typography variant='subtitle1' className='font-semibold'>
                {dictionary.sections.sender}
              </Typography>
              <Typography variant='body2' color='text.secondary'>
                {dictionary.sections.senderDescription}
              </Typography>
            </div>
            <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
              <CustomTextField
                fullWidth
                required
                name='emailFromName'
                label={dictionary.fields.fromName}
                value={form.emailFromName}
                onChange={updateTextField}
              />
              <CustomTextField
                fullWidth
                required
                type='email'
                name='emailFromAddress'
                label={dictionary.fields.fromEmail}
                value={form.emailFromAddress}
                onChange={updateTextField}
              />
            </div>
          </section>

          <section className='rounded-lg bg-actionHover p-4 sm:p-5'>
            <Typography variant='subtitle1' className='mb-4 font-semibold'>
              {dictionary.sections.delivery}
            </Typography>
            <div className='grid grid-cols-1 gap-5 md:grid-cols-2'>
              <div>
                <FormControlLabel
                  control={<Switch name='smtpSecure' checked={form.smtpSecure} onChange={updateSwitch} />}
                  label={dictionary.fields.secure}
                />
                <Typography variant='body2' color='text.secondary'>
                  {dictionary.hints.secure}
                </Typography>
              </div>
              <div>
                <FormControlLabel
                  control={<Switch name='isSmtpActive' checked={form.isSmtpActive} onChange={updateSwitch} />}
                  label={dictionary.fields.active}
                />
                <Typography variant='body2' color='text.secondary'>
                  {dictionary.hints.active}
                </Typography>
              </div>
            </div>
          </section>

          <section className='rounded-lg border border-divider p-4 sm:p-5' style={{ backgroundColor: 'var(--color-actionHover)' }}>
            <Typography variant='subtitle1' className='mb-4 font-semibold'>
              {dictionary.sections.testing}
            </Typography>
            <div className='grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center'>
              <CustomTextField
                fullWidth
                className='min-w-0'
                type='email'
                name='recipientEmail'
                label={dictionary.fields.recipient}
                value={recipientEmail}
                onChange={event => setRecipientEmail(event.target.value)}
                helperText={dictionary.hints.recipient}
              />
              <div className='grid w-full grid-cols-1 gap-3 sm:flex sm:w-auto sm:flex-wrap items-center'>
                {canTest && (
                  <Button
                    className='w-full sm:w-auto'
                    color={credentialsNeedTest ? 'warning' : 'primary'}
                    variant={credentialsNeedTest ? 'contained' : 'tonal'}
                    startIcon={
                      <i
                        className={
                          credentialsNeedTest
                            ? 'tabler-alert-circle'
                            : credentialsModified
                              ? 'tabler-circle-check'
                              : 'tabler-send'
                        }
                      />
                    }
                    onClick={handleTest}
                    disabled={Boolean(activeAction) || !form.isSmtpActive}
                    title={credentialsNeedTest ? dictionary.safety.credentialsModified : undefined}
                  >
                    <LoadingButtonContent loading={activeAction === 'test'} loadingLabel={dictionary.actions.testing}>
                      {credentialsNeedTest ? dictionary.actions.testChanges : dictionary.actions.test}
                    </LoadingButtonContent>
                  </Button>
                )}
                {canUpdate && (
                  <Button
                    className='w-full sm:w-auto'
                    variant='contained'
                    onClick={handleSave}
                    disabled={Boolean(activeAction) || !isDirty || credentialsNeedTest}
                  >
                    <LoadingButtonContent loading={activeAction === 'save'} loadingLabel={dictionary.actions.saving}>
                      {dictionary.actions.save}
                    </LoadingButtonContent>
                  </Button>
                )}
              </div>
            </div>
          </section>
        </CardContent>
      </Card>

      <FormModal size='2xl' open={Boolean(testError)} onClose={() => setTestError(null)}>
        <Box className='flex flex-col gap-5 p-6' role='alert'>
          <div className='flex items-start justify-between gap-3'>
            <div>
              <Typography variant='h5'>{dictionary.drawer.title}</Typography>
              <Typography variant='body2' color='text.secondary'>
                {dictionary.drawer.description}
              </Typography>
            </div>
            <IconButton aria-label={dictionary.actions.close} onClick={() => setTestError(null)}>
              <i className='tabler-x' />
            </IconButton>
          </div>
          <Alert severity='error'>{testError?.message}</Alert>
          {testError?.details && (
            <div className='rounded bg-actionHover p-4'>
              <Typography variant='subtitle2'>{dictionary.drawer.diagnosticCode}</Typography>
              <Typography className='font-mono' variant='body2'>
                {testError.details.smtpCode || dictionary.drawer.unknownCode}
                {testError.details.responseCode ? ` / ${testError.details.responseCode}` : ''}
              </Typography>
            </div>
          )}
          <Button variant='contained' onClick={() => setTestError(null)}>
            {dictionary.actions.close}
          </Button>
        </Box>
      </FormModal>

      <ConfirmationDeleteModal
        open={confirmationOpen}
        title={dictionary.confirmation.title}
        message={dictionary.confirmation.message}
        confirmText={dictionary.confirmation.confirm}
        cancelText={dictionary.confirmation.cancel}
        locale={locale}
        loading={activeAction === 'save'}
        color='warning'
        onConfirm={handleConfirmSave}
        onClose={() => setConfirmationOpen(false)}
      />
    </>
  )
}

export default SmtpSettingsTab
