'use client'

import { useMemo, useState } from 'react'

import { usePathname } from 'next/navigation'

import { useRouter } from 'nextjs-toploader/app'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CardHeader from '@mui/material/CardHeader'
import Chip from '@mui/material/Chip'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import MenuItem from '@mui/material/MenuItem'
import Switch from '@mui/material/Switch'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'
import { valibotResolver } from '@hookform/resolvers/valibot'
import { useSession, signOut } from 'next-auth/react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import {
  beginMfaEnrollment,
  changeCurrentUserPassword,
  confirmMfaEnrollment,
  disableMfa,
  requestEmailChange,
  revokeOtherProfileSessions,
  revokeProfileSession,
  updateCurrentUserProfile,
  updateProfilePreferences
} from '@/app/actions/profileActions'
import FileUpload from '@/components/common/FileUpload'
import SecurityDialog from '@/components/dialogs/SecurityDialog'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import PhoneNumber from '@/components/common/PhoneNumber'
import UserAvatar from '@/components/common/UserAvatar'
import { createChangePasswordSchema, createProfileAccountSchema } from '@/utils/validation/profileSchemas'

const STATUS_COLORS = { ACTIVE: 'success', INACTIVE: 'secondary', PENDING_ACTIVATION: 'warning', SUSPENDED: 'error' }
const PROFILE_IMAGE_ACCEPT = 'image/avif,image/bmp,image/gif,image/jpeg,image/jpg,image/png,image/webp,image/svg+xml'

const formatDate = (value, locale, fallback) => {
  if (!value) return fallback

  try {
    return new Intl.DateTimeFormat({ en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }[locale] || 'en-US', {
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    }).format(new Date(value))
  } catch {
    return fallback
  }
}

const deviceLabel = (userAgent, labels) => {
  if (!userAgent) return null
  if (/iphone|ipad/i.test(userAgent)) return labels.appleDevice
  if (/android/i.test(userAgent)) return labels.androidDevice
  if (/windows/i.test(userAgent)) return labels.windowsDevice
  if (/mac os/i.test(userAgent)) return labels.macDevice
  if (/linux/i.test(userAgent)) return labels.linuxDevice

return userAgent.slice(0, 110)
}

const DetailItem = ({ icon, label, value }) => (
  <div className='flex min-is-0 gap-3 rounded-lg border border-divider p-4'>
    <i className={`${icon} mt-0.5 text-xl text-primary`} />
    <div className='min-is-0'>
      <Typography variant='caption' color='text.secondary'>{label}</Typography>
      <Typography component='div' color='text.primary' className='break-words'>{value}</Typography>
    </div>
  </div>
)

const PasswordField = ({ label, placeholder, error, helperText, register, show, onToggle, disabled, autoComplete, dictionary }) => (
  <CustomTextField
    fullWidth
    type={show ? 'text' : 'password'}
    autoComplete={autoComplete}
    label={label}
    placeholder={placeholder}
    error={Boolean(error)}
    helperText={helperText}
    disabled={disabled}
    slotProps={{
      input: {
        endAdornment: (
          <InputAdornment position='end'>
            <IconButton edge='end' onClick={onToggle} aria-label={show ? dictionary.password.hide : dictionary.password.show}>
              <i className={show ? 'tabler-eye-off' : 'tabler-eye'} />
            </IconButton>
          </InputAdornment>
        )
      }
    }}
    {...register}
  />
)

const ProfileView = ({ initialProfile, dictionary, uploadTranslations, locale }) => {
  const router = useRouter()
  const pathname = usePathname()
  const { update: updateSession } = useSession()
  const [profile, setProfile] = useState(initialProfile)
  const [activeTab, setActiveTab] = useState('account')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [emailDialogOpen, setEmailDialogOpen] = useState(false)
  const [emailDraft, setEmailDraft] = useState('')
  const [emailPassword, setEmailPassword] = useState('')
  const [isEmailSaving, setIsEmailSaving] = useState(false)
  const [mfaDialog, setMfaDialog] = useState(null)
  const [mfaPassword, setMfaPassword] = useState('')
  const [mfaCode, setMfaCode] = useState('')
  const [mfaSetup, setMfaSetup] = useState(null)
  const [recoveryCodes, setRecoveryCodes] = useState([])
  const [savedRecoveryCodes, setSavedRecoveryCodes] = useState(false)
  const [isMfaSaving, setIsMfaSaving] = useState(false)
  const [otherSessionsDialogOpen, setOtherSessionsDialogOpen] = useState(false)
  const [isSessionSaving, setIsSessionSaving] = useState(false)
  const [isPreferenceSaving, setIsPreferenceSaving] = useState(false)

  const {
    register: registerAccount,
    handleSubmit: handleAccountSubmit,
    setValue: setAccountValue,
    watch: watchAccount,
    reset: resetAccount,
    formState: { errors: accountErrors, isSubmitting: isAccountSubmitting }
  } = useForm({
    resolver: valibotResolver(createProfileAccountSchema(dictionary.validation)),
    defaultValues: { name: initialProfile.name || '', locale: initialProfile.locale || 'en', image: initialProfile.image || null }
  })

  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPassword,
    formState: { errors: passwordErrors, isSubmitting: isPasswordSubmitting }
  } = useForm({
    resolver: valibotResolver(createChangePasswordSchema(dictionary.validation)),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' }
  })

  const image = watchAccount('image')
  const staff = profile.staff
  const otherSessionCount = useMemo(() => profile.activeSessions.filter(item => !item.isCurrent).length, [profile.activeSessions])

  const applyProfile = async result => {
    setProfile(result.data)
    await updateSession()
  }

  const submitAccount = async values => {
    let result

    try { result = await updateCurrentUserProfile({ ...values, requestLocale: locale }) } catch { result = { success: false, error: dictionary.messages.updateFailed } }
    if (!result.success) return toast.error(result.error)
    await applyProfile(result)
    resetAccount({ name: result.data.name || '', locale: result.data.locale || 'en', image: result.data.image || null })
    toast.success(result.message)
    if (result.data.locale !== locale) {
      const parts = String(pathname || '/').split('/')

      parts[1] = result.data.locale
      router.push(parts.join('/'))
    } else router.refresh()
  }

  const submitPassword = async values => {
    let result

    try { result = await changeCurrentUserPassword({ ...values, locale }) } catch { result = { success: false, error: dictionary.messages.passwordChangeFailed } }
    if (!result.success) return toast.error(result.error)
    resetPassword()
    toast.success(result.message)
    router.refresh()
  }

  const submitEmailChange = async () => {
    setIsEmailSaving(true)

    try {
      const result = await requestEmailChange({ email: emailDraft, currentPassword: emailPassword, locale })

      if (!result.success) return toast.error(result.error)
      setProfile(current => ({ ...current, pendingEmail: emailDraft }))
      setEmailDialogOpen(false)
      setEmailDraft('')
      setEmailPassword('')
      toast.success(result.message)
      router.refresh()
    } finally { setIsEmailSaving(false) }
  }

  const startMfa = async () => {
    setIsMfaSaving(true)

    try {
      const result = await beginMfaEnrollment({ currentPassword: mfaPassword, locale })

      if (!result.success) return toast.error(result.error)
      setMfaSetup(result.data)
      setMfaPassword('')
      setMfaDialog('confirm')
    } finally { setIsMfaSaving(false) }
  }

  const confirmMfa = async () => {
    setIsMfaSaving(true)

    try {
      const result = await confirmMfaEnrollment({ code: mfaCode, locale })

      if (!result.success) return toast.error(result.error)
      setMfaCode('')
      setRecoveryCodes(result.data.recoveryCodes || [])
      setSavedRecoveryCodes(false)
      setMfaDialog('recovery')
      toast.success(result.message)
      router.refresh()
    } finally { setIsMfaSaving(false) }
  }

  const submitDisableMfa = async () => {
    setIsMfaSaving(true)

    try {
      const result = await disableMfa({ currentPassword: mfaPassword, code: mfaCode, locale })

      if (!result.success) return toast.error(result.error)
      setMfaDialog(null)
      setMfaPassword('')
      setMfaCode('')
      toast.success(result.message)
      router.refresh()
    } finally { setIsMfaSaving(false) }
  }

  const revokeSession = async sessionId => {
    setIsSessionSaving(true)

    try {
      const result = await revokeProfileSession({ sessionId, locale })

      if (!result.success) return toast.error(result.error)
      toast.success(result.message)

      if (result.currentSessionRevoked) {
        await signOut({ redirect: false })
        router.replace(`/${locale}/login`)

return
      }

      setProfile(current => ({ ...current, activeSessions: current.activeSessions.filter(item => item.id !== sessionId) }))
    } finally { setIsSessionSaving(false) }
  }

  const revokeOtherSessions = async () => {
    setIsSessionSaving(true)

    try {
      const result = await revokeOtherProfileSessions({ locale })

      if (!result.success) return toast.error(result.error)
      setOtherSessionsDialogOpen(false)
      setProfile(current => ({ ...current, activeSessions: current.activeSessions.filter(item => item.isCurrent) }))
      toast.success(result.message)
    } finally { setIsSessionSaving(false) }
  }

  const savePreferences = async values => {
    setIsPreferenceSaving(true)

    try {
      const result = await updateProfilePreferences({ ...values, locale })

      if (!result.success) return toast.error(result.error)
      await applyProfile(result)
      toast.success(result.message)
    } finally { setIsPreferenceSaving(false) }
  }

  const openEmailDialog = () => { setEmailDraft(profile.email || ''); setEmailPassword(''); setEmailDialogOpen(true) }

  const closeMfa = () => { if (!isMfaSaving) { setMfaDialog(null); setMfaPassword(''); setMfaCode(''); setMfaSetup(null) } }

  const finishMfaSetup = () => {
    toast.success(dictionary.messages.mfaSetupComplete)
    closeMfa()
  }

  const displayValue = value => value || dictionary.notAvailable

  return (
    <div className='flex flex-col gap-4'>
      <Card>
        <Tabs value={activeTab} variant='scrollable' scrollButtons='auto' onChange={(_, value) => setActiveTab(value)} aria-label={dictionary.tabs.label}>
          <Tab value='account' icon={<i className='tabler-user' />} iconPosition='start' label={dictionary.tabs.account} />
          <Tab value='password' icon={<i className='tabler-key' />} iconPosition='start' label={dictionary.tabs.password} />
          <Tab value='employment' icon={<i className='tabler-briefcase' />} iconPosition='start' label={dictionary.tabs.employment} />
          <Tab value='security' icon={<i className='tabler-shield-check' />} iconPosition='start' label={dictionary.tabs.security} />
          <Tab value='preferences' icon={<i className='tabler-bell' />} iconPosition='start' label={dictionary.tabs.preferences} />
        </Tabs>
      </Card>

      {activeTab === 'account' && <Card>
        <CardHeader title={dictionary.account.title} subheader={dictionary.account.description} />
        <Divider />
        <CardContent>
          <form className='flex flex-col gap-6' onSubmit={handleAccountSubmit(submitAccount)} noValidate>
            <div className='flex flex-col gap-4 sm:flex-row sm:items-start'>
              <UserAvatar user={{ ...profile, image }} size={88} className='ring-4 ring-primary/10' />
              <div className='w-full max-is-[360px]'>
                <FileUpload value={image} onChange={value => setAccountValue('image', value, { shouldDirty: true, shouldValidate: true })} label={dictionary.account.avatar} accept={PROFILE_IMAGE_ACCEPT} maxSizeMB={4} previewHeight={180} uploadType='profile' translations={uploadTranslations} />
                {accountErrors.image && <Typography variant='caption' color='error'>{accountErrors.image.message}</Typography>}
              </div>
            </div>
            <div className='grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3'>
              <CustomTextField fullWidth label={dictionary.account.fullName} placeholder={dictionary.account.fullNamePlaceholder} error={Boolean(accountErrors.name)} helperText={accountErrors.name?.message} disabled={isAccountSubmitting} {...registerAccount('name')} />
              <CustomTextField fullWidth label={dictionary.account.email} value={profile.email || ''} helperText={profile.pendingEmail ? dictionary.account.emailPending.replace('{email}', profile.pendingEmail) : dictionary.account.emailReadOnly} slotProps={{ input: { readOnly: true } }} />
              <CustomTextField fullWidth select label={dictionary.account.language} disabled={isAccountSubmitting} error={Boolean(accountErrors.locale)} helperText={accountErrors.locale?.message} {...registerAccount('locale')}>
                {['en', 'fa', 'ps'].map(language => <MenuItem key={language} value={language}>{dictionary.languages[language]}</MenuItem>)}
              </CustomTextField>
            </div>
            <div className='flex flex-wrap gap-3'>
              <Button type='submit' variant='contained' disabled={isAccountSubmitting}><LoadingButtonContent loading={isAccountSubmitting} loadingLabel={dictionary.account.saving}>{dictionary.account.save}</LoadingButtonContent></Button>
              <Button type='button' variant='tonal' onClick={openEmailDialog} startIcon={<i className='tabler-mail-cog' />}>{dictionary.account.changeEmail}</Button>
            </div>
          </form>
        </CardContent>
      </Card>}

      {activeTab === 'password' && <Card className='max-is-[780px]'>
        <CardHeader title={dictionary.password.title} subheader={dictionary.password.description} />
        <Divider />
        <CardContent>
          <Alert severity='info' className='mbe-5'>{dictionary.password.otherSessionsNotice}</Alert>
          <form className='flex flex-col gap-5' onSubmit={handlePasswordSubmit(submitPassword)} noValidate>
            <CustomTextField fullWidth type='password' autoComplete='current-password' label={dictionary.password.current} placeholder={dictionary.password.currentPlaceholder} error={Boolean(passwordErrors.currentPassword)} helperText={passwordErrors.currentPassword?.message} disabled={isPasswordSubmitting} {...registerPassword('currentPassword')} />
            <PasswordField label={dictionary.password.new} placeholder={dictionary.password.newPlaceholder} error={passwordErrors.newPassword} helperText={passwordErrors.newPassword?.message} disabled={isPasswordSubmitting} register={registerPassword('newPassword')} show={showNewPassword} onToggle={() => setShowNewPassword(value => !value)} autoComplete='new-password' dictionary={dictionary} />
            <PasswordField label={dictionary.password.confirm} placeholder={dictionary.password.confirmPlaceholder} error={passwordErrors.confirmPassword} helperText={passwordErrors.confirmPassword?.message} disabled={isPasswordSubmitting} register={registerPassword('confirmPassword')} show={showConfirmPassword} onToggle={() => setShowConfirmPassword(value => !value)} autoComplete='new-password' dictionary={dictionary} />
            <div><Button type='submit' variant='contained' disabled={isPasswordSubmitting}><LoadingButtonContent loading={isPasswordSubmitting} loadingLabel={dictionary.password.submitting}>{dictionary.password.submit}</LoadingButtonContent></Button></div>
          </form>
        </CardContent>
      </Card>}

      {activeTab === 'employment' && <Card>
        <CardHeader title={dictionary.employment.title} subheader={staff ? dictionary.employment.description : dictionary.employment.adminDescription} />
        <Divider />
        <CardContent>
          {staff ? <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'>
            <DetailItem icon='tabler-briefcase' label={dictionary.employment.position} value={displayValue(staff.position)} />
            <DetailItem icon='tabler-phone' label={dictionary.employment.phone} value={staff.phone ? <PhoneNumber value={staff.phone} /> : dictionary.notAvailable} />
            <DetailItem icon='tabler-map-pin' label={dictionary.employment.address} value={displayValue(staff.address)} />
            <DetailItem icon='tabler-id' label={dictionary.employment.tazkiraNumber} value={displayValue(staff.tazkiraNumber)} />
            <DetailItem icon='tabler-calendar' label={dictionary.employment.joinDate} value={formatDate(staff.joinDate, locale, dictionary.notAvailable)} />
            <DetailItem icon='tabler-user' label={dictionary.employment.fatherName} value={displayValue(staff.fatherName)} />
            <DetailItem icon='tabler-school' label={dictionary.employment.educations} value={displayValue(staff.educations)} />
            <DetailItem icon='tabler-file-time' label={dictionary.employment.contractPeriod} value={displayValue(staff.contractPeriod)} />
            <DetailItem icon='tabler-user-check' label={dictionary.employment.staffStatus} value={dictionary.status[staff.status] || staff.status} />
          </div> : <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
            <DetailItem icon='tabler-shield-check' label={dictionary.employment.accountStatus} value={dictionary.status[profile.status] || profile.status} />
            <DetailItem icon='tabler-calendar-plus' label={dictionary.employment.accountCreated} value={formatDate(profile.createdAt, locale, dictionary.notAvailable)} />
          </div>}
        </CardContent>
      </Card>}

      {activeTab === 'security' && <div className='grid grid-cols-1 gap-6 xl:grid-cols-2'>
        <Card>
          <CardHeader title={dictionary.security.title} />
          <Divider />
          <CardContent className='flex flex-col gap-6'>
            <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
              <DetailItem icon='tabler-user-check' label={dictionary.security.accountStatus} value={<Chip size='small' color={STATUS_COLORS[profile.status] || 'default'} label={dictionary.status[profile.status] || profile.status} />} />
              <DetailItem icon='tabler-clock' label={dictionary.security.lastLogin} value={formatDate(profile.lastLoginAt, locale, dictionary.security.never)} />
            </div>
            <div>
              <Typography variant='caption' color='text.secondary'>{dictionary.security.assignedRoles}</Typography>
              <div className='mt-2 flex flex-wrap gap-2'>{profile.roles.map(role => <Chip key={role.id} size='small' variant='tonal' color='primary' label={role.displayName} />)}</div>
            </div>
            <Divider />
            <div className='flex flex-col gap-3'>
              <div className='flex flex-wrap items-center justify-between gap-3'>
                <div><Typography variant='h6'>{dictionary.security.mfa}</Typography><Typography variant='body2' color='text.secondary'>{dictionary.security.mfaDescription}</Typography></div>
                <Chip color={profile.mfa.enabled ? 'success' : 'warning'} variant='tonal' label={profile.mfa.enabled ? dictionary.security.mfaEnabled : dictionary.security.mfaDisabled} />
              </div>
              {profile.mfa.enabled && <Typography variant='caption' color='text.secondary'>{dictionary.security.recoveryCodes.replace('{count}', profile.mfa.recoveryCodesRemaining)}</Typography>}
              <div><Button variant={profile.mfa.enabled ? 'tonal' : 'contained'} color={profile.mfa.enabled ? 'error' : 'primary'} onClick={() => setMfaDialog(profile.mfa.enabled ? 'disable' : 'start')}>{profile.mfa.enabled ? dictionary.security.disableMfa : dictionary.security.enableMfa}</Button></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader title={dictionary.security.recentActivity} />
          <Divider />
          <CardContent className='flex flex-col gap-3'>
            {profile.recentActivity.length === 0 ? <Alert severity='info'>{dictionary.security.noActivity}</Alert> : profile.recentActivity.map(activity => <div key={activity.id} className='flex gap-3 rounded-lg bg-actionHover p-3'><i className='tabler-activity text-xl text-primary' /><div><Typography>{dictionary.activityActions[activity.action] || activity.action}</Typography><Typography variant='caption' color='text.secondary'>{formatDate(activity.createdAt, locale, dictionary.notAvailable)}</Typography></div></div>)}
          </CardContent>
        </Card>
        <Card className='xl:col-span-2'>
          <CardHeader title={dictionary.security.sessions} subheader={dictionary.security.sessionsDescription} action={otherSessionCount > 0 ? <Button size='small' color='error' variant='tonal' disabled={isSessionSaving} onClick={() => setOtherSessionsDialogOpen(true)}>{dictionary.security.signOutOther}</Button> : null} />
          <Divider />
          <CardContent className='flex flex-col gap-3'>
            {profile.activeSessions.length === 0 ? <Alert severity='info'>{dictionary.security.noSessions}</Alert> : profile.activeSessions.map(session => <div key={session.id} className='flex flex-col gap-3 rounded-lg border border-divider p-4 sm:flex-row sm:items-center sm:justify-between'><div className='flex min-is-0 gap-3'><span className='flex size-10 shrink-0 items-center justify-center rounded bg-actionHover text-primary'><i className='tabler-devices text-xl' /></span><div className='min-is-0'><div className='flex flex-wrap items-center gap-2'><Typography className='font-medium'>{deviceLabel(session.userAgent, dictionary.security) || dictionary.security.unknownDevice}</Typography>{session.isCurrent && <Chip size='small' color='success' label={dictionary.security.thisDevice} />}</div><Typography variant='caption' color='text.secondary' className='block'>{dictionary.security.ipAddress}: {session.ipAddress || dictionary.notAvailable}</Typography><Typography variant='caption' color='text.secondary'>{dictionary.security.lastActive}: {formatDate(session.lastActiveAt, locale, dictionary.notAvailable)}</Typography></div></div><Button size='small' color='error' variant='text' disabled={isSessionSaving} onClick={() => revokeSession(session.id)}>{dictionary.security.signOut}</Button></div>)}
          </CardContent>
        </Card>
      </div>}

      {activeTab === 'preferences' && <Card className='max-is-[780px]'>
        <CardHeader title={dictionary.preferences.title} subheader={dictionary.preferences.description} />
        <Divider />
        <CardContent className='flex flex-col gap-2'>
          {[['emailNotifications', 'emailNotifications'], ['inAppNotifications', 'inAppNotifications'], ['approvalNotifications', 'approvalNotifications'], ['supportNotifications', 'supportNotifications']].map(([key, label]) => <FormControlLabel key={key} control={<Switch checked={profile.preferences[key]} disabled={isPreferenceSaving} onChange={event => setProfile(current => ({ ...current, preferences: { ...current.preferences, [key]: event.target.checked } }))} />} label={dictionary.preferences[label]} />)}
          <div className='mt-4'><Button variant='contained' disabled={isPreferenceSaving} onClick={() => savePreferences(profile.preferences)}><LoadingButtonContent loading={isPreferenceSaving} loadingLabel={dictionary.preferences.saving}>{dictionary.preferences.save}</LoadingButtonContent></Button></div>
        </CardContent>
      </Card>}

      <SecurityDialog
        open={emailDialogOpen}
        onClose={() => !isEmailSaving && setEmailDialogOpen(false)}
      >
        <DialogTitle component='div' className='px-5 pb-2 pt-6 text-center sm:px-7'>
          <span className='mx-auto flex size-12 items-center justify-center rounded-full bg-primaryLighter text-primary'>
            <i className='tabler-mail-forward text-2xl' aria-hidden='true' />
          </span>
          <Typography variant='h5' className='mt-3 font-semibold'>
            {dictionary.emailChange.title}
          </Typography>
          <Typography variant='body2' color='text.secondary' className='mt-2 leading-6'>
            {dictionary.emailChange.description}
          </Typography>
        </DialogTitle>
        <DialogContent className='flex flex-col gap-4 px-5 pb-5 pt-4 sm:px-7'>
          <CustomTextField
            autoFocus
            type='email'
            label={dictionary.emailChange.newEmail}
            value={emailDraft}
            onChange={event => setEmailDraft(event.target.value)}
            disabled={isEmailSaving}
          />
          <CustomTextField
            type='password'
            autoComplete='current-password'
            label={dictionary.emailChange.currentPassword}
            value={emailPassword}
            onChange={event => setEmailPassword(event.target.value)}
            disabled={isEmailSaving}
          />
        </DialogContent>
        <DialogActions className='grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.45fr)] gap-3 border-bs border-divider px-5 py-4 sm:px-7'>
          <Button
            variant='tonal'
            color='secondary'
            onClick={() => setEmailDialogOpen(false)}
            disabled={isEmailSaving}
          >
            {dictionary.security.cancel}
          </Button>
          <Button
            variant='contained'
            onClick={submitEmailChange}
            disabled={isEmailSaving || !emailDraft || !emailPassword}
            className='whitespace-nowrap text-xs sm:text-sm'
          >
            <LoadingButtonContent loading={isEmailSaving} loadingLabel={dictionary.emailChange.sending}>
              {dictionary.emailChange.confirm}
            </LoadingButtonContent>
          </Button>
        </DialogActions>
      </SecurityDialog>

      <SecurityDialog
        open={Boolean(mfaDialog)}
        onClose={closeMfa}
      >
        {mfaDialog === 'start' && (
          <>
            <DialogTitle component='div' className='px-5 pb-2 pt-6 text-center sm:px-7'>
              <span className='mx-auto flex size-12 items-center justify-center rounded-full bg-primaryLighter text-primary'>
                <i className='tabler-shield-lock text-2xl' aria-hidden='true' />
              </span>
              <Typography variant='h5' className='mt-3 font-semibold'>
                {dictionary.security.startMfaTitle}
              </Typography>
              <Typography variant='body2' color='text.secondary' className='mt-2 leading-6'>
                {dictionary.security.startMfaDescription}
              </Typography>
            </DialogTitle>
            <DialogContent className='flex flex-col gap-4 px-5 pb-5 pt-4 sm:px-7'>
              <CustomTextField
                autoFocus
                type='password'
                autoComplete='current-password'
                label={dictionary.emailChange.currentPassword}
                value={mfaPassword}
                onChange={event => setMfaPassword(event.target.value)}
                disabled={isMfaSaving}
              />
            </DialogContent>
            <DialogActions className='grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.45fr)] gap-3 border-bs border-divider px-5 py-4 sm:px-7'>
              <Button variant='tonal' color='secondary' onClick={closeMfa} disabled={isMfaSaving}>
                {dictionary.security.cancel}
              </Button>
              <Button variant='contained' onClick={startMfa} disabled={isMfaSaving || !mfaPassword}>
                <LoadingButtonContent loading={isMfaSaving} loadingLabel={dictionary.password.submitting}>
                  {dictionary.security.continue}
                </LoadingButtonContent>
              </Button>
            </DialogActions>
          </>
        )}
        {mfaDialog === 'confirm' && (
          <>
            <DialogTitle component='div' className='px-5 pb-2 pt-6 text-center sm:px-7'>
              <span className='mx-auto flex size-12 items-center justify-center rounded-full bg-primaryLighter text-primary'>
                <i className='tabler-qrcode text-2xl' aria-hidden='true' />
              </span>
              <Typography variant='h5' className='mt-3 font-semibold'>
                {dictionary.security.startMfaTitle}
              </Typography>
              <Typography variant='body2' color='text.secondary' className='mt-2 leading-6'>
                {dictionary.security.scanCode}
              </Typography>
            </DialogTitle>
            <DialogContent className='flex flex-col items-center gap-4 px-5 pb-5 pt-4 sm:px-7'>
              {mfaSetup?.qrCode && (
                <div className='rounded-2xl border border-divider bg-backgroundPaper p-3 shadow-sm'>
                  <img src={mfaSetup.qrCode} alt={dictionary.security.mfa} className='size-52 rounded-lg' />
                </div>
              )}
              <div className='w-full rounded-xl border border-divider bg-actionHover/60 p-3'>
                <CustomTextField
                  fullWidth
                  label={dictionary.security.manualKey}
                  value={mfaSetup?.secret || ''}
                  slotProps={{ input: { readOnly: true } }}
                />
              </div>
              <CustomTextField
                fullWidth
                autoFocus
                inputMode='numeric'
                label={dictionary.security.authCode}
                placeholder={dictionary.security.authCodePlaceholder}
                value={mfaCode}
                onChange={event => setMfaCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={isMfaSaving}
              />
            </DialogContent>
            <DialogActions className='grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.45fr)] gap-3 border-bs border-divider px-5 py-4 sm:px-7'>
              <Button variant='tonal' color='secondary' onClick={closeMfa} disabled={isMfaSaving}>
                {dictionary.security.cancel}
              </Button>
              <Button variant='contained' onClick={confirmMfa} disabled={isMfaSaving || mfaCode.length !== 6}>
                <LoadingButtonContent loading={isMfaSaving} loadingLabel={dictionary.password.submitting}>
                  {dictionary.security.confirmMfa}
                </LoadingButtonContent>
              </Button>
            </DialogActions>
          </>
        )}
        {mfaDialog === 'disable' && (
          <>
            <DialogTitle component='div' className='px-5 pb-2 pt-6 text-center sm:px-7'>
              <span className='mx-auto flex size-12 items-center justify-center rounded-full bg-errorLighter text-error'>
                <i className='tabler-shield-x text-2xl' aria-hidden='true' />
              </span>
              <Typography variant='h5' className='mt-3 font-semibold'>
                {dictionary.security.disableMfaTitle}
              </Typography>
              <Typography variant='body2' color='text.secondary' className='mt-2 leading-6'>
                {dictionary.security.disableMfaDescription}
              </Typography>
            </DialogTitle>
            <DialogContent className='flex flex-col gap-4 px-5 pb-5 pt-4 sm:px-7'>
              <CustomTextField
                autoFocus
                type='password'
                autoComplete='current-password'
                label={dictionary.emailChange.currentPassword}
                value={mfaPassword}
                onChange={event => setMfaPassword(event.target.value)}
                disabled={isMfaSaving}
              />
              <CustomTextField
                inputMode='numeric'
                label={dictionary.security.authCode}
                placeholder={dictionary.security.authCodePlaceholder}
                value={mfaCode}
                onChange={event => setMfaCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={isMfaSaving}
              />
            </DialogContent>
            <DialogActions className='grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.45fr)] gap-3 border-bs border-divider px-5 py-4 sm:px-7'>
              <Button variant='tonal' color='secondary' onClick={closeMfa} disabled={isMfaSaving}>
                {dictionary.security.cancel}
              </Button>
              <Button
                color='error'
                variant='contained'
                onClick={submitDisableMfa}
                disabled={isMfaSaving || !mfaPassword || mfaCode.length !== 6}
                className='whitespace-nowrap text-xs sm:text-sm'
              >
                <LoadingButtonContent loading={isMfaSaving} loadingLabel={dictionary.password.submitting}>
                  {dictionary.security.disableMfa}
                </LoadingButtonContent>
              </Button>
            </DialogActions>
          </>
        )}
        {mfaDialog === 'recovery' && (
          <>
            <DialogTitle component='div' className='px-5 pb-2 pt-6 text-center sm:px-7'>
              <span className='mx-auto flex size-12 items-center justify-center rounded-full bg-successLighter text-success'>
                <i className='tabler-key text-2xl' aria-hidden='true' />
              </span>
              <Typography variant='h5' className='mt-3 font-semibold'>
                {dictionary.security.recoveryTitle}
              </Typography>
              <Typography variant='body2' color='text.secondary' className='mt-2 leading-6'>
                {dictionary.security.recoveryDescription}
              </Typography>
            </DialogTitle>
            <DialogContent className='flex flex-col gap-4 px-5 pb-5 pt-4 sm:px-7'>
              <div className='grid grid-cols-2 gap-2 rounded-xl border border-divider bg-actionHover/60 p-3 sm:gap-3 sm:p-4'>
                {recoveryCodes.map(code => (
                  <Typography key={code} className='rounded-md bg-backgroundPaper px-2 py-1.5 text-center font-mono text-sm font-semibold'>
                    {code}
                  </Typography>
                ))}
              </div>
              <FormControlLabel
                className='m-0 items-start rounded-xl border border-divider p-3'
                control={
                  <Switch
                    checked={savedRecoveryCodes}
                    onChange={event => setSavedRecoveryCodes(event.target.checked)}
                  />
                }
                label={<Typography variant='body2' className='pt-1 leading-6'>{dictionary.security.recoveryAcknowledgement}</Typography>}
              />
            </DialogContent>
            <DialogActions className='border-bs border-divider px-5 py-4 sm:px-7'>
              <Button fullWidth variant='contained' onClick={finishMfaSetup} disabled={!savedRecoveryCodes}>
                {dictionary.security.done}
              </Button>
            </DialogActions>
          </>
        )}
      </SecurityDialog>

      <SecurityDialog open={otherSessionsDialogOpen} onClose={() => !isSessionSaving && setOtherSessionsDialogOpen(false)}><DialogTitle>{dictionary.security.signOutOtherTitle}</DialogTitle><DialogContent><Typography color='text.secondary'>{dictionary.security.signOutOtherDescription}</Typography></DialogContent><DialogActions><Button onClick={() => setOtherSessionsDialogOpen(false)} disabled={isSessionSaving}>{dictionary.security.cancel}</Button><Button color='error' variant='contained' onClick={revokeOtherSessions} disabled={isSessionSaving}><LoadingButtonContent loading={isSessionSaving} loadingLabel={dictionary.password.submitting}>{dictionary.security.confirmSignOutOther}</LoadingButtonContent></Button></DialogActions></SecurityDialog>
    </div>
  )
}

export default ProfileView
