'use client'

import { useEffect, useMemo, useState } from 'react'

import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Divider from '@mui/material/Divider'
import Drawer from '@mui/material/Drawer'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import Skeleton from '@mui/material/Skeleton'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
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

const SmtpSettingsTab = ({ dictionary, locale }) => {
  const [form, setForm] = useState(DEFAULT_FORM)
  const [savedForm, setSavedForm] = useState(DEFAULT_FORM)
  const [recipientEmail, setRecipientEmail] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [activeAction, setActiveAction] = useState(null)
  const [testError, setTestError] = useState(null)
  const [validatedCredentialSignature, setValidatedCredentialSignature] = useState(null)
  const [confirmationOpen, setConfirmationOpen] = useState(false)

  const isDirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(savedForm), [form, savedForm])
  const credentialSignature = useMemo(() => getCredentialSignature(form), [form])
  const savedCredentialSignature = useMemo(() => getCredentialSignature(savedForm), [savedForm])
  const credentialsModified = credentialSignature !== savedCredentialSignature

  const credentialsNeedTest =
    credentialsModified && credentialSignature !== validatedCredentialSignature

  useEffect(() => {
    let active = true

    const loadSettings = async () => {
      try {
        const response = await fetch(`/api/setup/email-settings?locale=${locale}`, { cache: 'no-store' })
        const result = await response.json()

        if (!response.ok || !result.success) throw localizedError(dictionary.messages.loadFailed)
        if (!active) return

        const nextForm = { ...DEFAULT_FORM, ...result.data }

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
      <>
        <Alert severity='warning' variant='filled' className='mb-4'>
          {dictionary.safety.criticalWarning}
        </Alert>
        <Card>
          <CardContent className='flex flex-col gap-6' aria-label={dictionary.loading}>
            <div className='flex items-center gap-3'>
              <Skeleton variant='rounded' width={44} height={44} animation='wave' />
              <div className='flex-1'>
                <Skeleton width='38%' height={28} animation='wave' />
                <Skeleton width='72%' height={20} animation='wave' />
              </div>
            </div>
            <Skeleton variant='rounded' width='100%' height={58} animation='wave' />
            <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
              {Array.from({ length: 6 }, (_, index) => (
                <Skeleton key={index} variant='rounded' width='100%' height={56} animation='wave' />
              ))}
            </div>
            <Skeleton variant='rounded' width='100%' height={92} animation='wave' />
            <div className='flex justify-end gap-3'>
              <Skeleton variant='rounded' width={150} height={38} animation='wave' />
              <Skeleton variant='rounded' width={130} height={38} animation='wave' />
            </div>
          </CardContent>
        </Card>
      </>
    )
  }

  return (
    <>
      <Alert severity='warning' variant='filled' className='mb-4'>
        {dictionary.safety.criticalWarning}
      </Alert>

      <Card>
        <CardContent className='flex flex-col gap-6'>
          <div className='flex items-start gap-3'>
            <span className='flex size-11 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
              <i className='tabler-mail-cog text-2xl' />
            </span>
            <div>
              <Typography variant='h6'>{dictionary.title}</Typography>
              <Typography variant='body2' color='text.secondary'>
                {dictionary.description}
              </Typography>
            </div>
          </div>

          <Alert severity={form.isSmtpActive ? 'info' : 'warning'}>
            {form.isSmtpActive ? dictionary.status.active : dictionary.status.inactive}
          </Alert>

          {credentialsModified && (
            <Alert severity={credentialsNeedTest ? 'warning' : 'success'}>
              {credentialsNeedTest
                ? dictionary.safety.credentialsModified
                : dictionary.safety.credentialsValidated}
            </Alert>
          )}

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

          <div className='grid grid-cols-1 gap-4 rounded border border-divider p-4 md:grid-cols-2'>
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

          <Divider />

          <div className='flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between'>
            <CustomTextField
              className='w-full lg:max-w-md'
              type='email'
              name='recipientEmail'
              label={dictionary.fields.recipient}
              value={recipientEmail}
              onChange={event => setRecipientEmail(event.target.value)}
              helperText={dictionary.hints.recipient}
            />
            <div className='flex shrink-0 flex-wrap gap-3'>
              <Button
                variant='tonal'
                startIcon={<i className='tabler-send' />}
                onClick={handleTest}
                disabled={Boolean(activeAction) || !form.isSmtpActive}
              >
                <LoadingButtonContent
                  loading={activeAction === 'test'}
                  loadingLabel={dictionary.actions.testing}
                >
                  {dictionary.actions.test}
                </LoadingButtonContent>
              </Button>
              <Button
                variant='contained'
                onClick={handleSave}
                disabled={Boolean(activeAction) || !isDirty || credentialsNeedTest}
              >
                <LoadingButtonContent loading={activeAction === 'save'} loadingLabel={dictionary.actions.saving}>
                  {dictionary.actions.save}
                </LoadingButtonContent>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Drawer anchor='right' open={Boolean(testError)} onClose={() => setTestError(null)}>
        <Box className='flex w-[min(92vw,420px)] flex-col gap-5 p-6' role='alert'>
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
      </Drawer>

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
