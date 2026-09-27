'use client'

import { AttendanceReportPdf, AttendanceReportPdfDownloadLink, AttendanceReportPdfPreview } from './AttendanceReportPdf'

export default function ContractExpirationReportPdf(props) {
  return <AttendanceReportPdf {...props} reportType='contracts' />
}

export const ContractExpirationReportPdfPreview = props => (
  <AttendanceReportPdfPreview {...props} reportType='contracts' />
)

export const ContractExpirationReportPdfDownloadLink = props => (
  <AttendanceReportPdfDownloadLink {...props} reportType='contracts' />
)
