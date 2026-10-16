'use client'

import Chip from '@mui/material/Chip'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import UserAvatar from '@/components/common/UserAvatar'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import { formatAfghanMonthYear, formatDisplayDate } from '@/utils/afghanDate'
import { formatCurrency } from '@/utils/formatCurrency'

import tableStyles from '@core/styles/table.module.css'

const STATUS_COLORS = {
  PAID: 'success',
  BILLED: 'info',
  COLLECTED: 'success',
  REVERSED: 'secondary',
  APPROVED: 'success',
  ACTIVE: 'success',
  IN_STOCK: 'success',
  PARTIAL: 'warning',
  PENDING: 'warning',
  PENDING_APPROVAL: 'warning',
  DRAFT: 'warning',
  REJECTED: 'error',
  LOW_STOCK: 'warning',
  OVERDUE: 'error',
  OUT_OF_STOCK: 'error',
  CANCELLED: 'secondary',
  CLOSED: 'secondary',
  PAID_OFF: 'success',
  REPAID: 'info',
  RECORDED: 'info'
}

const normalizeStatus = value =>
  String(value || '')
    .trim()
    .toUpperCase()
    .replaceAll(' ', '_')

const StatusBadge = ({ value, dictionary }) => {
  const normalized = normalizeStatus(value)
  const label = dictionary.status?.[normalized] || value || dictionary.common.notAvailable

  return <Chip size='small' variant='tonal' color={STATUS_COLORS[normalized] || 'secondary'} label={label} />
}

const PrimarySecondary = ({ primary, secondary, fallback = '-' }) => (
  <div className='min-is-[160px] max-is-[280px]'>
    <Typography className='truncate font-medium' color='text.primary'>
      {primary || fallback}
    </Typography>
    {secondary ? (
      <Typography variant='body2' color='text.secondary' className='truncate'>
        {secondary}
      </Typography>
    ) : null}
  </div>
)

const currencyCell = (amount, currency, locale) => formatCurrency(amount, locale, currency)
const textCell = value => (value == null || value === '' ? '-' : value)
const dateCell = (value, locale) => (value == null || value === '' ? '-' : formatDisplayDate(value, locale))
const monthCell = (value, locale) => (value == null || value === '' ? '-' : formatAfghanMonthYear(value, locale))

const StaffCell = ({ staff, primary, secondary, fallback }) => (
  <div className='flex min-is-[160px] items-center gap-3'>
    <UserAvatar user={staff || { name: primary || fallback }} size={32} />
    <PrimarySecondary primary={primary || fallback} secondary={secondary} />
  </div>
)

const TABLES = {
  income: {
    headers: ['reference', 'date', 'sourceCategory', 'amountLocal', 'status'],
    render: (row, { dictionary, locale }) => (
      <>
        <td>
          <div className='flex min-is-[180px] items-center gap-3'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
              <i className='tabler-receipt-tax' />
            </span>
            <PrimarySecondary primary={row.reference} secondary={row.name} />
          </div>
        </td>
        <td className='whitespace-nowrap'>{dateCell(row.date, locale)}</td>
        <td>
          <PrimarySecondary primary={row.source} secondary={row.source_detail} />
        </td>
        <td>
          <DualCurrencyAmount
            amount={row.amount_local}
            amountBase={row.amount_base ?? row.amount_display}
            currency={row.currency}
            exchangeRate={row.exchange_rate}
            locale={locale}
          />
        </td>
        <td>
          <StatusBadge value={row.status} dictionary={dictionary} />
        </td>
      </>
    )
  },
  expenses: {
    headers: ['expenseTitle', 'date', 'category', 'vendorPayee', 'amount', 'status'],
    render: (row, { dictionary, displayCurrency, locale }) => (
      <>
        <td>
          <div className='flex min-is-[150px] items-center gap-3'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded bg-errorLighter text-error'>
              <i className='tabler-receipt-tax' />
            </span>
            <Tooltip title={row.title}>
              <Typography className='max-is-[260px] truncate font-medium' color='text.primary'>
                {textCell(row.title)}
              </Typography>
            </Tooltip>
          </div>
        </td>
        <td className='whitespace-nowrap'>{dateCell(row.date, locale)}</td>
        <td>{row.category || dictionary.common.notAvailable}</td>
        <td>
          <PrimarySecondary primary={row.payee} fallback={dictionary.common.notAvailable} />
        </td>
        <td>
          <DualCurrencyAmount
            amount={row.amount_local}
            amountBase={row.amount_display}
            currency={row.currency}
            exchangeRate={row.exchange_rate}
            locale={locale}
          />
        </td>
        <td>
          <StatusBadge value={row.status} dictionary={dictionary} />
        </td>
      </>
    )
  },
  salary: {
    headers: ['staffName', 'month', 'baseSalary', 'bonuses', 'deductions', 'netPaid', 'paymentStatus'],
    render: (row, { dictionary, displayCurrency, locale }) => (
      <>
        <td>
          <StaffCell
            staff={row.staff}
            primary={row.staff_name}
            secondary={row.designation}
            fallback={dictionary.common.notAvailable}
          />
        </td>
        <td className='whitespace-nowrap'>{monthCell(row.month, locale)}</td>
        <td>
          <DualCurrencyAmount
            amount={row.original_base_salary}
            amountBase={row.base_salary}
            currency={row.currency}
            exchangeRate={row.exchange_rate}
            locale={locale}
          />
        </td>
        <td>
          <DualCurrencyAmount
            amount={row.original_bonus}
            amountBase={row.bonus}
            currency={row.currency}
            exchangeRate={row.exchange_rate}
            locale={locale}
            primaryClassName='text-success'
          />
        </td>
        <td>
          <DualCurrencyAmount
            amount={row.original_deductions}
            amountBase={row.deductions}
            currency={row.currency}
            exchangeRate={row.exchange_rate}
            locale={locale}
            primaryClassName='text-error'
          />
        </td>
        <td>
          <DualCurrencyAmount
            amount={row.original_net_paid}
            amountBase={row.net_paid}
            currency={row.currency}
            exchangeRate={row.exchange_rate}
            locale={locale}
          />
        </td>
        <td>
          <StatusBadge value={row.status} dictionary={dictionary} />
        </td>
      </>
    )
  },
  inventory: {
    headers: ['sku', 'itemName', 'category', 'inStockQty', 'unitCost', 'totalAssetValue', 'reorderStatus'],
    render: (row, { dictionary, displayCurrency, locale }) => (
      <>
        <td>
          <div className='flex min-is-[145px] items-center gap-3'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
              <i className='tabler-barcode' />
            </span>
            <Typography className='whitespace-nowrap font-medium'>{textCell(row.sku)}</Typography>
          </div>
        </td>
        <td>{textCell(row.name)}</td>
        <td>{textCell(row.category)}</td>
        <td className='text-center'>{textCell(row.quantity)}</td>
        <td>
          <DualCurrencyAmount
            amount={row.original_unit_cost}
            amountBase={row.unit_cost}
            currency={row.currency}
            exchangeRate={row.exchange_rate}
            locale={locale}
          />
        </td>
        <td>
          <DualCurrencyAmount
            amount={row.original_total_value}
            amountBase={row.total_value}
            currency={row.currency}
            exchangeRate={row.exchange_rate}
            locale={locale}
          />
        </td>
        <td>
          <StatusBadge value={row.reorder_status} dictionary={dictionary} />
        </td>
      </>
    )
  },
  loans: {
    headers: ['loanNumber', 'borrower', 'totalLoan', 'repaid', 'remainingBalance', 'issueDate'],
    render: (row, { dictionary, displayCurrency, locale }) => {
      const localizedStatus = dictionary.status?.[normalizeStatus(row.status)] || textCell(row.status)

      return (
        <>
          <td>
            <div className='flex min-is-[150px] items-center gap-3'>
              <span className='flex size-9 shrink-0 items-center justify-center rounded bg-secondaryLighter text-secondary'>
                <i className='tabler-building-bank' />
              </span>
              <Typography className='whitespace-nowrap font-medium'>{textCell(row.loan_number)}</Typography>
            </div>
          </td>
          <td>
            {row.staff ? (
              <StaffCell
                staff={row.staff}
                primary={row.borrower}
                secondary={row.staff.position || localizedStatus}
                fallback={dictionary.common.notAvailable}
              />
            ) : (
              <PrimarySecondary
                primary={row.borrower}
                secondary={localizedStatus}
                fallback={dictionary.common.notAvailable}
              />
            )}
          </td>
          <td>
            <DualCurrencyAmount
              amount={row.original_total}
              amountBase={row.total}
              currency={row.currency}
              exchangeRate={row.exchange_rate}
              locale={locale}
            />
          </td>
          <td>
            <DualCurrencyAmount
              amount={row.original_repaid}
              amountBase={row.repaid}
              currency={row.currency}
              exchangeRate={row.exchange_rate}
              locale={locale}
              primaryClassName='text-success'
            />
          </td>
          <td>
            <DualCurrencyAmount
              amount={row.original_remaining}
              amountBase={row.remaining}
              currency={row.currency}
              exchangeRate={row.exchange_rate}
              locale={locale}
            />
          </td>
          <td className='whitespace-nowrap'>{dateCell(row.issue_date, locale)}</td>
        </>
      )
    }
  }
}

const FinanceReportTable = ({ tab, rows, loading, dictionary, locale, displayCurrency, className = '' }) => {
  const config = TABLES[tab] || TABLES.income
  const headers = config.headers
  const safeRows = Array.isArray(rows) ? rows.filter(Boolean) : []

  const renderMobilePrimary = row => {
    if (tab === 'income') return <PrimarySecondary primary={row.reference} secondary={row.name} />
    if (tab === 'expenses') return <PrimarySecondary primary={row.title} secondary={row.payee} />
    if (tab === 'salary') return <PrimarySecondary primary={row.staff_name} secondary={row.designation} />
    if (tab === 'inventory') return <PrimarySecondary primary={row.sku} secondary={row.name} />

    return (
      <div className='flex items-center gap-3'>
        <span className='flex size-9 shrink-0 items-center justify-center rounded bg-secondaryLighter text-secondary'>
          <i className='tabler-building-bank' />
        </span>
        <PrimarySecondary primary={row.loan_number} secondary={row.borrower} />
      </div>
    )
  }

  const renderMobileStatus = row => (
    <StatusBadge value={tab === 'inventory' ? row.reorder_status : row.status} dictionary={dictionary} />
  )

  const mobileMetadata = (() => {
    if (tab === 'income') {
      return [
        { id: 'date', label: dictionary.table.date, render: row => dateCell(row.date, locale) },
        { id: 'source', label: dictionary.table.sourceCategory, render: row => textCell(row.source) },
        {
          id: 'local-amount',
          label: dictionary.table.amountLocal,
          render: row => (
            <DualCurrencyAmount
              amount={row.amount_local}
              amountBase={row.amount_base ?? row.amount_display}
              currency={row.currency}
              exchangeRate={row.exchange_rate}
              locale={locale}
            />
          )
        }
      ]
    }

    if (tab === 'expenses') {
      return [
        { id: 'date', label: dictionary.table.date, render: row => dateCell(row.date, locale) },
        {
          id: 'category',
          label: dictionary.table.category,
          render: row => row.category || dictionary.common.notAvailable
        },
        {
          id: 'payee',
          label: dictionary.table.vendorPayee,
          render: row => row.payee || dictionary.common.notAvailable
        },
        {
          id: 'amount',
          label: dictionary.table.amount,
          render: row => (
            <DualCurrencyAmount
              amount={row.amount_local}
              amountBase={row.amount_display}
              currency={row.currency}
              exchangeRate={row.exchange_rate}
              locale={locale}
            />
          )
        }
      ]
    }

    if (tab === 'salary') {
      return [
        { id: 'month', label: dictionary.table.month, render: row => monthCell(row.month, locale) },
        {
          id: 'base',
          label: dictionary.table.baseSalary,
          render: row => currencyCell(row.base_salary, displayCurrency, locale)
        },
        {
          id: 'bonus',
          label: dictionary.table.bonuses,
          render: row => currencyCell(row.bonus, displayCurrency, locale)
        },
        {
          id: 'deductions',
          label: dictionary.table.deductions,
          render: row => currencyCell(row.deductions, displayCurrency, locale)
        },
        {
          id: 'net',
          label: dictionary.table.netPaid,
          render: row => currencyCell(row.net_paid, displayCurrency, locale)
        }
      ]
    }

    if (tab === 'inventory') {
      return [
        { id: 'category', label: dictionary.table.category, render: row => textCell(row.category) },
        { id: 'quantity', label: dictionary.table.inStockQty, render: row => textCell(row.quantity) },
        {
          id: 'unit-cost',
          label: dictionary.table.unitCost,
          render: row => currencyCell(row.unit_cost, displayCurrency, locale)
        },
        {
          id: 'total-value',
          label: dictionary.table.totalAssetValue,
          render: row => currencyCell(row.total_value, displayCurrency, locale)
        }
      ]
    }

    return [
      {
        id: 'total',
        label: dictionary.table.totalLoan,
        render: row => currencyCell(row.total, displayCurrency, locale)
      },
      {
        id: 'repaid',
        label: dictionary.table.repaid,
        render: row => currencyCell(row.repaid, displayCurrency, locale)
      },
      {
        id: 'remaining',
        label: dictionary.table.remainingBalance,
        render: row => currencyCell(row.remaining, displayCurrency, locale)
      },
      { id: 'date', label: dictionary.table.issueDate, render: row => dateCell(row.issue_date, locale) }
    ]
  })()

  return (
    <ResponsiveDataTable
      mobileRows={safeRows}
      loading={loading}
      getMobileRowId={row => row.id}
      renderMobilePrimary={renderMobilePrimary}
      renderMobileStatus={renderMobileStatus}
      mobileMetadata={mobileMetadata}
      emptyState={{
        icon: 'tabler-report-off',
        title: dictionary.empty.title,
        description: dictionary.empty.description
      }}
    >
      <table className={`${tableStyles.table} ${className}`}>
        <thead>
          <tr>
            {headers.map(header => (
              <th key={header} className='whitespace-nowrap'>
                {dictionary.table[header]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <TableSkeletonRows columns={headers.length} />
          ) : safeRows.length === 0 ? (
            <TableEmptyStateRow
              colSpan={headers.length}
              icon='tabler-report-off'
              title={dictionary.empty.title}
              description={dictionary.empty.description}
            />
          ) : (
            safeRows.map((row, index) => (
              <tr key={row.id || `${tab}-${index}`}>{config.render(row, { dictionary, locale, displayCurrency })}</tr>
            ))
          )}
        </tbody>
      </table>
    </ResponsiveDataTable>
  )
}

export default FinanceReportTable
