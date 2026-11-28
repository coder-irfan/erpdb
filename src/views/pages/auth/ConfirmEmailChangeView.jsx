'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useRouter } from 'nextjs-toploader/app'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import { confirmEmailChange } from '@/app/actions/profileActions'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import Logo from '@/components/layout/shared/Logo'
import { getLocalizedUrl } from '@/utils/i18n'

import AuthIllustrationWrapper from './AuthIllustrationWrapper'

const ConfirmEmailChangeView = ({ dictionary, locale, token }) => {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const router = useRouter()

  const confirm = async () => {
    setIsSubmitting(true)

    try {
      const result = await confirmEmailChange({ token, locale })

      if (!result.success) return toast.error(result.error)
      setConfirmed(true)
      toast.success(result.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthIllustrationWrapper>
      <Card
        className='flex flex-col overflow-hidden rounded-2xl border border-divider/80 bg-backgroundPaper sm:is-[460px]'
        style={{ boxShadow: '0 12px 26px rgb(var(--mui-palette-text-primaryChannel) / 0.045)' }}
      >
        <CardContent className='flex flex-col gap-7 p-6 sm:!p-10'>
          <Link href={getLocalizedUrl('/login', locale)} className='flex justify-center'>
            <Logo />
          </Link>
          {!token ? (
            <div className='flex flex-col items-center gap-5 text-center'>
              <span className='flex size-14 items-center justify-center rounded-full bg-errorLighter text-error'>
                <i className='tabler-link-off text-3xl' aria-hidden='true' />
              </span>
              <Typography variant='h4' className='font-semibold'>
                {dictionary.confirmation.invalidTitle}
              </Typography>
              <Button component={Link} href={getLocalizedUrl('/login', locale)} fullWidth variant='contained'>
                {dictionary.confirmation.goToLogin}
              </Button>
            </div>
          ) : confirmed ? (
            <div className='flex flex-col items-center gap-5 text-center'>
              <span className='flex size-14 items-center justify-center rounded-full bg-successLighter text-success'>
                <i className='tabler-circle-check text-3xl' aria-hidden='true' />
              </span>
              <Alert severity='success' className='w-full text-start'>
                {dictionary.messages.emailChangeConfirmed}
              </Alert>
              <Button component={Link} href={getLocalizedUrl('/login', locale)} fullWidth variant='contained'>
                {dictionary.confirmation.goToLogin}
              </Button>
            </div>
          ) : (
            <div className='flex flex-col items-center gap-5 text-center'>
              <span className='flex size-14 items-center justify-center rounded-full bg-primaryLighter text-primary'>
                <i className='tabler-mail-check text-3xl' aria-hidden='true' />
              </span>
              <div className='flex flex-col gap-2'>
                <Typography variant='h4' className='font-semibold'>
                  {dictionary.emailChangeEmail.title}
                </Typography>
                <Typography color='text.secondary' className='leading-6'>
                  {dictionary.emailChangeEmail.intro}
                </Typography>
              </div>
              <div className='w-full rounded-xl border border-divider bg-actionHover/60 px-4 py-3 text-start'>
                <Typography variant='subtitle2' className='flex items-center gap-2 font-semibold'>
                  <i className='tabler-shield-lock text-primary' aria-hidden='true' />
                  {dictionary.emailChangeEmail.noticeTitle}
                </Typography>
                <Typography variant='body2' color='text.secondary' className='mt-1 leading-6'>
                  {dictionary.emailChangeEmail.expiry}
                </Typography>
              </div>
              <Button
                fullWidth
                variant='contained'
                disabled={isSubmitting}
                onClick={confirm}
                className='min-h-11 shadow-md transition-transform hover:-translate-y-px hover:shadow-lg'
              >
                <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.confirmation.loading}>
                  {dictionary.emailChangeEmail.button}
                </LoadingButtonContent>
              </Button>
              <Button variant='text' onClick={() => router.replace(getLocalizedUrl('/login', locale))}>
                {dictionary.confirmation.goToLogin}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </AuthIllustrationWrapper>
  )
}

export default ConfirmEmailChangeView
