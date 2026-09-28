'use client'

// Compatibility export for callers that still use the original invoice print engine name.
// Invoice output is now exclusively rendered by @react-pdf/renderer.
export { default } from './InvoicePdf'
export { InvoicePdfDownloadLink, InvoicePdfPreview } from './InvoicePdf'
