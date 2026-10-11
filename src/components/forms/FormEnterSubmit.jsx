'use client'

import { useEffect } from 'react'

const SKIP_SELECTOR = "textarea, [contenteditable='true'], [role='combobox'], [role='listbox'], [role='menu'], [data-enter-submits='false']"
const SUBMIT_SELECTOR = "button[type='submit']:not([disabled]), input[type='submit']:not([disabled])"

const FormEnterSubmit = () => {
  useEffect(() => {
    const submitOnEnter = event => {
      if (
        event.key !== 'Enter' ||
        event.defaultPrevented ||
        event.isComposing ||
        event.shiftKey ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return

      const target = event.target

      if (!(target instanceof HTMLElement) || target.closest(SKIP_SELECTOR)) return

      const input = target.closest('input')

      if (input && ['button', 'submit', 'reset', 'checkbox', 'radio', 'file'].includes(input.type)) return

      const form = target.closest('form')
      const submitter = form?.querySelector(SUBMIT_SELECTOR)

      if (!form || !submitter) return

      event.preventDefault()
      form.requestSubmit(submitter)
    }

    document.addEventListener('keydown', submitOnEnter)

    return () => document.removeEventListener('keydown', submitOnEnter)
  }, [])

  return null
}

export default FormEnterSubmit
