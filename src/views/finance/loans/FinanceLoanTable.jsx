'use client'

import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'

import UserAvatar from '@/components/common/UserAvatar'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatCurrency, toFiniteNumber } from '@/utils/formatCurrency'

import tableStyles from '@core/styles/table.module.css'

const COLORS = new Set(['primary', 'secondary', 'success', 'error', 'warning', 'info'])
const statusLabel = (dictionary, status) => dictionary.statuses?.[status?.value] || status?.label || ''

const FinanceLoanTable = ({
  data,
  loanType,
  loading,
  page,
  rowsPerPage,
  locale,
  dictionary,
  canChangeStatus,
  canApproveAndDisburse,
  canUpdate,
  canRepay,
  canPrint,
  statusUpdating,
  onPageChange,
  onRowsPerPageChange,
  onView,
  onPrint,
  onRepay,
  onReverseRepayment,
  onEdit,
  onCancel,
  onStatusChange,
  onApproveAndDisburse
}) => {
  const statusActions = loan => {
    const common = { disabled: statusUpdating === loan.id, requiresConfirmation: true }

    if (loan.status?.value === 'REQUESTED' && loan.loan_type === 'STAFF') {
      return [
        canUpdate && {
          ...common,
          label: dictionary.actions.edit,
          icon: 'tabler-edit',
          requiresConfirmation: false,
          onClick: () => onEdit(loan)
        },
        canApproveAndDisburse && {
          ...common,
          label: dictionary.actions.approve,
          icon: 'tabler-check',
          onClick: () => onStatusChange(loan, 'APPROVED')
        },
        canChangeStatus && {
          ...common,
          label: dictionary.actions.reject,
          icon: 'tabler-x',
          color: 'error',
          onClick: () => onStatusChange(loan, 'REJECTED')
        },
        canChangeStatus && {
          ...common,
          label: dictionary.actions.withdraw,
          icon: 'tabler-ban',
          color: 'secondary',
          requiresConfirmation: false,
          onClick: () => onCancel(loan)
        }
      ]
    }

    if (loan.status?.value === 'REQUESTED' && loan.loan_type === 'CORPORATE') {
      return [
        canUpdate && {
          ...common,
          label: dictionary.actions.edit,
          icon: 'tabler-edit',
          requiresConfirmation: false,
          onClick: () => onEdit(loan)
        },
        canApproveAndDisburse && {
          ...common,
          label: dictionary.actions.approve,
          icon: 'tabler-check',
          onClick: () => onStatusChange(loan, 'APPROVED')
        },
        canChangeStatus && {
          ...common,
          label: dictionary.actions.reject,
          icon: 'tabler-x',
          color: 'error',
          onClick: () => onStatusChange(loan, 'REJECTED')
        },
        canChangeStatus && {
          ...common,
          label: dictionary.actions.withdraw,
          icon: 'tabler-ban',
          color: 'secondary',
          requiresConfirmation: false,
          onClick: () => onCancel(loan)
        }
      ]
    }

    if (loan.status?.value === 'APPROVED') {
      return [
        canApproveAndDisburse && {
          ...common,
          label: dictionary.actions.disburse,
          icon: 'tabler-cash-banknote',
          requiresConfirmation: false,
          onClick: () => onApproveAndDisburse(loan)
        }
      ]
    }

    const hasRepayments = toFiniteNumber(loan.repaid_amount) > 0 || (loan.repayments?.length || 0) > 0

    if (loan.status?.value === 'ACTIVE' && !hasRepayments) {
      return [
        canChangeStatus && {
          ...common,
          label: dictionary.actions.void,
          icon: 'tabler-ban',
          color: 'error',
          requiresConfirmation: false,
          onClick: () => onCancel(loan)
        }
      ]
    }

    return []
  }

  const renderActions = loan => {
    const isActive = loan.status?.value === 'ACTIVE'

    const latestPositiveRepayment = [...(loan.repayments || [])]
      .filter(
        repayment =>
          toFiniteNumber(repayment.amount) > 0 &&
          ['MANUAL_CASH', 'MANUAL_BANK', 'SALARY_DEDUCTION'].includes(repayment.source)
      )
      .sort(
        (left, right) =>
          new Date(right.repayment_date) - new Date(left.repayment_date) ||
          new Date(right.created_at) - new Date(left.created_at)
      )[0]

    const canReverseLatestManualRepayment =
      canRepay &&
      latestPositiveRepayment &&
      ['MANUAL_CASH', 'MANUAL_BANK'].includes(latestPositiveRepayment.source) &&
      !latestPositiveRepayment.reversal

    const reversalActions = canReverseLatestManualRepayment
      ? [
          {
            label: dictionary.actions.reverseRepayment,
            icon: 'tabler-arrow-back-up',
            color: 'error',
            skipConfirmation: true,
            onClick: () => onReverseRepayment(loan, latestPositiveRepayment)
          }
        ]
      : []

    const fallbackActions = [
      { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => onView(loan) },
      canPrint && { label: dictionary.actions.printVoucher, icon: 'tabler-printer', onClick: () => onPrint(loan) },
      ...reversalActions
    ]

    const activeActions = [
      canRepay &&
        toFiniteNumber(loan.remaining_balance) > 0 && {
          label: dictionary.actions.repay,
          icon: 'tabler-cash',
          skipConfirmation: true,
          onClick: () => onRepay(loan)
        },
      { label: dictionary.actions.viewSchedule, icon: 'tabler-calendar-dollar', onClick: () => onView(loan) },
      ...reversalActions,
      ...statusActions(loan)
    ]

    return (
      <EntityActionsMenu
        moreActionsLabel={dictionary.table.actions}
        actions={
          loan.status?.value === 'REQUESTED' || loan.status?.value === 'APPROVED'
            ? statusActions(loan)
            : isActive
              ? activeActions
              : fallbackActions
        }
      />
    )
  }

  return (
    <>
      <ResponsiveDataTable
        mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
        mobileRows={data.loans}
        loading={loading}
        getMobileRowId={loan => loan.id}
        onPrimaryClick={onView}
        renderMobilePrimary={loan => {
          const borrower = loan.staff?.full_name || loan.entity_name || dictionary.common.unassigned

          return (
            <div className='flex min-is-0 items-center gap-3'>
              <UserAvatar user={loan.staff || { name: borrower }} size={36} />
              <div className='min-is-0'>
                <Typography className='truncate font-semibold'>{loan.loan_number}</Typography>
                <Typography variant='caption' color='text.secondary' className='block truncate'>
                  {borrower}
                </Typography>
              </div>
            </div>
          )
        }}
        renderMobileStatus={loan => (
          <Chip
            size='small'
            variant='tonal'
            color={COLORS.has(loan.status.color_code) ? loan.status.color_code : 'secondary'}
            label={statusLabel(dictionary, loan.status)}
          />
        )}
        renderMobileActions={renderActions}
        mobileMetadata={[
          {
            id: 'type',
            label: dictionary.table.loan,
            render: loan => dictionary.types[loan.loan_type] || loan.loan_type
          },
          {
            id: 'total',
            label: dictionary.table.total,
            render: loan => (
              <DualCurrencyAmount
                amount={loan.total_amount}
                amountBase={loan.amount_base}
                currency={loan.currency}
                exchangeRate={loan.exchange_rate}
                locale={locale}
              />
            )
          },
          {
            id: 'monthly',
            label: loanType === 'CORPORATE' ? dictionary.table.monthlyPayment : dictionary.table.monthly,
            render: loan => (
              <DualCurrencyAmount
                amount={loan.monthly_deduction}
                currency={loan.currency}
                exchangeRate={loan.exchange_rate}
                locale={locale}
              />
            )
          },
          {
            id: 'repaid',
            label: dictionary.table.repaid,
            render: loan => (
              <DualCurrencyAmount
                amount={loan.repaid_amount}
                currency={loan.currency}
                exchangeRate={loan.exchange_rate}
                locale={locale}
              />
            )
          },
          {
            id: 'principal-outstanding',
            label: loanType === 'CORPORATE' ? dictionary.table.principalOutstanding : dictionary.table.remaining,
            render: loan => (
              <DualCurrencyAmount
                amount={loanType === 'CORPORATE' ? loan.principal_outstanding : loan.remaining_balance}
                currency={loan.currency}
                exchangeRate={loan.exchange_rate}
                locale={locale}
              />
            )
          },
          ...(loanType === 'CORPORATE'
            ? [
                {
                  id: 'future-interest',
                  label: dictionary.table.futureInterest,
                  render: loan => (
                    <DualCurrencyAmount
                      amount={loan.future_interest}
                      currency={loan.currency}
                      exchangeRate={loan.exchange_rate}
                      locale={locale}
                    />
                  )
                }
              ]
            : [])
        ]}
        emptyState={{
          icon: 'tabler-building-bank',
          title: dictionary.empty.title,
          description: dictionary.empty.description
        }}
      >
        <div className='no-scrollbar overflow-x-auto scroll-smooth'>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th>{dictionary.table.loan}</th>
                <th>{dictionary.table.borrower}</th>
                <th className='text-end'>{dictionary.table.total}</th>
                <th className='text-end'>
                  {loanType === 'CORPORATE' ? dictionary.table.monthlyPayment : dictionary.table.monthly}
                </th>
                <th className='text-end'>{dictionary.table.repaid}</th>
                <th className='text-end'>
                  {loanType === 'CORPORATE' ? dictionary.table.principalOutstanding : dictionary.table.remaining}
                </th>
                {loanType === 'CORPORATE' && <th className='text-end'>{dictionary.table.futureInterest}</th>}
                <th>{dictionary.table.status}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={loanType === 'CORPORATE' ? 9 : 8} />
              ) : data.loans.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={loanType === 'CORPORATE' ? 9 : 8}
                  icon='tabler-building-bank'
                  title={dictionary.empty.title}
                  description={dictionary.empty.description}
                />
              ) : (
                data.loans.map(loan => {
                  const borrower = loan.staff?.full_name || loan.entity_name || dictionary.common.unassigned
                  const statusColor = COLORS.has(loan.status.color_code) ? loan.status.color_code : 'secondary'

                  return (
                    <tr key={loan.id}>
                      <td className='cursor-pointer' onClick={() => onView(loan)}>
                        <div className='flex min-is-[180px] items-center gap-3'>
                          <span className='flex size-9 shrink-0 items-center justify-center rounded bg-secondaryLighter text-secondary'>
                            <i className='tabler-receipt-tax' />
                          </span>
                          <div className='flex flex-col gap-1'>
                            <Typography className='whitespace-nowrap font-semibold'>{loan.loan_number}</Typography>
                            <Typography variant='caption' color='text.secondary'>
                              {dictionary.types[loan.loan_type] || loan.loan_type}
                            </Typography>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className='min-is-[190px]'>
                          <div className='flex min-is-0 items-center gap-2.5'>
                            <UserAvatar user={loan.staff || { name: borrower }} size={34} />
                            <div className='min-is-0'>
                              <Typography className='max-is-[190px] truncate font-medium'>{borrower}</Typography>
                              <Typography variant='caption' color='text.secondary' className='block truncate'>
                                {loan.staff?.position || loan.loan_type}
                              </Typography>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className='text-end'>
                        <DualCurrencyAmount
                          amount={loan.total_amount}
                          amountBase={loan.amount_base}
                          currency={loan.currency}
                          exchangeRate={loan.exchange_rate}
                          locale={locale}
                          className='min-is-[130px] items-end'
                        />
                      </td>
                      <td className='text-end'>
                        <DualCurrencyAmount
                          amount={loan.monthly_deduction}
                          currency={loan.currency}
                          exchangeRate={loan.exchange_rate}
                          locale={locale}
                          className='min-is-[130px] items-end'
                        />
                      </td>
                      <td className='text-end'>
                        <DualCurrencyAmount
                          amount={loan.repaid_amount}
                          currency={loan.currency}
                          exchangeRate={loan.exchange_rate}
                          locale={locale}
                          className='min-is-[125px] items-end'
                          primaryClassName='text-success'
                        />
                      </td>
                      <td className='text-end'>
                        <DualCurrencyAmount
                          amount={loanType === 'CORPORATE' ? loan.principal_outstanding : loan.remaining_balance}
                          currency={loan.currency}
                          exchangeRate={loan.exchange_rate}
                          locale={locale}
                          className='min-is-[135px] items-end'
                          primaryClassName={
                            toFiniteNumber(
                              loanType === 'CORPORATE' ? loan.principal_outstanding : loan.remaining_balance
                            ) > 0
                              ? 'text-error'
                              : 'text-success'
                          }
                        />
                      </td>
                      {loanType === 'CORPORATE' && (
                        <td className='text-end'>
                          <DualCurrencyAmount
                            amount={loan.future_interest}
                            currency={loan.currency}
                            exchangeRate={loan.exchange_rate}
                            locale={locale}
                            className='min-is-[135px] items-end'
                            primaryClassName='text-warning'
                          />
                        </td>
                      )}
                      <td>
                        <Chip
                          size='small'
                          variant='tonal'
                          color={statusColor}
                          label={statusLabel(dictionary, loan.status)}
                        />
                      </td>
                      <td className='text-end' onClick={event => event.stopPropagation()}>
                        {renderActions(loan)}
                      </td>
                    </tr>
                  )
                })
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

export default FinanceLoanTable
