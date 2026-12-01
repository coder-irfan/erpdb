'use client'

import Chip from '@mui/material/Chip'
import Checkbox from '@mui/material/Checkbox'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { useCurrency } from '@/contexts/CurrencyContext'
import { formatDisplayDate } from '@/utils/afghanDate'

import tableStyles from '@core/styles/table.module.css'

const PALETTE_COLORS = new Set(['primary', 'secondary', 'success', 'error', 'info', 'warning'])

const STATUS_COLORS = {
  DRAFT: 'secondary',
  PENDING_APPROVAL: 'warning',
  APPROVED: 'info',
  PAID: 'success',
  REJECTED: 'error',
  REVERSED: 'error'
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

const expenseTitle = expense => (expense.is_reversal ? expense.reversal_of?.details || '—' : expense.details || '—')

const quantityAndUnitPrice = (expense, formatHistoricalCurrency, locale) =>
  `${expense.quantity} × ${formatHistoricalCurrency(
    Math.abs(Number(expense.unit_price || 0)),
    locale,
    expense.currency,
    expense.exchange_rate
  )}`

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
  canViewAmounts,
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
  onManageReceipt,
  onAdd,
  selectedIds,
  onSelectionChange
}) => {
  const { formatHistoricalCurrency } = useCurrency()

  const displayExpenses = data.expenses.map(expense => ({
    ...expense,
    voucher_number: expense.vendor_payee || dictionary.common.notAvailable
  }))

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
        canUpdate && {
          label: expense.receipt_url ? dictionary.actions.manageReceipt : dictionary.actions.addReceipt,

          // `tabler-paperclip-plus` is not bundled in the installed Tabler set.
          // Keep the supported paperclip icon and make the action text describe
          // whether a receipt already exists.
          icon: 'tabler-paperclip',
          color: expense.receipt_url ? 'primary' : 'secondary',
          onClick: () => onManageReceipt(expense)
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
            icon: 'tabler-receipt-refund',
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
        mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
        mobileRows={displayExpenses}
        loading={loading}
        getMobileRowId={expense => expense.id}
        onPrimaryClick={onView}
        renderMobilePrimary={expense => (
          <div className='flex min-is-0 items-center gap-3'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded bg-errorLighter text-error'>
              <i className='tabler-file-invoice' />
            </span>
            <div className='min-is-0'>
              <Typography className='truncate font-medium'>{expenseTitle(expense)}</Typography>
              <Typography variant='caption' color='text.secondary'>
                {expense.voucher_number || '—'}
              </Typography>
            </div>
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
          canViewAmounts && {
            id: 'quantity',
            label: dictionary.table.quantity,
            render: expense => quantityAndUnitPrice(expense, formatHistoricalCurrency, locale)
          },
          canViewAmounts && {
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
          },
          {
            id: 'date',
            label: dictionary.table.date,
            render: expense => formatDisplayDate(expense.expense_date, locale)
          }
        ].filter(Boolean)}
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
                <th className='is-12'>
                  <Checkbox
                    size='small'
                    checked={data.expenses.length > 0 && data.expenses.every(item => selectedIds.includes(item.id))}
                    indeterminate={
                      data.expenses.some(item => selectedIds.includes(item.id)) &&
                      !data.expenses.every(item => selectedIds.includes(item.id))
                    }
                    onChange={event =>
                      onSelectionChange(event.target.checked ? data.expenses.map(item => item.id) : [])
                    }
                    inputProps={{ 'aria-label': 'Select all visible expenses' }}
                  />
                </th>
                <th>{dictionary.table.expenseTitleAndVendor}</th>
                <th>{dictionary.table.type}</th>
                {canViewAmounts && <th>{dictionary.table.quantity}</th>}
                {canViewAmounts && <th className='text-end'>{dictionary.table.subtotal}</th>}
                <th>{dictionary.table.date}</th>
                <th>{dictionary.table.status}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={canViewAmounts ? 8 : 6} selectionColumn />
              ) : data.expenses.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={canViewAmounts ? 8 : 6}
                  icon='tabler-receipt-off'
                  title={dictionary.empty.title}
                  description={dictionary.empty.description}
                  actionLabel={canCreate ? dictionary.actions.add : null}
                  onAction={canCreate ? onAdd : null}
                />
              ) : (
                displayExpenses.map(expense => (
                  <tr key={expense.id}>
                    <td onClick={event => event.stopPropagation()}>
                      <Checkbox
                        size='small'
                        checked={selectedIds.includes(expense.id)}
                        onChange={event =>
                          onSelectionChange(
                            event.target.checked
                              ? [...selectedIds, expense.id]
                              : selectedIds.filter(id => id !== expense.id)
                          )
                        }
                        inputProps={{ 'aria-label': `Select ${expenseTitle(expense) || expense.voucher_number}` }}
                      />
                    </td>
                    <td className='cursor-pointer' onClick={() => onView(expense)}>
                      <div className='flex min-is-[230px] items-center gap-3'>
                        <span className='flex size-9 shrink-0 items-center justify-center rounded bg-errorLighter text-error'>
                          <i className='tabler-file-invoice' />
                        </span>
                        <div className='min-is-0'>
                          <Typography className='max-is-[240px] truncate font-medium'>
                            {expenseTitle(expense)}
                          </Typography>
                          <Tooltip title={expense.voucher_number || ''}>
                            <Typography
                              variant='caption'
                              color='text.secondary'
                              className='block max-is-[240px] truncate'
                            >
                              {expense.voucher_number || '—'}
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
                    {canViewAmounts && (
                      <td>
                        <Typography variant='body2' className='min-is-[170px] whitespace-nowrap'>
                          {quantityAndUnitPrice(expense, formatHistoricalCurrency, locale)}
                        </Typography>
                      </td>
                    )}
                    {canViewAmounts && (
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
                    )}
                    <td className='whitespace-nowrap'>{formatDisplayDate(expense.expense_date, locale)}</td>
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
