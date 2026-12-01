'use client'

import Chip from '@mui/material/Chip'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import UserAvatar from '@/components/common/UserAvatar'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { useCurrency } from '@/contexts/CurrencyContext'
import { toFiniteNumber } from '@/utils/formatCurrency'

import tableStyles from '@core/styles/table.module.css'

const initials = name =>
  name
    ?.split(' ')
    .map(part => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?'

const STATUS_COLORS = { DRAFT: 'warning', FINALIZED: 'info', PAID: 'success', REVERSED: 'error' }

const FinanceSalaryTable = ({
  data,
  loading,
  busyId,
  page,
  rowsPerPage,
  locale,
  dictionary,
  canDelete,
  canUpdate,
  canRollback,
  canPay,
  canReverse,
  canPrint,
  activeMonth,
  onPageChange,
  onRowsPerPageChange,
  onView,
  onPrint,
  onEdit,
  onEditManual,
  onRollback,
  onPay,
  onReverse,
  onDelete
}) => {
  const { formatHistoricalCurrency } = useCurrency()

  const renderActions = salary => (
    <EntityActionsMenu
      moreActionsLabel={dictionary.table.actions}
      actions={[
        { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => onView(salary) },
        canPrint &&
          salary.status !== 'REVERSED' && {
            label: salary.status === 'DRAFT' ? dictionary.actions.preview : dictionary.actions.print,
            icon: salary.status === 'DRAFT' ? 'tabler-file-search' : 'tabler-printer',
            onClick: () => onPrint(salary)
          },
        canUpdate &&
          salary.status === 'DRAFT' && {
            label: dictionary.actions.edit,
            icon: salary.payroll_source === 'MANUAL' ? 'tabler-pencil' : 'tabler-gift',
            onClick: () => (salary.payroll_source === 'MANUAL' ? onEditManual(salary) : onEdit(salary))
          },
        canRollback &&
          salary.status === 'FINALIZED' && {
            label: dictionary.actions.rollback,
            icon: 'tabler-arrow-back-up',
            color: 'warning',
            disabled: busyId === salary.id,
            onClick: () => onRollback(salary)
          },
        canPay &&
          salary.status === 'FINALIZED' &&
          (salary.timesheet_month < activeMonth ||
            (salary.payroll_source === 'MANUAL' && salary.timesheet_month === activeMonth)) && {
            label: dictionary.actions.markPaid,
            icon: 'tabler-circle-check',
            disabled: busyId === salary.id || !salary.contract_payable,
            onClick: () => onPay(salary)
          },
        canReverse &&
          salary.status === 'PAID' && {
            label: 'Reverse Paid Salary',
            icon: 'tabler-arrow-back-up',
            color: 'error',
            onClick: () => onReverse(salary)
          },
        canDelete &&
          salary.status === 'DRAFT' && {
            label: dictionary.actions.delete,
            icon: 'tabler-trash',
            color: 'error',
            onClick: () => onDelete(salary)
          }
      ]}
    />
  )

  return (
    <>
      <ResponsiveDataTable
        mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
        mobileRows={data.salaries}
        loading={loading}
        getMobileRowId={salary => salary.id}
        onPrimaryClick={onView}
        renderMobilePrimary={salary => (
          <div className='flex min-is-0 items-center gap-3'>
            <UserAvatar user={salary.staff} size={40} />
            <div className='min-is-0'>
              <div className='flex flex-wrap items-center gap-1.5'>
                <Typography className='truncate font-medium'>{salary.staff.full_name}</Typography>
                {salary.payroll_source === 'MANUAL' && (
                  <Chip size='small' variant='tonal' color='secondary' label={dictionary.manual.badge} />
                )}
                {salary.status === 'FINALIZED' && salary.payroll_source !== 'MANUAL' && !salary.contract_payable && (
                  <Tooltip title={dictionary.contract.missingTooltip}>
                    <i
                      className='tabler-alert-triangle shrink-0 text-base text-warning'
                      aria-label={dictionary.contract.missingBadge}
                    />
                  </Tooltip>
                )}
              </div>
              <Typography variant='caption' color='text.secondary' className='block truncate'>
                {salary.staff.position}
              </Typography>
            </div>
          </div>
        )}
        renderMobileStatus={salary => (
          <Chip
            size='small'
            variant='tonal'
            color={STATUS_COLORS[salary.status] || 'default'}
            label={dictionary.status[salary.status] || salary.status}
          />
        )}
        renderMobileActions={renderActions}
        mobileMetadata={[
          {
            id: 'days',
            label: dictionary.table.monthDays,
            render: salary =>
              dictionary.common.days.replace('{worked}', salary.worked_days).replace('{total}', salary.total_month_days)
          },
          {
            id: 'base',
            label: dictionary.table.baseSalary,
            render: salary => (
              <DualCurrencyAmount
                amount={salary.base_salary}
                currency={salary.currency}
                exchangeRate={salary.exchange_rate}
                locale={locale}
              />
            )
          },
          {
            id: 'earned',
            label: dictionary.table.earnedBonus,
            render: salary => (
              <DualCurrencyAmount
                amount={salary.earned_salary}
                currency={salary.currency}
                exchangeRate={salary.exchange_rate}
                locale={locale}
              />
            )
          },
          {
            id: 'deduction',
            label: dictionary.table.loanDeduction,
            render: salary =>
              toFiniteNumber(salary.loan_deduction) > 0 ? (
                <DualCurrencyAmount
                  amount={salary.loan_deduction}
                  currency={salary.currency}
                  exchangeRate={salary.exchange_rate}
                  locale={locale}
                />
              ) : (
                '—'
              )
          },
          {
            id: 'payable',
            label: dictionary.table.payable,
            render: salary => (
              <DualCurrencyAmount
                amount={salary.payable_amount}
                amountBase={salary.amount_base}
                currency={salary.currency}
                exchangeRate={salary.exchange_rate}
                locale={locale}
              />
            )
          }
        ]}
        emptyState={{
          icon: 'tabler-file-dollar',
          title: dictionary.empty.title,
          description: dictionary.empty.description
        }}
      >
        <div className='no-scrollbar overflow-x-auto scroll-smooth'>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th>{dictionary.table.staff}</th>
                <th>{dictionary.table.monthDays}</th>
                <th>{dictionary.table.baseSalary}</th>
                <th>{dictionary.table.earnedBonus}</th>
                <th>{dictionary.table.loanDeduction}</th>
                <th>{dictionary.table.payable}</th>
                <th>{dictionary.table.status}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={8} />
              ) : data.salaries.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={8}
                  icon='tabler-file-dollar'
                  title={dictionary.empty.title}
                  description={dictionary.empty.description}
                />
              ) : (
                data.salaries.map(salary => (
                  <tr key={salary.id}>
                    <td className='cursor-pointer' onClick={() => onView(salary)}>
                      <div className='flex min-is-[210px] items-center gap-3'>
                        <UserAvatar user={salary.staff} size={40} />
                        <div className='min-is-0'>
                          <div className='flex items-center gap-1.5'>
                            <Typography className='max-is-[170px] truncate font-medium'>
                              {salary.staff.full_name}
                            </Typography>
                            {salary.payroll_source === 'MANUAL' && (
                              <Chip size='small' variant='tonal' color='secondary' label={dictionary.manual.badge} />
                            )}
                            {salary.status === 'FINALIZED' &&
                              salary.payroll_source !== 'MANUAL' &&
                              !salary.contract_payable && (
                                <Tooltip title={dictionary.contract.missingTooltip}>
                                  <i
                                    className='tabler-alert-triangle shrink-0 text-base text-warning'
                                    aria-label={dictionary.contract.missingBadge}
                                  />
                                </Tooltip>
                              )}
                          </div>
                          <Typography
                            variant='caption'
                            color='text.secondary'
                            className='block max-is-[190px] truncate'
                          >
                            {salary.staff.position}
                          </Typography>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Typography variant='body2' className='min-is-[105px] whitespace-nowrap'>
                        {dictionary.common.days
                          .replace('{worked}', salary.worked_days)
                          .replace('{total}', salary.total_month_days)}
                      </Typography>
                    </td>
                    <td>
                      <Tooltip
                        title={`${dictionary.fields.dailyRate}: ${formatHistoricalCurrency(
                          salary.base_daily_rate,
                          locale,
                          salary.currency,
                          salary.exchange_rate
                        )}`}
                      >
                        <DualCurrencyAmount
                          amount={salary.base_salary}
                          currency={salary.currency}
                          exchangeRate={salary.exchange_rate}
                          locale={locale}
                          className='min-is-[140px]'
                        />
                      </Tooltip>
                    </td>
                    <td>
                      <div className='min-is-[160px]'>
                        <DualCurrencyAmount
                          amount={salary.earned_salary}
                          currency={salary.currency}
                          exchangeRate={salary.exchange_rate}
                          locale={locale}
                        />{' '}
                        {toFiniteNumber(salary.bonus_amount) > 0 && (
                          <Typography variant='caption' color='text.secondary' className='whitespace-nowrap'>
                            +{formatHistoricalCurrency(
                              salary.bonus_amount,
                              locale,
                              salary.currency,
                              salary.exchange_rate
                            )}
                          </Typography>
                        )}
                        {toFiniteNumber(salary.commission_amount) > 0 && (
                          <Typography variant='caption' color='success.main' className='block whitespace-nowrap'>
                            +{formatHistoricalCurrency(
                              salary.commission_amount,
                              locale,
                              salary.currency,
                              salary.exchange_rate
                            )}{' '}
                            {dictionary.table.projectCommission}
                          </Typography>
                        )}
                      </div>
                    </td>
                    <td>
                      {toFiniteNumber(salary.loan_deduction) > 0 ? (
                        <DualCurrencyAmount
                          amount={salary.loan_deduction}
                          currency={salary.currency}
                          exchangeRate={salary.exchange_rate}
                          locale={locale}
                          className='min-is-[130px]'
                          primaryClassName='text-error'
                        />
                      ) : (
                        <Typography variant='body2' color='text.secondary'>
                          —
                        </Typography>
                      )}
                    </td>
                    <td>
                      <DualCurrencyAmount
                        amount={salary.payable_amount}
                        amountBase={salary.amount_base}
                        currency={salary.currency}
                        exchangeRate={salary.exchange_rate}
                        locale={locale}
                        className='min-is-[155px]'
                        primaryClassName='text-primary'
                      />
                    </td>
                    <td>
                      <Chip
                        size='small'
                        variant='tonal'
                        color={STATUS_COLORS[salary.status] || 'default'}
                        label={dictionary.status[salary.status] || salary.status}
                      />
                    </td>
                    <td className='text-end' onClick={event => event.stopPropagation()}>
                      {renderActions(salary)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </ResponsiveDataTable>
      <DashboardTablePagination
        count={data.totalCount}
        page={page}
        rowsPerPage={rowsPerPage}
        rowsPerPageLabel={dictionary.common.rowsPerPage}
        ofLabel={dictionary.common.of}
        onPageChange={onPageChange}
        onRowsPerPageChange={onRowsPerPageChange}
      />
    </>
  )
}

export default FinanceSalaryTable
