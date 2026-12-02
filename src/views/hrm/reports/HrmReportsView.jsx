'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import MenuItem from '@mui/material/MenuItem'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import { getStaffById, updateStaffStatus } from '@/actions/hrm/staff'
import UserAvatar from '@/components/common/UserAvatar'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'
import NativeDateTimeInput from '@/components/inputs/NativeDateTimeInput'
import PhoneNumber from '@/components/common/PhoneNumber'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { useCurrency } from '@/contexts/CurrencyContext'
import { toFiniteNumber } from '@/utils/formatCurrency'
import { formatStatusLabel } from '@/utils/formatStatusLabel'
import { EMPTY_TABLE_CELL } from '@/libs/tableCell'
import ContractFormDrawer from '@/views/contracts/ContractFormDrawer'
import PayrollReportPdfModal from '@/views/finance/reports/PayrollReportPdfModal'

import ReportStatsCards from '@/components/reports/ReportStatsCards'
import ReportTrendChart from './ReportTrendChart'
import AttendanceReportPdfModal from './AttendanceReportPdfModal'
import ContractExpirationReportPdfModal from './ContractExpirationReportPdfModal'
import LeaveBalanceReportPdfModal from './LeaveBalanceReportPdfModal'

import tableStyles from '@core/styles/table.module.css'

const REPORT_TYPES = ['payroll', 'attendance', 'leaves', 'contracts']
const PAYROLL_STATUS_COLORS = { PAID: 'success', FINALIZED: 'info', PENDING: 'warning', DRAFT: 'secondary' }
const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }
const EMPTY_REPORT = { summary: {}, trend: [], rows: [], staff: [] }
const REPORT_BASE_CURRENCY = 'AFN'

const normalizeReport = report => ({
  ...EMPTY_REPORT,
  ...(report && typeof report === 'object' ? report : {}),
  summary: report?.summary && typeof report.summary === 'object' ? report.summary : {},
  trend: Array.isArray(report?.trend) ? report.trend : [],
  rows: Array.isArray(report?.rows) ? report.rows : [],
  staff: Array.isArray(report?.staff) ? report.staff : []
})

const toInputDate = date => date.toISOString().slice(0, 10)

const getPresetRange = preset => {
  const now = new Date()
  const year = now.getUTCFullYear()
  const month = now.getUTCMonth()

  if (preset === 'last_quarter') {
    return {
      start: toInputDate(new Date(Date.UTC(year, month - 3, 1))),
      end: toInputDate(new Date(Date.UTC(year, month, 0)))
    }
  }

  if (preset === 'year_to_date') {
    return { start: `${year}-01-01`, end: toInputDate(now) }
  }

  return {
    start: toInputDate(new Date(Date.UTC(year, month, 1))),
    end: toInputDate(new Date(Date.UTC(year, month + 1, 0)))
  }
}

const escapeCsv = value => `"${String(value ?? '').replaceAll('"', '""')}"`

const HrmReportsView = ({
  locale,
  dictionary,
  contractDictionary,
  setup,
  generatedAt,
  contractFormOptions,
  canManageContracts,
  canArchiveStaff,
  canExportCsv,
  canPrint
}) => {
  const initialRange = getPresetRange('this_month')
  const [reportType, setReportType] = useState('payroll')
  const [datePreset, setDatePreset] = useState('this_month')
  const [startDate, setStartDate] = useState(initialRange.start)
  const [endDate, setEndDate] = useState(initialRange.end)
  const [staffId, setStaffId] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [data, setData] = useState(EMPTY_REPORT)
  const [staffOptions, setStaffOptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [dataVersion, setDataVersion] = useState(0)
  const [renewalValues, setRenewalValues] = useState(null)
  const [renewalFormOptions, setRenewalFormOptions] = useState(contractFormOptions)
  const [renewalLoading, setRenewalLoading] = useState(false)
  const [terminationTarget, setTerminationTarget] = useState(null)
  const [terminationDate, setTerminationDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [terminationReason, setTerminationReason] = useState('')
  const [actionBusy, setActionBusy] = useState(false)
  const [attendancePdfOpen, setAttendancePdfOpen] = useState(false)
  const [attendancePdfGeneratedAt, setAttendancePdfGeneratedAt] = useState(null)
  const [leaveBalancePdfOpen, setLeaveBalancePdfOpen] = useState(false)
  const [leaveBalancePdfGeneratedAt, setLeaveBalancePdfGeneratedAt] = useState(null)
  const [contractExpirationPdfOpen, setContractExpirationPdfOpen] = useState(false)
  const [contractExpirationPdfGeneratedAt, setContractExpirationPdfGeneratedAt] = useState(null)
  const [payrollPdfOpen, setPayrollPdfOpen] = useState(false)
  const [payrollPdfGeneratedAt, setPayrollPdfGeneratedAt] = useState(null)
  const requestIdRef = useRef(0)
  const { formatCurrency } = useCurrency()

  const activeContractStatusId = useMemo(
    () => (contractFormOptions.options?.CONTRACT_STATUS || []).find(status => status.value === 'ACTIVE')?.id || '',
    [contractFormOptions.options?.CONTRACT_STATUS]
  )

  const formatDate = useCallback(
    value =>
      value
        ? new Intl.DateTimeFormat(localeMap[locale] || localeMap.en, {
            dateStyle: 'medium',
            timeZone: 'UTC'
          }).format(new Date(value))
        : EMPTY_TABLE_CELL,
    [locale]
  )

  const formatMonth = useCallback(
    period =>
      new Intl.DateTimeFormat(localeMap[locale] || localeMap.en, {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC'
      }).format(new Date(`${period}-01T00:00:00.000Z`)),
    [locale]
  )

  const formatDateTime = useCallback(
    value =>
      new Intl.DateTimeFormat(localeMap[locale] || localeMap.en, {
        dateStyle: 'medium',
        timeStyle: 'short'
      }).format(new Date(value)),
    [locale]
  )

  const currency = useCallback(
    value => formatCurrency(toFiniteNumber(value), locale, REPORT_BASE_CURRENCY),
    [formatCurrency, locale]
  )

  const loadReport = useCallback(async () => {
    if (!startDate || !endDate || startDate > endDate) {
      toast.error(dictionary.messages.invalidDates)

      return
    }

    const requestId = requestIdRef.current + 1

    requestIdRef.current = requestId
    setLoading(true)
    setLoadError('')
    setData(EMPTY_REPORT)

    try {
      const params = new URLSearchParams({
        report_type: reportType,
        start_date: startDate,
        end_date: endDate,
        locale
      })

      if (staffId) params.set('staff_id', staffId)

      const response = await fetch(`/api/hrm/reports?${params.toString()}`, { cache: 'no-store' })
      const result = await response.json()

      if (requestId !== requestIdRef.current) return

      if (!response.ok || !result.success) {
        const error = result.error || dictionary.messages.loadFailed

        setLoadError(error)
        toast.error(error)

        return
      }

      const report = normalizeReport(result.data)

      setData(report)
      setStaffOptions(report.staff)
      setDataVersion(version => version + 1)
    } catch {
      if (requestId === requestIdRef.current) {
        setLoadError(dictionary.messages.loadFailed)
        toast.error(dictionary.messages.loadFailed)
      }
    } finally {
      if (requestId === requestIdRef.current) setLoading(false)
    }
  }, [
    dictionary.messages.invalidDates,
    dictionary.messages.loadFailed,
    endDate,
    locale,
    reportType,
    staffId,
    startDate
  ])

  useEffect(() => {
    loadReport()
  }, [loadReport])

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const changePreset = value => {
    setDatePreset(value)
    setPage(0)

    if (value !== 'custom') {
      const range = getPresetRange(value)

      setStartDate(range.start)
      setEndDate(range.end)
    }
  }

  const rows = useMemo(() => {
    const sourceRows = data.rows || []
    const query = search.toLocaleLowerCase(locale)

    if (!query) return sourceRows

    return sourceRows.filter(row =>
      Object.values(row).some(value => typeof value === 'string' && value.toLocaleLowerCase(locale).includes(query))
    )
  }, [data.rows, locale, search])

  const paginatedRows = rows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
  const selectedStaff = staffOptions.find(staff => staff.id === staffId)
  const activeReport = dictionary.tabs[reportType]

  const handlePrint = () => {
    if (reportType === 'payroll') {
      setPayrollPdfGeneratedAt(new Date().toISOString())
      setPayrollPdfOpen(true)

      return
    }

    if (reportType === 'attendance') {
      setAttendancePdfGeneratedAt(new Date().toISOString())
      setAttendancePdfOpen(true)

      return
    }

    if (reportType === 'leaves') {
      setLeaveBalancePdfGeneratedAt(new Date().toISOString())
      setLeaveBalancePdfOpen(true)

      return
    }

    if (reportType === 'contracts') {
      setContractExpirationPdfGeneratedAt(new Date().toISOString())
      setContractExpirationPdfOpen(true)

      return
    }
  }

  useEffect(() => {
    if (page > 0 && page * rowsPerPage >= rows.length) setPage(0)
  }, [page, rows.length, rowsPerPage])

  const expirationLabel = useCallback(
    row =>
      row.days_remaining < 0
        ? dictionary.common.daysOverdue.replace('{count}', String(row.expiration_days))
        : dictionary.common.daysRemaining.replace('{count}', String(row.expiration_days)),
    [dictionary.common.daysOverdue, dictionary.common.daysRemaining]
  )

  const openRenewal = async row => {
    setRenewalLoading(true)

    let staff

    try {
      const result = await getStaffById(row.staff_id, { locale })

      if (!result.success) {
        toast.error(result.error || dictionary.messages.loadFailed)

        return
      }

      staff = result.data
      setRenewalFormOptions(current => ({
        ...current,
        staff: [...current.staff.filter(item => item.id !== staff.id), staff]
      }))
    } catch {
      toast.error(dictionary.messages.loadFailed)

      return
    } finally {
      setRenewalLoading(false)
    }

    const nextStart = new Date(row.end_date)

    nextStart.setUTCDate(nextStart.getUTCDate() + 1)

    setRenewalValues({
      previous_contract_id: row.id,
      staff_id: row.staff_id,
      contract_type_id: row.contract_type_id,
      template_id: row.template_id,
      contract_duration: row.duration_id,
      start_date: toInputDate(nextStart),
      end_date: '',
      status_id: activeContractStatusId,
      probation_days: row.probation_days,
      notice_period_days: row.notice_period_days
    })
  }

  const terminateStaff = async () => {
    if (!terminationTarget) return

    setActionBusy(true)

    try {
      const result = await updateStaffStatus(terminationTarget.staff_id, 'INACTIVE', {
        locale,
        termination_date: terminationDate,
        termination_reason: terminationReason
      })

      if (!result.success) {
        toast.error(result.error || dictionary.messages.actionFailed)

        return
      }

      toast.success(dictionary.messages.staffTerminated)
      setTerminationTarget(null)
      setTerminationReason('')
      await loadReport()
    } catch {
      toast.error(dictionary.messages.actionFailed)
    } finally {
      setActionBusy(false)
    }
  }

  const stats = useMemo(() => {
    const summary = data.summary || {}

    if (reportType === 'payroll') {
      return [
        { label: dictionary.kpis.baseSalary, value: currency(summary.total_base_salary), icon: 'tabler-wallet' },
        { label: dictionary.kpis.allowances, value: currency(summary.total_allowances), icon: 'tabler-circle-plus' },
        { label: dictionary.kpis.deductions, value: currency(summary.total_deductions), icon: 'tabler-circle-minus' },
        { label: dictionary.kpis.paidCash, value: currency(summary.total_paid_cash), icon: 'tabler-cash-banknote' },
        {
          label: dictionary.kpis.pendingLiability,
          value: currency(summary.total_pending_liability),
          icon: 'tabler-clock-dollar'
        }
      ]
    }

    if (reportType === 'attendance') {
      return [
        { label: dictionary.kpis.workingDays, value: summary.total_working_days || 0, icon: 'tabler-calendar-stats' },
        { label: dictionary.kpis.presenceRate, value: `${summary.presence_rate || 0}%`, icon: 'tabler-chart-donut' },
        {
          label: dictionary.kpis.hoursLogged,
          value: Number(summary.total_hours_logged || 0).toLocaleString(),
          icon: 'tabler-clock-hour-4'
        },
        { label: dictionary.kpis.absences, value: summary.total_absences || 0, icon: 'tabler-user-off' }
      ]
    }

    if (reportType === 'leaves') {
      return [
        {
          label: dictionary.kpis.approvedLeaveDays,
          value: summary.total_leaves_taken || 0,
          icon: 'tabler-calendar-check'
        },
        {
          label: dictionary.kpis.pendingRequests,
          value: summary.pending_requests_count || 0,
          icon: 'tabler-hourglass'
        },
        { label: dictionary.kpis.leaveTypesUsed, value: summary.leave_types_used || 0, icon: 'tabler-category' },
        {
          label: dictionary.kpis.rejectedRequests,
          value: summary.rejected_requests_count || 0,
          icon: 'tabler-calendar-x'
        }
      ]
    }

    return [
      { label: dictionary.kpis.activeContracts, value: summary.active_contracts_count || 0, icon: 'tabler-file-check' },
      { label: dictionary.kpis.expiring30, value: summary.expiring_30_days || 0, icon: 'tabler-calendar-exclamation' },
      { label: dictionary.kpis.expiring90, value: summary.expiring_60_90_days || 0, icon: 'tabler-calendar-time' },
      {
        label: dictionary.kpis.endingInSelectedRange,
        value: summary.ending_in_selected_range || 0,
        icon: 'tabler-calendar-check'
      }
    ]
  }, [currency, data.summary, dictionary.kpis, reportType])

  const chart = useMemo(() => {
    if (reportType === 'payroll') {
      return {
        type: 'line',
        categories: data.trend.map(item => formatMonth(item.period)),
        series: [
          { name: dictionary.chart.paidCash, data: data.trend.map(item => item.paid_cash) },
          { name: dictionary.chart.pendingLiability, data: data.trend.map(item => item.pending_liability) }
        ],
        formatter: currency
      }
    }

    if (reportType === 'attendance') {
      return {
        type: 'bar',
        categories: data.trend.map(item => formatMonth(item.period)),
        series: [
          { name: dictionary.status.PRESENT, data: data.trend.map(item => item.present) },
          { name: dictionary.status.ABSENT, data: data.trend.map(item => item.absent) },
          { name: dictionary.status.LEAVE, data: data.trend.map(item => item.leave) }
        ]
      }
    }

    if (reportType === 'leaves') {
      return {
        type: 'bar',
        categories: data.trend.map(item => item.name),
        series: [{ name: dictionary.chart.approvedDays, data: data.trend.map(item => item.value) }]
      }
    }

    return {
      type: 'bar',
      categories: data.trend.map(item => formatMonth(item.period)),
      series: [
        { name: dictionary.chart.expirations, data: data.trend.map(item => item.expirations) },
        { name: dictionary.chart.contractStarts, data: data.trend.map(item => item.starts) }
      ]
    }
  }, [currency, data.trend, dictionary.chart, dictionary.status, formatMonth, reportType])

  const secondaryChart = useMemo(() => {
    if (reportType === 'payroll') {
      return {
        type: 'bar',
        categories: data.trend.map(item => formatMonth(item.period)),
        series: [
          { name: dictionary.table.baseSalary, data: data.trend.map(item => item.base_salary) },
          { name: dictionary.table.allowances, data: data.trend.map(item => item.allowances) },
          { name: dictionary.table.deductions, data: data.trend.map(item => item.deductions) }
        ],
        formatter: currency
      }
    }

    if (reportType === 'attendance') {
      return {
        type: 'line',
        categories: data.trend.map(item => formatMonth(item.period)),
        series: [{ name: dictionary.table.hours, data: data.trend.map(item => item.hours) }]
      }
    }

    if (reportType === 'leaves') {
      const rowsWithLeave = data.rows.filter(row => toFiniteNumber(row.approved_days) > 0).slice(0, 10)

      return {
        type: 'bar',
        categories: rowsWithLeave.map(row => row.staff_name),
        series: [{ name: dictionary.chart.approvedDays, data: rowsWithLeave.map(row => row.approved_days) }]
      }
    }

    const urgency = data.rows.reduce((counts, row) => {
      const status = row.renewal_status || 'UPCOMING'

      counts.set(status, (counts.get(status) || 0) + 1)

      return counts
    }, new Map())

    return {
      type: 'bar',
      categories: [...urgency.keys()].map(status => dictionary.status[status] || status),
      series: [{ name: dictionary.chart.expirations, data: [...urgency.values()] }]
    }
  }, [currency, data.rows, data.trend, dictionary.chart, dictionary.status, dictionary.table, formatMonth, reportType])

  const csvDefinition = useMemo(() => {
    if (reportType === 'payroll') {
      return {
        headers: [
          dictionary.table.staff,
          dictionary.table.period,
          dictionary.table.position,
          dictionary.table.baseSalary,
          dictionary.table.allowances,
          dictionary.table.deductions,
          dictionary.table.netPayout,
          dictionary.table.status,
          dictionary.table.paymentMethod
        ],
        values: row => [
          formatMonth(row.period),
          row.staff_name,
          row.position,
          row.base_salary,
          row.allowances,
          row.deductions,
          row.net_payout,
          formatStatusLabel(row.status, dictionary.status[row.status] || row.status_label),
          row.payment_method || ''
        ]
      }
    }

    if (reportType === 'attendance') {
      return {
        headers: [
          dictionary.table.staff,
          dictionary.table.position,
          dictionary.table.present,
          dictionary.table.absent,
          dictionary.table.leave,
          dictionary.table.hours,
          dictionary.table.presenceRate
        ],
        values: row => [
          row.staff_name,
          row.position,
          row.present,
          row.absent,
          row.leave,
          row.total_hours,
          `${row.presence_rate}%`
        ]
      }
    }

    if (reportType === 'leaves') {
      return {
        headers: [
          dictionary.table.staff,
          dictionary.table.position,
          dictionary.table.approvedDays,
          dictionary.table.pending,
          dictionary.table.leaveBreakdown
        ],
        values: row => [
          row.staff_name,
          row.position,
          row.approved_days,
          row.pending_requests,
          row.leave_types.map(item => `${item.name}: ${item.days}`).join('; ')
        ]
      }
    }

    return {
      headers: [
        dictionary.table.contractNumber,
        dictionary.table.staff,
        dictionary.table.position,
        dictionary.table.contractType,
        dictionary.table.endDate,
        dictionary.table.daysRemaining,
        dictionary.table.renewalStatus
      ],
      values: row => [
        row.contract_number,
        row.staff_name,
        row.position,
        row.contract_type,
        formatDate(row.end_date),
        expirationLabel(row),
        dictionary.status[row.renewal_status]
      ]
    }
  }, [dictionary, expirationLabel, formatDate, formatMonth, reportType])

  const exportCsv = () => {
    const content = [
      csvDefinition.headers.map(escapeCsv).join(','),
      ...rows.map(row => csvDefinition.values(row).map(escapeCsv).join(','))
    ].join('\r\n')

    const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = `${reportType}_report_${startDate}_${endDate}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    toast.success(dictionary.messages.csvReady)
  }

  const staffCell = row => (
    <div className='flex min-is-[210px] items-center gap-3'>
      <UserAvatar user={{ name: row.staff_name, profile_image: row.profile_image }} size={40} />
      <div className='flex min-is-0 flex-col'>
        <Typography className='font-medium' color='text.primary'>
          {row.staff_name}
        </Typography>
        <Typography variant='body2' color='text.secondary'>
          {row.position}
        </Typography>
      </div>
    </div>
  )

  const payrollAmount = (row, amountKey) => (
    <Typography className='whitespace-nowrap font-medium'>
      {formatCurrency(row[amountKey], locale, REPORT_BASE_CURRENCY)}
    </Typography>
  )

  const contractActions = row => {
    if (!canManageContracts && !canArchiveStaff) return null

    if (!row.is_current_contract) return null

    const canRenew = row.status === 'ACTIVE'
    const canTerminate = row.staff_status === 'ACTIVE' && row.status === 'ACTIVE'

    return (
      <div className='flex flex-wrap justify-end gap-1' data-row-action>
        {canManageContracts && canRenew && (
          <Button
            size='small'
            variant='tonal'
            disabled={renewalLoading}
            startIcon={<i className='tabler-refresh' />}
            onClick={() => openRenewal(row)}
          >
            {dictionary.actions.renewContract}
          </Button>
        )}
        {canArchiveStaff && canTerminate && (
          <Button
            size='small'
            variant='text'
            color='error'
            disabled={actionBusy}
            startIcon={<i className='tabler-user-off' />}
            onClick={() => {
              setTerminationDate(new Date().toISOString().slice(0, 10))
              setTerminationReason('')
              setTerminationTarget(row)
            }}
          >
            {dictionary.actions.terminate}
          </Button>
        )}
      </div>
    )
  }

  const renderMobilePrimary = row => {
    if (reportType === 'contracts') {
      return (
        <div className='min-is-0'>
          <Typography className='truncate font-mono font-semibold' color='primary.main'>
            {row.contract_number}
          </Typography>
          <Typography variant='body2' color='text.secondary' className='truncate'>
            {row.staff_name}
          </Typography>
        </div>
      )
    }

    return (
      <div className='flex min-is-0 items-center gap-3'>
        <UserAvatar user={{ name: row.staff_name, profile_image: row.profile_image }} size={40} />
        <div className='min-is-0'>
          <Typography className='truncate font-medium' color='text.primary'>
            {row.staff_name}
          </Typography>
          <Typography variant='body2' color='text.secondary' className='truncate'>
            {row.position}
          </Typography>
        </div>
      </div>
    )
  }

  const renderMobileStatus = row => {
    if (reportType === 'payroll') {
      return (
        <Chip
          size='small'
          variant='tonal'
          color={PAYROLL_STATUS_COLORS[row.status] || 'default'}
          label={formatStatusLabel(row.status, dictionary.status[row.status] || row.status_label)}
        />
      )
    }

    if (reportType === 'attendance') {
      return (
        <Chip
          size='small'
          variant='tonal'
          color={row.presence_rate >= 80 ? 'success' : row.presence_rate >= 60 ? 'warning' : 'error'}
          label={`${row.presence_rate}%`}
        />
      )
    }

    if (reportType === 'leaves') {
      return (
        <Chip
          size='small'
          variant='tonal'
          color='warning'
          label={`${dictionary.table.pending}: ${row.pending_requests}`}
        />
      )
    }

    return (
      <Chip
        size='small'
        variant='tonal'
        color={row.renewal_status === 'EXPIRED' ? 'error' : row.renewal_status === 'DUE_SOON' ? 'warning' : 'info'}
        label={expirationLabel(row)}
      />
    )
  }

  const getMobileMetadata = () => {
    if (reportType === 'payroll') {
      return [
        { id: 'period', label: dictionary.table.period, render: row => formatMonth(row.period) },
        {
          id: 'base',
          label: dictionary.table.baseSalary,
          render: row => payrollAmount(row, 'base_salary')
        },
        {
          id: 'allowances',
          label: dictionary.table.allowances,
          render: row => payrollAmount(row, 'allowances')
        },
        {
          id: 'deductions',
          label: dictionary.table.deductions,
          render: row => payrollAmount(row, 'deductions')
        },
        {
          id: 'net',
          label: dictionary.table.netPayout,
          render: row => payrollAmount(row, 'net_payout')
        }
      ]
    }

    if (reportType === 'attendance') {
      return [
        { id: 'present', label: dictionary.table.present, render: row => row.present },
        { id: 'absent', label: dictionary.table.absent, render: row => row.absent },
        { id: 'leave', label: dictionary.table.leave, render: row => row.leave },
        { id: 'hours', label: dictionary.table.hours, render: row => row.total_hours }
      ]
    }

    if (reportType === 'leaves') {
      return [
        { id: 'approved', label: dictionary.table.approvedDays, render: row => row.approved_days },
        {
          id: 'breakdown',
          label: dictionary.table.leaveBreakdown,
          render: row =>
            row.leave_types.length
              ? row.leave_types.map(item => `${item.name}: ${item.days}`).join(', ')
              : EMPTY_TABLE_CELL
        }
      ]
    }

    return [
      { id: 'type', label: dictionary.table.contractType, render: row => row.contract_type },
      { id: 'end-date', label: dictionary.table.endDate, render: row => formatDate(row.end_date) },
      { id: 'days', label: dictionary.table.daysRemaining, render: expirationLabel }
    ]
  }

  const renderTable = () => {
    if (reportType === 'payroll') {
      return (
        <table className={tableStyles.table}>
          <thead>
            <tr>
              <th>{dictionary.table.staff}</th>
              <th>{dictionary.table.period}</th>
              <th className='text-end'>{dictionary.table.baseSalary}</th>
              <th className='text-end'>{dictionary.table.allowances}</th>
              <th className='text-end'>{dictionary.table.deductions}</th>
              <th className='text-end'>{dictionary.table.netPayout}</th>
              <th>{dictionary.table.status}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableSkeletonRows columns={7} />
            ) : paginatedRows.length === 0 ? (
              <TableEmptyStateRow
                colSpan={7}
                icon='tabler-report-money'
                title={dictionary.empty.title}
                description={dictionary.empty.description}
              />
            ) : (
              paginatedRows.map(row => (
                <tr key={row.id}>
                  <td>{staffCell(row)}</td>
                  <td>{formatMonth(row.period)}</td>
                  <td className='text-end'>{payrollAmount(row, 'base_salary')}</td>
                  <td className='text-end'>{payrollAmount(row, 'allowances')}</td>
                  <td className='text-end text-warning'>{payrollAmount(row, 'deductions')}</td>
                  <td className='text-end text-success'>{payrollAmount(row, 'net_payout')}</td>
                  <td>
                    <Chip
                      size='small'
                      variant='tonal'
                      color={PAYROLL_STATUS_COLORS[row.status] || 'default'}
                      label={formatStatusLabel(row.status, dictionary.status[row.status] || row.status_label)}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )
    }

    if (reportType === 'attendance') {
      return (
        <table className={tableStyles.table}>
          <thead>
            <tr>
              <th>{dictionary.table.staff}</th>
              <th className='text-end'>{dictionary.table.present}</th>
              <th className='text-end'>{dictionary.table.absent}</th>
              <th className='text-end'>{dictionary.table.leave}</th>
              <th className='text-end'>{dictionary.table.hours}</th>
              <th className='text-end'>{dictionary.table.presenceRate}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableSkeletonRows columns={6} />
            ) : paginatedRows.length === 0 ? (
              <TableEmptyStateRow
                colSpan={6}
                icon='tabler-calendar-stats'
                title={dictionary.empty.title}
                description={dictionary.empty.description}
              />
            ) : (
              paginatedRows.map(row => (
                <tr key={row.id}>
                  <td>{staffCell(row)}</td>
                  <td className='text-end text-success'>{row.present}</td>
                  <td className='text-end text-error'>{row.absent}</td>
                  <td className='text-end text-info'>{row.leave}</td>
                  <td className='text-end'>{row.total_hours}</td>
                  <td className='text-end'>
                    <Chip
                      size='small'
                      variant='tonal'
                      color={row.presence_rate >= 80 ? 'success' : row.presence_rate >= 60 ? 'warning' : 'error'}
                      label={`${row.presence_rate}%`}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )
    }

    if (reportType === 'leaves') {
      return (
        <table className={tableStyles.table}>
          <thead>
            <tr>
              <th>{dictionary.table.staff}</th>
              <th className='text-end'>{dictionary.table.approvedDays}</th>
              <th className='text-end'>{dictionary.table.pending}</th>
              <th>{dictionary.table.leaveBreakdown}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableSkeletonRows columns={4} />
            ) : paginatedRows.length === 0 ? (
              <TableEmptyStateRow
                colSpan={4}
                icon='tabler-calendar-off'
                title={dictionary.empty.title}
                description={dictionary.empty.description}
              />
            ) : (
              paginatedRows.map(row => (
                <tr key={row.id}>
                  <td>{staffCell(row)}</td>
                  <td className='text-end font-semibold'>{row.approved_days}</td>
                  <td className='text-end'>{row.pending_requests}</td>
                  <td>
                    <div className='flex min-is-[220px] flex-wrap gap-1'>
                      {row.leave_types.length
                        ? row.leave_types.map(item => (
                            <Chip key={item.name} size='small' variant='tonal' label={`${item.name}: ${item.days}`} />
                          ))
                        : EMPTY_TABLE_CELL}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )
    }

    return (
      <table className={tableStyles.table}>
        <thead>
          <tr>
            <th>{dictionary.table.contractNumber}</th>
            <th>{dictionary.table.staff}</th>
            <th>{dictionary.table.contractType}</th>
            <th>{dictionary.table.endDate}</th>
            <th className='text-end'>{dictionary.table.daysRemaining}</th>
            <th>{dictionary.table.renewalStatus}</th>
            {(canManageContracts || canArchiveStaff) && <th className='text-end'>{dictionary.table.actions}</th>}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <TableSkeletonRows columns={canManageContracts || canArchiveStaff ? 7 : 6} />
          ) : paginatedRows.length === 0 ? (
            <TableEmptyStateRow
              colSpan={canManageContracts || canArchiveStaff ? 7 : 6}
              icon='tabler-file-time'
              title={dictionary.empty.title}
              description={dictionary.empty.description}
            />
          ) : (
            paginatedRows.map(row => (
              <tr key={row.id}>
                <td>
                  <div className='flex min-is-[150px] items-center gap-3'>
                    <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
                      <i className='tabler-file-description' />
                    </span>
                    <span className='font-mono font-semibold text-primary'>{row.contract_number}</span>
                  </div>
                </td>
                <td>{staffCell(row)}</td>
                <td>{row.contract_type}</td>
                <td>{formatDate(row.end_date)}</td>
                <td className='text-end'>
                  <Chip
                    size='small'
                    variant='tonal'
                    color={
                      row.renewal_status === 'EXPIRED'
                        ? 'error'
                        : row.renewal_status === 'DUE_SOON'
                          ? 'warning'
                          : 'info'
                    }
                    label={expirationLabel(row)}
                  />
                </td>
                <td>
                  <Chip
                    size='small'
                    variant='tonal'
                    color={
                      row.renewal_status === 'EXPIRED'
                        ? 'error'
                        : row.renewal_status === 'DUE_SOON'
                          ? 'warning'
                          : 'info'
                    }
                    label={formatStatusLabel(row.renewal_status, dictionary.status[row.renewal_status])}
                  />
                </td>
                {(canManageContracts || canArchiveStaff) && <td className='text-end'>{contractActions(row)}</td>}
              </tr>
            ))
          )}
        </tbody>
      </table>
    )
  }

  return (
    <div className='hrm-report-print flex flex-col gap-6'>
      <div className='report-print-header hidden border-b-2 border-black pb-5 text-black'>
        <div className='flex items-start justify-between gap-6'>
          <div>
            {setup.company_logo ? (
              <img src={setup.company_logo} alt={setup.company_name} className='max-h-16 max-w-44 object-contain' />
            ) : null}
          </div>
          <div className='text-end'>
            <Typography className='text-xl font-bold text-black'>{setup.company_name}</Typography>
            <Typography className='whitespace-pre-line text-sm text-black'>{setup.company_address}</Typography>
            <Typography className='text-sm text-black'>
              {setup.company_phone && <PhoneNumber value={setup.company_phone} withActions={false} />}
              {setup.company_phone && setup.company_email ? ' - ' : null}
              {setup.company_email}
            </Typography>
          </div>
        </div>
        <div className='mt-6 text-center'>
          <Typography component='h1' className='text-2xl font-bold text-black'>
            {activeReport.label}
          </Typography>
          <Typography className='text-black'>
            {formatDate(`${startDate}T00:00:00.000Z`)} <>&mdash;</> {formatDate(`${endDate}T00:00:00.000Z`)}
          </Typography>
          {selectedStaff && (
            <Typography className='text-sm text-black'>
              {dictionary.filters.staff}: {selectedStaff.full_name}
            </Typography>
          )}
          <Typography className='text-xs text-black'>
            {dictionary.print.generated}: {formatDateTime(generatedAt)}
          </Typography>
        </div>
      </div>

      <ReportStatsCards items={stats} loading={loading} className='print:hidden' />

      <Card className='report-table-card print:hidden overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <Tabs
          value={reportType}
          variant='scrollable'
          scrollButtons='auto'
          className='border-be border-divider px-3'
          onChange={(_, value) => {
            setLoading(true)
            setData(EMPTY_REPORT)
            setReportType(value)
            setPage(0)
          }}
        >
          {REPORT_TYPES.map(type => (
            <Tab
              key={type}
              value={type}
              icon={<i className={dictionary.tabs[type].icon} />}
              iconPosition='start'
              label={dictionary.tabs[type].label}
            />
          ))}
        </Tabs>
        <CardContent className='no-print flex flex-wrap items-center justify-between gap-3 border-be border-divider'>
          <CustomTextField
            label={dictionary.filters.search}
            placeholder={dictionary.filters.searchPlaceholder}
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            className='is-full sm:is-[320px]'
            slotProps={{ input: { startAdornment: <i className='tabler-search text-textSecondary' /> } }}
          />
          <div className='grid is-full grid-cols-2 gap-2 sm:flex sm:is-auto sm:flex-wrap sm:justify-end'>
            <TableFiltersPopover
              activeCount={
                Number(Boolean(searchInput.trim())) + Number(Boolean(staffId)) + Number(datePreset !== 'this_month')
              }
              locale={locale}
              onReset={() => {
                const range = getPresetRange('this_month')

                setSearchInput('')
                setSearch('')
                setDatePreset('this_month')
                setStartDate(range.start)
                setEndDate(range.end)
                setStaffId('')
                setPage(0)
              }}
            >
              <CustomTextField
                select
                label={dictionary.filters.dateRange}
                value={datePreset}
                onChange={event => changePreset(event.target.value)}
                className='is-full'
              >
                <MenuItem value='this_month'>{dictionary.datePresets.thisMonth}</MenuItem>
                <MenuItem value='last_quarter'>{dictionary.datePresets.lastQuarter}</MenuItem>
                <MenuItem value='year_to_date'>{dictionary.datePresets.yearToDate}</MenuItem>
                <MenuItem value='custom'>{dictionary.datePresets.custom}</MenuItem>
              </CustomTextField>
              <div className='grid grid-cols-2 gap-3'>
                <NativeDateTimeInput
                  locale={locale}
                  label={dictionary.filters.startDate}
                  value={startDate}
                  required
                  onChange={event => {
                    setStartDate(event.target.value)
                    setDatePreset('custom')
                    setPage(0)
                  }}
                  className='is-full min-is-0'
                />
                <NativeDateTimeInput
                  locale={locale}
                  label={dictionary.filters.endDate}
                  value={endDate}
                  required
                  onChange={event => {
                    setEndDate(event.target.value)
                    setDatePreset('custom')
                    setPage(0)
                  }}
                  className='is-full min-is-0'
                />
              </div>
              <CustomTextField
                select
                label={dictionary.filters.staff}
                value={staffId}
                onChange={event => {
                  setStaffId(event.target.value)
                  setPage(0)
                }}
                className='is-full'
                slotProps={{
                  select: {
                    displayEmpty: true,
                    renderValue: selected =>
                      staffOptions.find(staff => staff.id === selected)?.full_name || dictionary.filters.allStaff
                  }
                }}
              >
                <MenuItem value=''>{dictionary.filters.allStaff}</MenuItem>
                {staffOptions.map(staff => (
                  <MenuItem key={staff.id} value={staff.id}>
                    {staff.full_name}
                  </MenuItem>
                ))}
              </CustomTextField>
            </TableFiltersPopover>
            {canExportCsv && (
              <Button
                variant='tonal'
                color='secondary'
                startIcon={<i className='tabler-file-spreadsheet' />}
                disabled={loading || rows.length === 0}
                onClick={exportCsv}
              >
                {dictionary.actions.exportCsv}
              </Button>
            )}
            {canPrint && (
              <Button
                variant='contained'
                startIcon={<i className='tabler-printer' />}
                disabled={loading}
                onClick={handlePrint}
              >
                {dictionary.actions.print}
              </Button>
            )}
          </div>
        </CardContent>
        {loadError ? (
          <div className='px-4 pb-4'>
            <Alert severity='error'>{loadError}</Alert>
          </div>
        ) : null}
        <ResponsiveDataTable
          mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
          mobileRows={paginatedRows}
          loading={loading}
          getMobileRowId={row => row.id}
          renderMobilePrimary={renderMobilePrimary}
          renderMobileStatus={renderMobileStatus}
          renderMobileActions={reportType === 'contracts' ? contractActions : undefined}
          mobileActionsPlacement={reportType === 'contracts' ? 'bottom' : 'header'}
          mobileMetadata={getMobileMetadata()}
          emptyState={{
            icon: dictionary.tabs[reportType].icon,
            title: dictionary.empty.title,
            description: dictionary.empty.description
          }}
        >
          <div className='no-scrollbar overflow-x-auto scroll-smooth'>{renderTable()}</div>
        </ResponsiveDataTable>
        <div className='no-print'>
          <DashboardTablePagination
            count={rows.length}
            page={page}
            rowsPerPage={rowsPerPage}
            rowsPerPageOptions={[10, 25, 50]}
            rowsPerPageLabel={dictionary.pagination.rowsPerPage}
            ofLabel={dictionary.pagination.of}
            onPageChange={(_, nextPage) => setPage(nextPage)}
            onRowsPerPageChange={event => {
              setRowsPerPage(Number(event.target.value))
              setPage(0)
            }}
          />
        </div>
      </Card>

      <div className='grid grid-cols-1 gap-4 xl:grid-cols-2 print:hidden'>
        <ReportTrendChart
          key={`${reportType}-primary-${dataVersion}`}
          title={dictionary.chart.primaryTitles?.[reportType] || dictionary.chart.title.replace('{report}', activeReport.label)}
          trend={chart.type}
          categories={chart.categories}
          series={chart.series}
          loading={loading}
          valueFormatter={chart.formatter}
          emptyLabel={dictionary.empty.description}
        />
        <ReportTrendChart
          key={`${reportType}-secondary-${dataVersion}`}
          title={dictionary.chart.secondaryTitles?.[reportType] || dictionary.chart.title.replace('{report}', activeReport.label)}
          trend={secondaryChart.type}
          categories={secondaryChart.categories}
          series={secondaryChart.series}
          loading={loading}
          valueFormatter={secondaryChart.formatter}
          emptyLabel={dictionary.empty.description}
        />
      </div>
      <ContractFormDrawer
        open={Boolean(renewalValues)}
        contract={null}
        initialValues={renewalValues}
        drawerTitle={dictionary.actions.renewContract}
        formOptions={renewalFormOptions}
        locale={locale}
        dictionary={contractDictionary}
        contractContext='HRM'
        onClose={() => setRenewalValues(null)}
        onSaved={async () => {
          setRenewalValues(null)
          await loadReport()
        }}
      />
      <AttendanceReportPdfModal
        open={attendancePdfOpen}
        rows={rows}
        summary={data.summary}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        startDate={startDate}
        endDate={endDate}
        selectedStaff={selectedStaff}
        generatedAt={attendancePdfGeneratedAt || generatedAt}
        onClose={() => setAttendancePdfOpen(false)}
      />
      <LeaveBalanceReportPdfModal
        open={leaveBalancePdfOpen}
        rows={rows}
        summary={data.summary}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        startDate={startDate}
        endDate={endDate}
        selectedStaff={selectedStaff}
        generatedAt={leaveBalancePdfGeneratedAt || generatedAt}
        onClose={() => setLeaveBalancePdfOpen(false)}
      />
      <ContractExpirationReportPdfModal
        open={contractExpirationPdfOpen}
        rows={rows}
        summary={data.summary}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        startDate={startDate}
        endDate={endDate}
        selectedStaff={selectedStaff}
        generatedAt={contractExpirationPdfGeneratedAt || generatedAt}
        onClose={() => setContractExpirationPdfOpen(false)}
      />
      <PayrollReportPdfModal
        open={payrollPdfOpen}
        rows={rows}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        startDate={startDate}
        endDate={endDate}
        generatedAt={payrollPdfGeneratedAt || generatedAt}
        displayCurrency={setup.currency_code}
        onClose={() => setPayrollPdfOpen(false)}
      />
      <ConfirmationDeleteModal
        open={Boolean(terminationTarget)}
        title={dictionary.actions.terminate}
        description={dictionary.common.terminateConfirmation}
        itemName={terminationTarget?.staff_name}
        confirmText={dictionary.actions.confirmTerminate}
        cancelText={dictionary.actions.cancel}
        color='warning'
        loading={actionBusy}
        confirmDisabled={!terminationDate || !terminationReason.trim()}
        onClose={() => setTerminationTarget(null)}
        onConfirm={terminateStaff}
      >
        <div className='flex flex-col gap-3'>
          <NativeDateTimeInput
            mode='date'
            locale={locale}
            required
            label={dictionary.common.effectiveDate}
            value={terminationDate}
            onChange={event => setTerminationDate(event.target.value)}
            slotProps={{
              inputLabel: { shrink: true },
              htmlInput: {
                min: terminationTarget?.start_date?.slice(0, 10),
                max: new Date().toISOString().slice(0, 10)
              }
            }}
          />
          <CustomTextField
            required
            fullWidth
            multiline
            minRows={3}
            label={dictionary.common.terminationReason}
            value={terminationReason}
            onChange={event => setTerminationReason(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 2000 } }}
          />
        </div>
      </ConfirmationDeleteModal>
    </div>
  )
}

export default HrmReportsView
