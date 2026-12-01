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
import { formatDisplayDate } from '@/utils/afghanDate'

import tableStyles from '@core/styles/table.module.css'

const STATUS_COLORS = { PAID: 'success', PARTIAL: 'warning', PENDING: 'error', REVERSED: 'error' }
const PALETTE_COLORS = new Set(['primary', 'secondary', 'success', 'error', 'info', 'warning'])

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

const FinanceIncomeTable = ({
  data,
  loading,
  busyId,
  page,
  rowsPerPage,
  locale,
  dictionary,
  canCreate,
  canUpdate,
  canMarkPaid,
  canReverse,
  canDelete,
  canPrint,
  canViewAmounts,
  onPageChange,
  onRowsPerPageChange,
  onView,
  onPrint,
  onEdit,
  onMarkPaid,
  onReverse,
  onDelete,
  onAdd
}) => {
  const displayIncomes = data.incomes.map(income => ({
    ...income,
    receipt_voucher_number:
      income.client?.company_name || income.client?.primary_contact_name || dictionary.common.notAvailable
  }))

  const renderActions = income => {
    const posted = ['PAID', 'PARTIAL'].includes(income.status)
    const immutable = posted || income.is_reversal || income.status === 'REVERSED'

    return (
      <EntityActionsMenu
        moreActionsLabel={dictionary.table.actions}
        actions={[
          { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => onView(income) },
          canPrint && {
            label: dictionary.actions.printReceipt,
            icon: 'tabler-printer',
            onClick: () => onPrint(income)
          },
          canUpdate &&
            !immutable && { label: dictionary.actions.edit, icon: 'tabler-edit', onClick: () => onEdit(income) },
          canMarkPaid &&
            !immutable && {
              label: dictionary.actions.markPaid,
              icon: 'tabler-circle-check',
              disabled: busyId === income.id,
              skipConfirmation: true,
              onClick: () => onMarkPaid(income)
            },
          canReverse &&
            posted &&
            !income.reversal && {
              label: dictionary.actions.reverse,
              icon: 'tabler-arrow-back-up',
              color: 'error',
              onClick: () => onReverse(income)
            },
          canDelete &&
            !immutable && {
              label: dictionary.actions.delete,
              icon: 'tabler-trash',
              color: 'error',
              onClick: () => onDelete(income)
            }
        ]}
      />
    )
  }

  return (
    <>
      <ResponsiveDataTable
        mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
        mobileRows={displayIncomes}
        loading={loading}
        getMobileRowId={income => income.id}
        onPrimaryClick={onView}
        renderMobilePrimary={income => (
          <div className='flex min-is-0 items-center gap-3'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded bg-successLighter text-success'>
              <i className='tabler-file-invoice' />
            </span>
            <div className='min-is-0'>
              <Tooltip title={income.client?.company_name || ''} disableHoverListener={!income.client?.company_name}>
                <Typography className='truncate font-medium'>{income.name}</Typography>
              </Tooltip>
              <Typography variant='caption' color='text.secondary' className='block truncate'>
                {income.receipt_voucher_number || dictionary.common.notAvailable}
              </Typography>
            </div>
          </div>
        )}
        renderMobileStatus={income => (
          <Chip
            size='small'
            variant='tonal'
            color={STATUS_COLORS[income.status] || 'secondary'}
            label={dictionary.status[income.status] || income.status}
          />
        )}
        renderMobileActions={renderActions}
        mobileMetadata={[
          { id: 'type', label: dictionary.table.type, render: income => income.income_type.label },
          canViewAmounts && {
            id: 'amount',
            label: dictionary.table.amounts,
            render: income => (
              <DualCurrencyAmount
                amount={income.total_amount}
                amountBase={income.amount_base}
                currency={income.currency}
                exchangeRate={income.exchange_rate}
                locale={locale}
              />
            )
          },
          canViewAmounts && {
            id: 'paid',
            label: dictionary.table.paid,
            render: income => (
              <DualCurrencyAmount
                amount={income.paid_amount}
                currency={income.currency}
                exchangeRate={income.exchange_rate}
                locale={locale}
              />
            )
          },
          canViewAmounts && {
            id: 'due',
            label: dictionary.table.due,
            render: income => (
              <DualCurrencyAmount
                amount={income.remind_amount}
                currency={income.currency}
                exchangeRate={income.exchange_rate}
                locale={locale}
              />
            )
          },
          {
            id: 'date',
            label: dictionary.table.date,
            render: income => formatDisplayDate(income.payment_date, locale)
          }
        ].filter(Boolean)}
        emptyState={{
          icon: 'tabler-cash-off',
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
                <th>{dictionary.table.incomeTitleAndClient}</th>
                <th>{dictionary.table.type}</th>
                {canViewAmounts && <th>{dictionary.table.amounts}</th>}
                {canViewAmounts && <th className='text-end'>{dictionary.table.paid}</th>}
                {canViewAmounts && <th className='text-end'>{dictionary.table.due}</th>}
                <th>{dictionary.table.date}</th>
                <th>{dictionary.table.status}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={canViewAmounts ? 8 : 5} />
              ) : data.incomes.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={canViewAmounts ? 8 : 5}
                  icon='tabler-cash-off'
                  title={dictionary.empty.title}
                  description={dictionary.empty.description}
                  actionLabel={canCreate ? dictionary.actions.add : null}
                  onAction={canCreate ? onAdd : null}
                />
              ) : (
                displayIncomes.map(income => (
                  <tr key={income.id}>
                    <td className='cursor-pointer' onClick={() => onView(income)}>
                      <div className='flex min-is-[220px] items-center gap-3'>
                        <span className='flex size-9 shrink-0 items-center justify-center rounded bg-successLighter text-success'>
                          <i className='tabler-file-invoice' />
                        </span>
                        <div className='min-is-0'>
                          <Tooltip
                            title={income.client?.company_name || ''}
                            disableHoverListener={!income.client?.company_name}
                          >
                            <Typography className='max-is-[220px] truncate font-medium'>{income.name}</Typography>
                          </Tooltip>
                          <Typography
                            variant='caption'
                            color='text.secondary'
                            className='block max-is-[220px] truncate'
                          >
                            {income.receipt_voucher_number || dictionary.common.notAvailable}
                          </Typography>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Chip
                        size='small'
                        variant='tonal'
                        label={income.income_type.label}
                        {...typeChipProps(income.income_type)}
                      />
                    </td>
                    {canViewAmounts && (
                      <td>
                        <div className='min-is-[225px]'>
                          <DualCurrencyAmount
                            amount={income.total_amount}
                            amountBase={income.amount_base}
                            currency={income.currency}
                            exchangeRate={income.exchange_rate}
                            locale={locale}
                          />
                        </div>
                      </td>
                    )}
                    {canViewAmounts && (
                      <td className='whitespace-nowrap text-end'>
                        <DualCurrencyAmount
                          amount={income.paid_amount}
                          currency={income.currency}
                          exchangeRate={income.exchange_rate}
                          locale={locale}
                          className='items-end'
                        />
                      </td>
                    )}
                    {canViewAmounts && (
                      <td className='whitespace-nowrap text-end'>
                        <DualCurrencyAmount
                          amount={income.remind_amount}
                          currency={income.currency}
                          exchangeRate={income.exchange_rate}
                          locale={locale}
                          className='items-end'
                        />
                      </td>
                    )}
                    <td className='whitespace-nowrap'>{formatDisplayDate(income.payment_date, locale)}</td>
                    <td>
                      <Chip
                        size='small'
                        variant='tonal'
                        color={STATUS_COLORS[income.status] || 'secondary'}
                        label={dictionary.status[income.status] || income.status}
                      />
                    </td>
                    <td className='text-end' onClick={event => event.stopPropagation()}>
                      {renderActions(income)}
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

export default FinanceIncomeTable
