'use client'

import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'

import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableDateRange from '@/components/table/TableDateRange'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatDisplayDate } from '@/utils/afghanDate'

import tableStyles from '@core/styles/table.module.css'

const STATUS_COLORS = {
  PAID: 'success',
  UNPAID: 'warning',
  PARTIALLY_PAID: 'info',
  CANCELLED: 'secondary',
  OVERDUE: 'error'
}

const invoiceReference = (invoice, dictionary) => invoice.contract?.contract_number || dictionary.types.directSales

const typeLabel = (invoice, dictionary) =>
  invoice.invoice_type === 'DIRECT' ? dictionary.types.directBadge : dictionary.types.contractBadge

const InvoiceTableView = ({
  data,
  loading,
  statusUpdating,
  page,
  rowsPerPage,
  locale,
  dictionary,
  canCreate,
  canUpdate,
  canChangeStatus,
  canRecordPayment,
  canDelete,
  canPrint,
  onPageChange,
  onRowsPerPageChange,
  onView,
  onPrint,
  onPrintReceipt,
  onPay,
  onEdit,
  onDelete,
  onCancel,
  onAdd
}) => {
  const renderActions = invoice => (
    <EntityActionsMenu
      locale={locale}
      actions={[
        {
          label: dictionary.actions.viewDetails || 'View details',
          icon: 'tabler-eye',
          onClick: () => onView(invoice.id)
        },
        canPrint && { label: dictionary.actions.viewPrint, icon: 'tabler-printer', onClick: () => onPrint(invoice) },
        canPrint &&
          invoice.status.value === 'PAID' &&
          invoice.payment_incomes?.[0] && {
            label: dictionary.receipt.printAction,
            icon: 'tabler-receipt',
            onClick: () => onPrintReceipt?.(invoice.payment_incomes[0].id)
          },
        canRecordPayment &&
          Number(invoice.remaining_balance) > 0.005 &&
          !['PAID', 'CANCELLED'].includes(invoice.status.value) && {
            label: dictionary.actions.recordPayment,
            icon: 'tabler-cash',
            skipConfirmation: true,
            onClick: () => onPay(invoice)
          },
        canUpdate && {
          label: dictionary.actions.edit,
          icon: 'tabler-edit',
          onClick: () => onEdit(invoice)
        },
        canChangeStatus &&
          invoice.status.value === 'UNPAID' && {
            label: dictionary.actions.cancelInvoice,
            icon: 'tabler-file-x',
            color: 'error',
            disabled: statusUpdating === invoice.id,
            skipConfirmation: true,
            onClick: () => onCancel(invoice)
          },
        canDelete &&
          !invoice.payment_income &&
          invoice.status.value !== 'PAID' && {
            label: dictionary.actions.delete,
            icon: 'tabler-trash',
            color: 'error',
            onClick: () => onDelete(invoice)
          }
      ]}
      moreActionsLabel={dictionary.table.actions}
    />
  )

  return (
    <>
      <ResponsiveDataTable
        mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
        mobileRows={data.invoices}
        loading={loading}
        getMobileRowId={invoice => invoice.id}
        renderMobilePrimary={invoice => (
          <div className='flex min-is-0 items-center gap-3'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
              <i className='tabler-receipt' />
            </span>
            <div className='min-is-0'>
              <Typography variant='body2' className='truncate font-semibold text-primary'>
                {invoice.invoice_number}
              </Typography>
              <div className='flex min-is-0 items-center gap-1.5'>
                <Chip
                  size='small'
                  variant='tonal'
                  color={invoice.invoice_type === 'DIRECT' ? 'info' : 'primary'}
                  label={typeLabel(invoice, dictionary)}
                  className='h-5'
                />
                <Typography variant='caption' color='text.secondary' className='truncate'>
                  {invoiceReference(invoice, dictionary)}
                </Typography>
              </div>
            </div>
          </div>
        )}
        renderMobileStatus={invoice => {
          const displayStatus = invoice.is_overdue ? 'OVERDUE' : invoice.status.value

          return (
            <div className='flex flex-col items-end gap-1'>
              <Chip
                size='small'
                variant='tonal'
                color={STATUS_COLORS[displayStatus] || 'default'}
                label={
                  invoice.is_overdue
                    ? dictionary.status.OVERDUE
                    : dictionary.statusLabels?.[invoice.status.value] || invoice.status.label
                }
              />
              {invoice.status.value === 'PARTIALLY_PAID' && (
                <Typography variant='caption' color='text.secondary'>
                  {dictionary.fields.remainingBalance || 'Remaining'}:{' '}
                  <DualCurrencyAmount
                    amount={invoice.remaining_balance}
                    currency={invoice.currency}
                    exchangeRate={invoice.exchange_rate}
                    locale={locale}
                  />
                </Typography>
              )}
            </div>
          )
        }}
        renderMobileActions={renderActions}
        mobileMetadata={[
          {
            id: 'client',
            label: dictionary.table.client,
            render: invoice => {
              const clientName = invoice.client.company_name

              return <span className='truncate'>{clientName}</span>
            }
          },
          {
            id: 'issue-due',
            label: dictionary.table.issueDue,
            render: invoice => (
              <TableDateRange
                start={formatDisplayDate(invoice.issued_date, locale)}
                end={formatDisplayDate(invoice.due_date, locale)}
              />
            )
          },
          {
            id: 'amount',
            label: dictionary.table.amountCurrency,
            render: invoice => (
              <DualCurrencyAmount
                amount={invoice.amount}
                amountBase={invoice.amount_base}
                currency={invoice.currency}
                exchangeRate={invoice.exchange_rate}
                locale={locale}
              />
            )
          }
        ]}
        emptyState={{
          icon: 'tabler-receipt-off',
          title: dictionary.empty.title,
          description: dictionary.empty.description,
          actionLabel: canCreate ? dictionary.actions.create : undefined,
          onAction: canCreate ? onAdd : undefined
        }}
        onPrimaryClick={invoice => onView(invoice.id)}
      >
        <div className='no-scrollbar overflow-x-auto scroll-smooth'>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th>{dictionary.table.invoiceContract}</th>
                <th>{dictionary.table.client}</th>
                <th>{dictionary.table.issueDue}</th>
                <th className='text-end'>{dictionary.table.amountCurrency}</th>
                <th>{dictionary.table.status}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={6} />
              ) : data.invoices.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={6}
                  icon='tabler-receipt-off'
                  title={dictionary.empty.title}
                  description={dictionary.empty.description}
                  actionLabel={canCreate ? dictionary.actions.create : null}
                  onAction={canCreate ? onAdd : null}
                />
              ) : (
                data.invoices.map(invoice => {
                  const displayStatus = invoice.is_overdue ? 'OVERDUE' : invoice.status.value

                  return (
                    <tr key={invoice.id}>
                      <td className='cursor-pointer' onClick={() => onView(invoice.id)}>
                        <div className='flex min-is-[205px] items-center gap-3'>
                          <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
                            <i className='tabler-receipt' />
                          </span>
                          <div className='min-is-0'>
                            <div className='flex items-center gap-2'>
                              <Typography variant='body2' className='whitespace-nowrap font-semibold text-primary'>
                                {invoice.invoice_number}
                              </Typography>
                              <Chip
                                size='small'
                                variant='tonal'
                                color={invoice.invoice_type === 'DIRECT' ? 'info' : 'primary'}
                                label={typeLabel(invoice, dictionary)}
                                className='h-5'
                              />
                            </div>
                            <Typography variant='caption' color='text.secondary' className='block truncate'>
                              {invoiceReference(invoice, dictionary)}
                            </Typography>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className='min-is-[170px]'>
                          <Typography variant='body2' className='whitespace-nowrap font-medium'>
                            {invoice.client.company_name}
                          </Typography>
                        </div>
                      </td>
                      <td>
                        <div className='min-is-[240px]'>
                          <TableDateRange
                            start={formatDisplayDate(invoice.issued_date, locale)}
                            end={formatDisplayDate(invoice.due_date, locale)}
                            className={`text-sm ${invoice.is_overdue ? 'font-semibold text-error' : ''}`}
                          />
                        </div>
                      </td>
                      <td className='text-end'>
                        <DualCurrencyAmount
                          amount={invoice.amount}
                          amountBase={invoice.amount_base}
                          currency={invoice.currency}
                          exchangeRate={invoice.exchange_rate}
                          locale={locale}
                          className='items-end'
                        />
                      </td>
                      <td>
                        <div className='flex min-is-[150px] flex-col items-start gap-1'>
                          <Chip
                            size='small'
                            variant='tonal'
                            color={STATUS_COLORS[displayStatus] || 'default'}
                            label={
                              invoice.is_overdue
                                ? dictionary.status.OVERDUE
                                : dictionary.statusLabels?.[invoice.status.value] || invoice.status.label
                            }
                          />
                          {invoice.status.value === 'PARTIALLY_PAID' && (
                            <Typography variant='caption' color='text.secondary'>
                              {dictionary.fields.remainingBalance || 'Remaining'}:{' '}
                              <DualCurrencyAmount
                                amount={invoice.remaining_balance}
                                currency={invoice.currency}
                                exchangeRate={invoice.exchange_rate}
                                locale={locale}
                              />
                            </Typography>
                          )}
                        </div>
                      </td>
                      <td className='text-end' onClick={event => event.stopPropagation()}>
                        {renderActions(invoice)}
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
        rowsPerPageLabel={dictionary.pagination.rowsPerPage}
        ofLabel={dictionary.pagination.of}
        onPageChange={onPageChange}
        onRowsPerPageChange={onRowsPerPageChange}
      />
    </>
  )
}

export default InvoiceTableView
