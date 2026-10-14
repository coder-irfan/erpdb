'use client'

import { AlertTriangle } from 'lucide-react'

import { HomeLink, RetryButton, SystemPage, useSystemPagesDictionary } from '@/components/system/SystemPage'

const getSafeErrorMessage = (error, fallback) => {
  const message = typeof error?.message === 'string' ? error.message.replace(/[\r\n]+/g, ' ').trim() : ''

  return message.slice(0, 500) || fallback
}

const ErrorPage = ({ error, reset }) => {
  const dictionary = useSystemPagesDictionary()

  return (
    <SystemPage
      tone='error'
      icon={props => <AlertTriangle {...props} className='size-16' />}
      title={dictionary.error.title}
      description={dictionary.error.description}
    >
      {process.env.NODE_ENV !== 'production' && (
        <details className='mt-6 rounded-2xl border border-[#d94d70]/20 bg-[#fff0f3]/60 p-4 text-start dark:border-[#ff9cb4]/20 dark:bg-[#3a1823]/50'>
          <summary className='cursor-pointer text-sm font-semibold text-[#8b2544] dark:text-[#ffc0d0]'>
            {dictionary.error.technicalDetails}
          </summary>
          <p className='mt-3 break-words font-mono text-xs leading-5 text-[#8c5c69] dark:text-[#d8a8b5]'>
            {getSafeErrorMessage(error, dictionary.error.noTechnicalDetails)}
          </p>
        </details>
      )}
      <div className='mt-7 flex flex-col justify-center gap-3 sm:flex-row'>
        <RetryButton reset={reset} tone='error' />
        <HomeLink tone='error' />
      </div>
    </SystemPage>
  )
}

export default ErrorPage
