'use client'

import { useTransition } from 'react'

import Link from 'next/link'
import { useParams } from 'next/navigation'

import { useRouter } from 'nextjs-toploader/app'
import { useTopLoader } from 'nextjs-toploader'

import { ArrowLeft, Home, LoaderCircle, LogOut, RotateCcw } from 'lucide-react'

import { i18n } from '@/configs/i18n'
import { getSystemPagesDictionary } from '@/data/dictionaries/systemPages'

const actionClassName =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2'

const pageTones = {
  notFound: {
    canvas: 'bg-[#f8f6ff] text-[#201936] dark:bg-[#110d1a] dark:text-[#f2edff]',
    glow: 'bg-[#7c5ce0]/20',
    glowSecondary: 'bg-[#c26dd8]/15',
    card: 'border-[#7c5ce0]/20 bg-white/75 shadow-[#493078]/10 dark:border-[#b59cff]/20 dark:bg-[#1c1529]/75',
    icon: 'border-[#7c5ce0]/20 bg-[#f0ebff] text-[#6a46cf] dark:border-[#b59cff]/20 dark:bg-[#2a2040] dark:text-[#c6b6ff]',
    solid:
      'bg-[#6a46cf] text-white shadow-[#6a46cf]/25 hover:bg-[#5738ad] focus-visible:ring-[#6a46cf] focus-visible:ring-offset-[#f8f6ff] dark:focus-visible:ring-offset-[#110d1a]',
    outline:
      'border border-[#7c5ce0]/20 bg-white/60 text-[#4e358e] hover:bg-[#f0ebff] focus-visible:ring-[#6a46cf] focus-visible:ring-offset-[#f8f6ff] dark:bg-[#241b34]/60 dark:text-[#d5c9ff] dark:hover:bg-[#302447] dark:focus-visible:ring-offset-[#110d1a]'
  },
  error: {
    canvas: 'bg-[#fff7f8] text-[#351822] dark:bg-[#1b0d12] dark:text-[#ffedf1]',
    glow: 'bg-[#d94d70]/20',
    glowSecondary: 'bg-[#b84987]/15',
    card: 'border-[#d94d70]/20 bg-white/75 shadow-[#7d233d]/10 dark:border-[#ff9cb4]/20 dark:bg-[#29131a]/75',
    icon: 'border-[#d94d70]/20 bg-[#fff0f3] text-[#c4385d] dark:border-[#ff9cb4]/20 dark:bg-[#3a1823] dark:text-[#ffb1c3]',
    solid:
      'bg-[#c4385d] text-white shadow-[#c4385d]/25 hover:bg-[#a82b4d] focus-visible:ring-[#c4385d] focus-visible:ring-offset-[#fff7f8] dark:focus-visible:ring-offset-[#1b0d12]',
    outline:
      'border border-[#d94d70]/20 bg-white/60 text-[#a82b4d] hover:bg-[#fff0f3] focus-visible:ring-[#c4385d] focus-visible:ring-offset-[#fff7f8] dark:bg-[#32171e]/60 dark:text-[#ffb1c3] dark:hover:bg-[#421d28] dark:focus-visible:ring-offset-[#1b0d12]'
  },
  accessDenied: {
    canvas: 'bg-[#fcf7fa] text-[#301b2c] dark:bg-[#180f18] dark:text-[#fff0fa]',
    glow: 'bg-[#a8497c]/20',
    glowSecondary: 'bg-[#7c5aaf]/15',
    card: 'border-[#a8497c]/20 bg-white/75 shadow-[#6b214a]/10 dark:border-[#e99fc6]/20 dark:bg-[#271724]/75',
    icon: 'border-[#a8497c]/20 bg-[#fbeef5] text-[#963867] dark:border-[#e99fc6]/20 dark:bg-[#391c31] dark:text-[#f3add1]',
    solid:
      'bg-[#963867] text-white shadow-[#963867]/25 hover:bg-[#7d2e56] focus-visible:ring-[#963867] focus-visible:ring-offset-[#fcf7fa] dark:focus-visible:ring-offset-[#180f18]',
    outline:
      'border border-[#a8497c]/20 bg-white/60 text-[#7d2e56] hover:bg-[#fbeef5] focus-visible:ring-[#963867] focus-visible:ring-offset-[#fcf7fa] dark:bg-[#321b2d]/60 dark:text-[#f3add1] dark:hover:bg-[#432039] dark:focus-visible:ring-offset-[#180f18]'
  },
  maintenance: {
    canvas: 'bg-[#f4fbf8] text-[#12382f] dark:bg-[#091914] dark:text-[#e7fff5]',
    glow: 'bg-[#269b79]/20',
    glowSecondary: 'bg-[#7bbf58]/15',
    card: 'border-[#269b79]/20 bg-white/75 shadow-[#17624c]/10 dark:border-[#7ee0bb]/20 dark:bg-[#10251d]/75',
    icon: 'border-[#269b79]/20 bg-[#e8f8f1] text-[#16775a] dark:border-[#7ee0bb]/20 dark:bg-[#153429] dark:text-[#91e7c5]',
    solid:
      'bg-[#16775a] text-white shadow-[#16775a]/25 hover:bg-[#105e47] focus-visible:ring-[#16775a] focus-visible:ring-offset-[#f4fbf8] dark:focus-visible:ring-offset-[#091914]',
    outline:
      'border border-[#269b79]/20 bg-white/60 text-[#105e47] hover:bg-[#e8f8f1] focus-visible:ring-[#16775a] focus-visible:ring-offset-[#f4fbf8] dark:bg-[#142d23]/60 dark:text-[#91e7c5] dark:hover:bg-[#1a3a2c] dark:focus-visible:ring-offset-[#091914]'
  }
}

const getLocale = lang => (i18n.locales.includes(lang) ? lang : i18n.defaultLocale)

export const useSystemPagesDictionary = () => {
  const params = useParams()

  return getSystemPagesDictionary(getLocale(params?.lang))
}

export const SystemPage = ({ children, description, icon: Icon, title, tone = 'notFound' }) => {
  const colors = pageTones[tone]

  return (
    <main
      className={`relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-10 text-center ${colors.canvas}`}
    >
      <div
        className={`pointer-events-none absolute -start-32 -top-32 size-[32rem] rounded-full blur-3xl ${colors.glow}`}
      />
      <div
        className={`pointer-events-none absolute -bottom-40 -end-28 size-[30rem] rounded-full blur-3xl ${colors.glowSecondary}`}
      />
      <section
        className={`relative w-full max-w-xl rounded-3xl border p-8 shadow-2xl backdrop-blur-xl sm:p-10 ${colors.card}`}
      >
        <div className={`mx-auto mb-6 flex size-24 items-center justify-center rounded-2xl border ${colors.icon}`}>
          <Icon className='size-16' aria-hidden='true' />
        </div>
        <h1 className='text-3xl font-bold tracking-tight sm:text-[2rem]'>{title}</h1>
        <p className='mx-auto mt-3 max-w-md text-base leading-7 opacity-70'>{description}</p>
        {children}
      </section>
    </main>
  )
}

export const HomeLink = ({ tone = 'notFound', className = '' }) => {
  const params = useParams()
  const dictionary = useSystemPagesDictionary()
  const lang = getLocale(params?.lang)

  return (
    <Link
      href={`/${lang}/dashboard`}
      className={`${actionClassName} cursor-pointer ${pageTones[tone].solid} ${className}`}
    >
      <Home className='size-4' aria-hidden='true' />
      {dictionary.actions.backToHome}
    </Link>
  )
}

export const GoBackButton = ({ tone = 'notFound' }) => {
  const router = useRouter()
  const topLoader = useTopLoader()
  const dictionary = useSystemPagesDictionary()

  return (
    <button
      type='button'
      onClick={() => {
        topLoader.start()
        router.back()
      }}
      className={`${actionClassName} cursor-pointer ${pageTones[tone].outline}`}
    >
      <ArrowLeft className='size-4' aria-hidden='true' />
      {dictionary.actions.goBack}
    </button>
  )
}

export const RetryButton = ({ reset, tone = 'error' }) => {
  const dictionary = useSystemPagesDictionary()
  const [isPending, startTransition] = useTransition()

  const retry = () => startTransition(() => reset())

  return (
    <button
      type='button'
      onClick={retry}
      disabled={isPending}
      aria-busy={isPending}
      className={`${actionClassName} ${pageTones[tone].solid} disabled:cursor-wait disabled:opacity-80`}
    >
      {isPending ? (
        <LoaderCircle className='size-4 animate-spin' aria-hidden='true' />
      ) : (
        <RotateCcw className='size-4' aria-hidden='true' />
      )}
      {dictionary.actions.tryAgain}
    </button>
  )
}

export const SwitchAccountButton = ({ tone = 'accessDenied' }) => {
  const router = useRouter()
  const params = useParams()
  const dictionary = useSystemPagesDictionary()
  const lang = getLocale(params?.lang)

  return (
    <button
      type='button'
      onClick={() => router.push(`/${lang}/login`)}
      className={`${actionClassName} cursor-pointer ${pageTones[tone].outline}`}
    >
      <LogOut className='size-4' aria-hidden='true' />
      {dictionary.actions.switchAccount}
    </button>
  )
}
