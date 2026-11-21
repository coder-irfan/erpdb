'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import TimesheetReportPdf from './TimesheetReportPdf'

const TimesheetPrintModal = ({ open, staff, records, period, reportDate, setup, locale, dictionary, onClose }) => {
  if (!records) return null

  return (
    <DirectPdfPrint
      open={open}
      printKey={`${staff?.id || 'all'}-${reportDate || period || 'report'}`}
      onClose={onClose}
      document={
        <TimesheetReportPdf
          staff={staff}
          records={records}
          period={period}
          reportDate={reportDate}
          setup={setup}
          locale={locale}
          dictionary={dictionary}
        />
      }
    />
  )
}

export default TimesheetPrintModal
