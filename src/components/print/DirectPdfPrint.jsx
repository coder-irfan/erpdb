'use client'

import { useEffect, useRef } from 'react'

import { pdf } from '@react-pdf/renderer'

const DirectPdfPrint = ({ open, document: pdfDocument, printKey, onClose }) => {
  const printedKey = useRef(null)

  useEffect(() => {
    if (!open) {
      printedKey.current = null

      return undefined
    }

    if (!pdfDocument || printedKey.current === printKey) return undefined

    let cancelled = false
    let objectUrl
    const frame = window.document.createElement('iframe')

    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden;pointer-events:none;'
    window.document.body.appendChild(frame)

    const cleanup = () => {
      window.setTimeout(() => {
        if (frame.parentNode) frame.remove()
        if (objectUrl) URL.revokeObjectURL(objectUrl)
      }, 0)
    }

    const printDocument = async () => {
      const blob = await pdf(pdfDocument).toBlob()

      if (cancelled) return

      objectUrl = URL.createObjectURL(blob)

      frame.onload = () => {
        if (cancelled) return

        printedKey.current = printKey
        frame.contentWindow?.addEventListener(
          'afterprint',
          () => {
            cleanup()
            onClose?.()
          },
          { once: true }
        )

        frame.contentWindow?.focus()
        frame.contentWindow?.print()
      }

      frame.src = objectUrl
    }

    printDocument().catch(cleanup)

    return () => {
      cancelled = true
      cleanup()
    }
  }, [onClose, open, pdfDocument, printKey])

  return null
}

export default DirectPdfPrint
