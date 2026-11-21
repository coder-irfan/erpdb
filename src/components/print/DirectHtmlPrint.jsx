'use client'

import { useEffect, useRef } from 'react'

const DirectHtmlPrint = ({ open, printKey, onClose, children }) => {
  const printedKey = useRef(null)

  useEffect(() => {
    if (!open) {
      printedKey.current = null

      return undefined
    }

    if (printedKey.current === printKey) return undefined

    let cancelled = false

    const handleAfterPrint = () => {
      if (!cancelled) onClose?.()
    }

    const frame = window.requestAnimationFrame(() => {
      if (cancelled) return

      printedKey.current = printKey
      window.addEventListener('afterprint', handleAfterPrint, { once: true })
      window.print()
    })

    return () => {
      cancelled = true
      window.cancelAnimationFrame(frame)
      window.removeEventListener('afterprint', handleAfterPrint)
    }
  }, [onClose, open, printKey])

  if (!open) return null

  return (
    <div
      className='direct-print-content enterprise-print-root'
      style={{ position: 'fixed', inset: '0 auto auto -100000px', width: '210mm', height: 0, overflow: 'hidden' }}
    >
      {children}
    </div>
  )
}

export default DirectHtmlPrint
