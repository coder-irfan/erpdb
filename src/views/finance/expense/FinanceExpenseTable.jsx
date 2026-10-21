'use client'

import Chip from '@mui/material/Chip'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { useCurrency } from '@/contexts/CurrencyContext'

import tableStyles from '@core/styles/table.module.css'

const PALETTE_COLORS = new Set(['primary', 'secondary', 'success', 'error', 'info', 'warning'])

const STATUS_COLORS = {
  DRAFT: 'secondary',
  PENDING_APPROVAL: 'warning',
  APPROVED: 'info',
  PAID: 'success',
  REJECTED: 'error',
  REVERSED: 'secondary'
}

const typeChipProps = option => {
  const configuredColor = option?.color_code?.toLowerCase()

  if (PALETTE_COLORS.has(configuredColor)) return { color: configuredColor }

  if (/^#[0-9a-f]{6}$/i.test(configuredColor || '')) {
    return {
      sx: { color: configuredColor, backgroundColor: `${configuredColor}18`, borderColor: `${configuredColor}55` }
    }
  }

  return { color: 'info' }
}

const FinanceExpenseTable = ({
  data,
  loading,
  page,
  rowsPerPage,
  locale,
  dictionary,
  canCreate,
  canUpdate,
  canDelete,
  canApprove,
  canReject,
  canPay,
  canReverse,
  canPrint,
  onPageChange,
  onRowsPerPageChange,
  onView,
  onPrint,
  onEdit,
  onDelete,
  onApprove,
  onReject,
  onPay,
  onRefund,
  onAdd
}) => {
  const { formatCurrency } = useCurrency()

  const renderActions = expense => (
    <EntityActionsMenu
      moreActionsLabel={dictionary.table.actions}
      actions={[
        { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => onView(expense) },
        canPrint && { label: dictionary.actions.printVoucher, icon: 'tabler-printer', onClick: () => onPrint(expense) },
        canUpdate &&
          ['DRAFT', 'PENDING_APPROVAL', 'REJECTED'].includes(expense.approval_status) && {
            label: dictionary.actions.edit,
            icon: 'tabler-edit',
            onClick: () => onEdit(expense)
          },
        canApprove &&
          expense.approval_status === 'PENDING_APPROVAL' && {
            label: dictionary.actions.approve,
            icon: 'tabler-check',
            color: 'success',
            skipConfirmation: true,
            onClick: () => onApprove(expense)
          },
        canReject &&
          expense.approval_status === 'PENDING_APPROVAL' && {
            label: dictionary.actions.reject,
            icon: 'tabler-x',
            color: 'error',
            skipConfirmation: true,
            onClick: () => onReject(expense)
          },
        canPay &&
          expense.approval_status === 'APPROVED' && {
            label: dictionary.actions.markPaid,
            icon: 'tabler-cash',
            color: 'success',
            skipConfirmation: true,
            onClick: () => onPay(expense)
          },
        canReverse &&
          expense.approval_status === 'PAID' && {
            label: dictionary.actions.refund,
            icon: 'tabler-cash-refund',
            color: 'warning',
            skipConfirmation: true,
            onClick: () => onRefund(expense)
          },
        canDelete &&
          ['PENDING_APPROVAL', 'REJECTED'].includes(expense.approval_status) && {
            label: dictionary.actions.delete,
            icon: 'tabler-trash',
            color: 'error',
            onClick: () => onDelete(expense)
          }
      ]}
    />
  )

  return (
    <>
      <ResponsiveDataTable
        mobileRows={data.expenses}
        loading={loading}
        getMobileRowId={expense => expense.id}
        onPrimaryClick={onView}
        renderMobilePrimary={expense => (
          <div className='flex min-is-0 items-center gap-3'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded bg-errorLighter text-error'>
              <i className='tabler-receipt-tax' />
            </span>
            <Typography className='min-is-0 truncate font-medium'>{expense.details}</Typography>
          </div>
        )}
        renderMobileStatus={expense => (
          <Chip
            size='small'
            variant='tonal'
            color={STATUS_COLORS[expense.approval_status] || 'secondary'}
            label={dictionary.status[expense.approval_status]}
          />
        )}
        renderMobileActions={renderActions}
        mobileMetadata={[
          {
            id: 'quantity',
            label: dictionary.table.quantity,
            render: expense => `${expense.quantity} × ${formatCurrency(expense.unit_price, locale, expense.currency)}`
          },
          {
            id: 'subtotal',
            label: dictionary.table.subtotal,
            render: expense => (
              <DualCurrencyAmount
                amount={expense.sub_total}
                amountBase={expense.amount_base}
                currency={expense.currency}
                exchangeRate={expense.exchange_rate}
                locale={locale}
              />
            )
          }
        ]}
        emptyState={{
          icon: 'tabler-receipt-off',
          title: dictionary.empty.title,
          description: dictionary.empty.description,
          actionLabel: canCreate ? dictionary.actions.add : undefined,
          onAction: canCreate ? onAdd : undefined
        }}
      >
        <div className='no-scrollbar overflow-x-auto scroll-smooth'>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th>{dictionary.table.details}</th>
                <th>{dictionary.table.type}</th>
                <th>{dictionary.table.quantity}</th>
                <th className='text-end'>{dictionary.table.subtotal}</th>
                <th>{dictionary.table.status}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={6} />
              ) : data.expenses.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={6}
                  icon='tabler-receipt-off'
                  title={dictionary.empty.title}
                  description={dictionary.empty.description}
                  actionLabel={canCreate ? dictionary.actions.add : null}
                  onAction={canCreate ? onAdd : null}
                />
              ) : (
                data.expenses.map(expense => (
                  <tr key={expense.id}>
                    <td className='cursor-pointer' onClick={() => onView(expense)}>
                      <div className='flex min-is-[230px] items-center gap-3'>
                        <span className='flex size-9 shrink-0 items-center justify-center rounded bg-errorLighter text-error'>
                          <i className='tabler-receipt-tax' />
                        </span>
                        <div className='min-is-0'>
                          <Typography className='max-is-[240px] truncate font-medium'>
                            {expense.vendor_payee}
                          </Typography>
                          <Tooltip title={expense.details}>
                            <Typography
                              variant='caption'
                              color='text.secondary'
                              className='block max-is-[240px] truncate'
                            >
                              {expense.details}
                            </Typography>
                          </Tooltip>
                        </div>
                        {expense.receipt_url && (
                          <Tooltip title={dictionary.fields.receipt}>
                            <i className='tabler-paperclip shrink-0 text-lg text-primary' />
                          </Tooltip>
                        )}
                      </div>
                    </td>
                    <td>
                      <Chip
                        size='small'
                        variant='tonal'
                        label={expense.expense_type.label}
                        {...typeChipProps(expense.expense_type)}
                      />
                    </td>
                    <td>
                      <Typography variant='body2' className='min-is-[170px] whitespace-nowrap'>
                        {expense.quantity} × {formatCurrency(expense.unit_price, locale, expense.currency)}
                      </Typography>
                    </td>
                    <td className='text-end'>
                      <DualCurrencyAmount
                        amount={expense.sub_total}
                        amountBase={expense.amount_base}
                        currency={expense.currency}
                        exchangeRate={expense.exchange_rate}
                        locale={locale}
                        className='min-is-[150px] items-end'
                      />
                    </td>
                    <td>
                      <Chip
                        size='small'
                        variant='tonal'
                        color={STATUS_COLORS[expense.approval_status] || 'secondary'}
                        label={dictionary.status[expense.approval_status]}
                      />
                    </td>
                    <td className='text-end' onClick={event => event.stopPropagation()}>
                      {renderActions(expense)}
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

export default FinanceExpenseTable
