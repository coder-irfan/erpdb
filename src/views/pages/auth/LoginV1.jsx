'use client'

// React Imports
import { useEffect, useState } from 'react'

// Next Imports
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

import { useRouter } from 'nextjs-toploader/app'

// MUI Imports
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import Typography from '@mui/material/Typography'

// Third-party Imports
import { valibotResolver } from '@hookform/resolvers/valibot'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'

// Component Imports
import LoadingButtonContent from '@components/LoadingButtonContent'
import Logo from '@components/layout/shared/Logo'
import CustomTextField from '@core/components/mui/TextField'

// Server Action Imports
import { loginAction, verifyMfaLoginAction } from '@/app/actions/authActions'
import { USER_DEACTIVATED_CODE, USER_DEACTIVATED_MESSAGE } from '@/libs/authDeactivation'
import { MFA_CREDENTIALS_REQUIRED_CODE, SESSION_REVOKED_CODE } from '@/libs/authSession'

// Util Imports
import { getLocalizedUrl } from '@/utils/i18n'

// Validation Imports
import { createLoginSchema } from '@/utils/validation/authSchemas'

// Styled Component Imports
import AuthIllustrationWrapper from './AuthIllustrationWrapper'

const LoginV1 = ({ dictionary, locale }) => {
  const [isPasswordShown, setIsPasswordShown] = useState(false)
  const [loginStep, setLoginStep] = useState('credentials')
  const [mfaMode, setMfaMode] = useState('authenticator')
  const [mfaCode, setMfaCode] = useState('')
  const [isMfaSubmitting, setIsMfaSubmitting] = useState(false)

  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    if (searchParams.get('error') === USER_DEACTIVATED_CODE) toast.error(USER_DEACTIVATED_MESSAGE, { id: USER_DEACTIVATED_CODE })
    if (searchParams.get('error') === SESSION_REVOKED_CODE) toast.error(dictionary.messages.sessionEnded, { id: SESSION_REVOKED_CODE })

    if (searchParams.get('error') === MFA_CREDENTIALS_REQUIRED_CODE) {
      toast.error(dictionary.messages.mfaCredentialsRequired, { id: MFA_CREDENTIALS_REQUIRED_CODE })
    }
  }, [dictionary.messages.mfaCredentialsRequired, dictionary.messages.sessionEnded, searchParams])

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: valibotResolver(createLoginSchema(dictionary.validation)),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: false
    }
  })

  const completeLogin = message => {
    toast.success(message)

    const callbackUrl = searchParams.get('callbackUrl')

    const redirectUrl =
      callbackUrl?.startsWith('/') && !callbackUrl.startsWith('//')
        ? callbackUrl
        : getLocalizedUrl('/dashboard', locale)

    router.replace(redirectUrl)
    router.refresh()
  }

  const submitCredentials = async data => {
    const result = await loginAction({ ...data, locale })

    if (result.code === 'MFA_REQUIRED') {
      setValue('password', '')
      setMfaCode('')
      setMfaMode('authenticator')
      setLoginStep('mfa')

      return
    }

    if (!result.success) {
      toast.error(result.message)

      return
    }

    completeLogin(result.message)
  }

  const submitMfa = async event => {
    event.preventDefault()

    const code = mfaCode.trim()

    if (!code) {
      toast.error(dictionary.validation.mfaCodeRequired)

      return
    }

    setIsMfaSubmitting(true)

    try {
      const result = await verifyMfaLoginAction({ code, locale })

      if (!result.success) {
        toast.error(result.message)

        if (['MFA_CHALLENGE_EXPIRED', 'MFA_ATTEMPTS_EXCEEDED'].includes(result.code)) {
          setLoginStep('credentials')
          setMfaCode('')
          setValue('password', '')
        }

        return
      }

      completeLogin(result.message)
    } finally {
      setIsMfaSubmitting(false)
    }
  }

  const returnToCredentials = () => {
    setLoginStep('credentials')
    setMfaCode('')
    setValue('password', '')
  }

  const handleMfaCodeChange = event => {
    const value = event.target.value

    setMfaCode(mfaMode === 'authenticator' ? value.replace(/\D/g, '').slice(0, 6) : value.toUpperCase().slice(0, 32))
  }

  return (
    <AuthIllustrationWrapper>
      <Card
        className='flex flex-col overflow-hidden rounded-2xl border border-divider/80 bg-backgroundPaper sm:is-[460px]'
        style={{ boxShadow: '0 12px 26px rgb(var(--mui-palette-text-primaryChannel) / 0.045)' }}
      >
        <CardContent className='sm:!p-10'>
          <Link href={getLocalizedUrl('/', locale)} className='flex justify-center mbe-6'>
            <Logo />
          </Link>
          <Typography variant='h4' className='mbe-6'>
            {loginStep === 'mfa' ? dictionary.login.twoStepTitle : dictionary.login.title}
          </Typography>

          {loginStep === 'credentials' ? (
            <form noValidate autoComplete='on' onSubmit={handleSubmit(submitCredentials)} className='flex flex-col gap-6'>
              <Controller
                name='email'
                control={control}
                render={({ field }) => (
                  <CustomTextField
                    {...field}
                    className='[&_.MuiInputBase-input]:pe-12'
                    autoFocus
                    fullWidth
                    autoComplete='email'
                    type='email'
                    label={dictionary.common.email}
                    placeholder={dictionary.common.emailPlaceholder}
                    error={Boolean(errors.email)}
                    helperText={errors.email?.message}
                  />
                )}
              />
              <Controller
                name='password'
                control={control}
                render={({ field }) => (
                  <CustomTextField
                    {...field}
                    fullWidth
                    autoComplete='current-password'
                    label={dictionary.common.password}
                    placeholder={dictionary.common.passwordPlaceholder}
                    id='login-password'
                    type={isPasswordShown ? 'text' : 'password'}
                    error={Boolean(errors.password)}
                    helperText={errors.password?.message}
                    slotProps={{
                      input: {
                        endAdornment: (
                          <InputAdornment position='end'>
                            <IconButton
                              edge='end'
                              className='-mie-1 rounded-md hover:bg-actionHover'
                              onClick={() => setIsPasswordShown(shown => !shown)}
                              onMouseDown={event => event.preventDefault()}
                              aria-label={isPasswordShown ? dictionary.common.hidePassword : dictionary.common.showPassword}
                            >
                              <i className={isPasswordShown ? 'tabler-eye-off' : 'tabler-eye'} />
                            </IconButton>
                          </InputAdornment>
                        )
                      }
                    }}
                  />
                )}
              />
              <div className='flex justify-between items-center gap-x-3 gap-y-1 flex-wrap'>
                <Controller
                  name='rememberMe'
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={field.value}
                          onChange={event => field.onChange(event.target.checked)}
                          inputRef={field.ref}
                        />
                      }
                      label={dictionary.login.rememberMe}
                    />
                  )}
                />
                <Typography className='text-end' color='primary.main'>
                  <Link href={getLocalizedUrl('/forgot-password', locale)}>{dictionary.login.forgotPassword}</Link>
                </Typography>
              </div>
              <Button
                fullWidth
                variant='contained'
                type='submit'
                disabled={isSubmitting}
                className='min-h-11 shadow-md transition-transform hover:-translate-y-px hover:shadow-lg'
              >
                <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.login.submitting}>
                  {dictionary.login.submit}
                </LoadingButtonContent>
              </Button>
            </form>
          ) : (
            <form noValidate autoComplete='one-time-code' onSubmit={submitMfa} className='flex flex-col gap-6'>
              <Typography color='text.secondary'>{dictionary.login.twoStepDescription}</Typography>
              <CustomTextField
                autoFocus
                fullWidth
                value={mfaCode}
                onChange={handleMfaCodeChange}
                autoComplete={mfaMode === 'authenticator' ? 'one-time-code' : 'off'}
                inputProps={{ inputMode: mfaMode === 'authenticator' ? 'numeric' : 'text', maxLength: 32 }}
                label={mfaMode === 'authenticator' ? dictionary.login.authenticationCode : dictionary.login.recoveryCode}
                placeholder={mfaMode === 'authenticator' ? dictionary.login.authenticationCodePlaceholder : dictionary.login.recoveryCodePlaceholder}
                disabled={isMfaSubmitting}
              />
              <Button
                type='button'
                variant='text'
                className='self-start -mis-2'
                disabled={isMfaSubmitting}
                onClick={() => {
                  setMfaMode(current => (current === 'authenticator' ? 'recovery' : 'authenticator'))
                  setMfaCode('')
                }}
              >
                {mfaMode === 'authenticator' ? dictionary.login.useRecoveryCode : dictionary.login.useAuthenticatorCode}
              </Button>
              <Button fullWidth variant='contained' type='submit' disabled={isMfaSubmitting || !mfaCode.trim()} className='min-h-11 shadow-md'>
                <LoadingButtonContent loading={isMfaSubmitting} loadingLabel={dictionary.login.verifying}>
                  {dictionary.login.verifyAndSignIn}
                </LoadingButtonContent>
              </Button>
              <Button type='button' variant='text' disabled={isMfaSubmitting} onClick={returnToCredentials}>
                {dictionary.login.backToSignIn}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </AuthIllustrationWrapper>
  )
}

export default LoginV1
