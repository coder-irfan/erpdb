'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import { useParams } from 'next/navigation'

import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import { getSharedDictionary } from '@/data/dictionaries/shared'

const OVERLAY_SELECTOR = '.MuiDialog-root, .MuiDrawer-root'

const getOverlay = target => {
  const overlay = target instanceof Element ? target.closest(OVERLAY_SELECTOR) : null

  return overlay?.hasAttribute('data-local-unsaved-guard') ? null : overlay
}

const isEditableField = target => {
  if (!(target instanceof Element)) return false

  return target.matches('input, textarea, select, [contenteditable="true"]')
}

const serializeOverlayFields = overlay =>
  JSON.stringify(
    [...overlay.querySelectorAll('input, textarea, select, [contenteditable="true"]')].map((field, index) => {
      const key = field.getAttribute('name') || field.id || `${field.tagName}-${index}`
      const type = field.getAttribute('type') || field.tagName

      if (type === 'checkbox' || type === 'radio') return [key, type, field.checked]
      if (type === 'file') return [key, type, [...(field.files || [])].map(file => `${file.name}:${file.size}`)]
      if (field.matches('[contenteditable="true"]')) return [key, 'contenteditable', field.innerHTML]

      return [key, type, field.value]
    })
  )

const isCloseButton = (target, closeLabels) => {
  if (!(target instanceof Element)) return false

  const button = target.closest('button, [role="button"]')

  if (!button) return false
  if (button.hasAttribute('data-unsaved-close')) return true

  // Clear buttons in selects, date pickers and other inputs commonly use the
  // same X icon as a dialog close button. Only regard an icon-only X as a
  // close action when it lives in the overlay header, outside a form field.
  if (
    button.querySelector('i.tabler-x, i[class~="tabler-x"]') &&
    !button.closest('.MuiInputBase-root, .MuiFormControl-root, [role="combobox"]') &&
    Boolean(button.closest('.form-surface-header, .MuiDialogTitle-root, .MuiDrawer-paper'))
  )
    return true

  const label = (button.getAttribute('aria-label') || button.textContent || '').trim()

  return closeLabels.has(label.toLocaleLowerCase())
}

const copyKeyboardEvent = event =>
  new KeyboardEvent('keydown', {
    key: event.key,
    code: event.code,
    bubbles: true,
    cancelable: true
  })

/**
 * Application-wide protection for forms rendered inside MUI dialogs/drawers.
 * Native input/change events mark only the containing overlay as dirty, so
 * programmatic form initialization and untouched overlays remain unaffected.
 */
const UnsavedChangesGuard = ({ children }) => {
  const { lang: locale = 'en' } = useParams()
  const messages = getSharedDictionary(locale).unsavedChanges

  const closeLabels = useMemo(
    () => new Set(messages.closeLabels.map(label => label.toLocaleLowerCase())),
    [messages.closeLabels]
  )

  const [pendingClose, setPendingClose] = useState(null)
  const dirtyOverlaysRef = useRef(new Set())
  const overlayBaselinesRef = useRef(new WeakMap())
  const bypassOverlayRef = useRef(null)
  const confirmationOpenRef = useRef(false)
  const pendingOverlayRef = useRef(null)

  useEffect(() => {
    const dirtyOverlays = dirtyOverlaysRef.current

    const rememberBaseline = event => {
      const overlay = getOverlay(event.target)

      if (!overlay || overlay.hasAttribute('data-unsaved-confirmation')) return

      if (!overlayBaselinesRef.current.has(overlay)) {
        overlayBaselinesRef.current.set(overlay, serializeOverlayFields(overlay))
      }
    }

    const markDirty = event => {
      if (!isEditableField(event.target)) return

      const overlay = getOverlay(event.target)

      if (!overlay || overlay.hasAttribute('data-unsaved-confirmation')) return

      const baseline = overlayBaselinesRef.current.get(overlay)

      if (baseline == null || baseline !== serializeOverlayFields(overlay)) dirtyOverlays.add(overlay)
      else dirtyOverlays.delete(overlay)
    }

    const clearResetForm = event => {
      const overlay = getOverlay(event.target)

      if (!overlay) return
      if (bypassOverlayRef.current === overlay) return

      dirtyOverlays.delete(overlay)
      window.setTimeout(() => {
        if (overlay.isConnected) overlayBaselinesRef.current.set(overlay, serializeOverlayFields(overlay))
      }, 0)
    }

    const blockEvent = event => {
      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation?.()
    }

    const requestClose = (event, overlay, continueClose) => {
      if (bypassOverlayRef.current === overlay) {
        bypassOverlayRef.current = null
        dirtyOverlays.delete(overlay)

        return false
      }

      // Only user input/change events make an overlay dirty. Comparing the DOM
      // again here also catches delayed form initialization and async option
      // hydration, which produces a false warning in untouched forms.
      if (!overlay || !dirtyOverlays.has(overlay)) return false

      blockEvent(event)
      confirmationOpenRef.current = true
      pendingOverlayRef.current = overlay
      setPendingClose({ overlay, continueClose })

      return true
    }

    const interceptClick = event => {
      const overlay = getOverlay(event.target)

      if (!overlay || overlay.hasAttribute('data-unsaved-confirmation')) return

      const isBackdrop = event.target.classList?.contains('MuiBackdrop-root')

      if (!isBackdrop && !isCloseButton(event.target, closeLabels)) return

      requestClose(event, overlay, () => {
        const button = event.target.closest('button, [role="button"]')

        if (button) button.click()
        else event.target.click()
      })
    }

    const interceptEscape = event => {
      if (event.key !== 'Escape') return
      if (confirmationOpenRef.current) return

      const overlays = [...document.querySelectorAll(OVERLAY_SELECTOR)]

      const overlay = overlays
        .reverse()
        .find(candidate => !candidate.hasAttribute('data-local-unsaved-guard') && dirtyOverlays.has(candidate))

      if (!overlay || overlay.hasAttribute('data-unsaved-confirmation')) return

      const target = event.target

      requestClose(event, overlay, () => target.dispatchEvent(copyKeyboardEvent(event)))
    }

    const warnBeforeUnload = event => {
      if (!dirtyOverlays.size) return

      event.preventDefault()
      event.returnValue = ''
    }

    const cleanupClosedOverlays = () => {
      dirtyOverlays.forEach(overlay => {
        const hiddenAndNotConfirming =
          overlay.getAttribute('aria-hidden') === 'true' && overlay !== pendingOverlayRef.current

        if (!overlay.isConnected || hiddenAndNotConfirming) dirtyOverlays.delete(overlay)
      })
    }

    const observer = new MutationObserver(cleanupClosedOverlays)

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-hidden']
    })
    document.addEventListener('input', markDirty, true)
    document.addEventListener('change', markDirty, true)
    document.addEventListener('beforeinput', rememberBaseline, true)
    document.addEventListener('focusin', rememberBaseline, true)
    document.addEventListener('pointerdown', rememberBaseline, true)
    document.addEventListener('reset', clearResetForm, true)
    document.addEventListener('click', interceptClick, true)
    document.addEventListener('keydown', interceptEscape, true)
    window.addEventListener('beforeunload', warnBeforeUnload)

    return () => {
      observer.disconnect()
      document.removeEventListener('input', markDirty, true)
      document.removeEventListener('change', markDirty, true)
      document.removeEventListener('beforeinput', rememberBaseline, true)
      document.removeEventListener('focusin', rememberBaseline, true)
      document.removeEventListener('pointerdown', rememberBaseline, true)
      document.removeEventListener('reset', clearResetForm, true)
      document.removeEventListener('click', interceptClick, true)
      document.removeEventListener('keydown', interceptEscape, true)
      window.removeEventListener('beforeunload', warnBeforeUnload)
    }
  }, [closeLabels])

  const discard = () => {
    const request = pendingClose

    if (!request) return

    bypassOverlayRef.current = request.overlay
    request.overlay.querySelectorAll('form').forEach(form => form.reset())
    dirtyOverlaysRef.current.delete(request.overlay)
    overlayBaselinesRef.current.delete(request.overlay)
    confirmationOpenRef.current = false
    pendingOverlayRef.current = null
    setPendingClose(null)
    window.setTimeout(request.continueClose, 0)
  }

  return (
    <>
      {children}
      <div data-unsaved-confirmation='true'>
        <ConfirmationDeleteModal
          open={Boolean(pendingClose)}
          title={messages.title}
          description={messages.description}
          confirmText={messages.discard}
          cancelText={messages.keepEditing}
          onConfirm={discard}
          onClose={() => {
            confirmationOpenRef.current = false
            pendingOverlayRef.current = null
            setPendingClose(null)
          }}
        />
      </div>
    </>
  )
}

export default UnsavedChangesGuard
