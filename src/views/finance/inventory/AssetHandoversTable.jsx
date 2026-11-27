'use client'

import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'

import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatDisplayDate } from '@/utils/afghanDate'

import tableStyles from '@core/styles/table.module.css'

const statusInfo = status => {
  if (status === 'REVERSED') return { color: 'secondary', label: dictionary => dictionary.handover.reversed }
  if (status === 'PARTIALLY_REVERSED')
    return { color: 'warning', label: dictionary => dictionary.handover.partiallyReversed }
  if (status === 'APPROVED') return { color: 'success', label: dictionary => dictionary.handover.approved }

  return { color: 'warning', label: dictionary => dictionary.handover.pending }
}

const AssetHandoversTable = ({
  data,
  loading,
  page,
  rowsPerPage,
  locale,
  dictionary,
  canPrint,
  canManage,
  onPageChange,
  onRowsPerPageChange,
  onView,
  onPrint,
  onEdit,
  onDelete,
  onApprove,
  onReturn,
  onCreate
}) => {
  const renderActions = handover => (
    <EntityActionsMenu
      locale={locale}
      actions={[
        { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => onView(handover.id) },
        canPrint && {
          label: dictionary.actions.printHandover,
          icon: 'tabler-printer',
          onClick: () => onPrint(handover.id)
        },
        canManage &&
          handover.status === 'PENDING' && {
            label: dictionary.actions.edit,
            icon: 'tabler-edit',
            onClick: () => onEdit(handover.id)
          },
        canManage &&
          handover.status === 'PENDING' && {
            label: dictionary.handover.approve,
            icon: 'tabler-check',
            onClick: () => onApprove(handover.id)
          },
        canManage &&
          handover.status === 'PENDING' && {
            label: dictionary.actions.delete,
            icon: 'tabler-trash',
            color: 'error',
            onClick: () => onDelete(handover.id)
          },
        canManage &&
          ['APPROVED', 'PARTIALLY_REVERSED'].includes(handover.status) && {
            label: dictionary.handover.returnAssets,
            icon: 'tabler-package-export',
            color: 'warning',
            onClick: () => onReturn(handover.id)
          }
      ]}
      moreActionsLabel={dictionary.table.actions}
    />
  )

  return (
    <>
      <ResponsiveDataTable
        mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
        mobileRows={data.handovers}
        loading={loading}
        getMobileRowId={handover => handover.id}
        onPrimaryClick={handover => onView(handover.id)}
        renderMobilePrimary={handover => (
          <div className='flex min-is-0 items-center gap-3'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
              <i className='tabler-file-certificate' />
            </span>
            <div className='min-is-0'>
              <Typography variant='body2' className='truncate font-semibold text-primary'>
                {handover.handover_number}
              </Typography>
              <Typography variant='caption' color='text.secondary' className='block truncate'>
                {handover.staff?.full_name || '—'}
              </Typography>
            </div>
          </div>
        )}
        renderMobileStatus={handover => (
          <Chip
            size='small'
            variant='tonal'
            color={statusInfo(handover.status).color}
            label={statusInfo(handover.status).label(dictionary)}
          />
        )}
        renderMobileActions={renderActions}
        mobileMetadata={[
          {
            id: 'issued-date',
            label: dictionary.handover.issuedDate,
            render: handover => formatDisplayDate(handover.issued_at, locale)
          },
          { id: 'staff', label: dictionary.handover.issuedTo, render: handover => handover.staff?.position || '—' },
          { id: 'assets', label: dictionary.handover.itemCount, render: handover => handover.items?.length || 0 }
        ]}
        emptyState={{
          icon: 'tabler-file-certificate',
          title: dictionary.handover.empty.title,
          description: dictionary.handover.empty.description,
          actionLabel: onCreate ? dictionary.handover.new : undefined,
          onAction: onCreate
        }}
      >
        <div className='no-scrollbar overflow-x-auto scroll-smooth'>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th>{dictionary.handover.reference}</th>
                <th>{dictionary.handover.issuedTo}</th>
                <th>{dictionary.handover.issuedDate}</th>
                <th className='text-end'>{dictionary.handover.itemCount}</th>
                <th>{dictionary.table.status}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={6} />
              ) : data.handovers.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={6}
                  icon='tabler-file-certificate'
                  title={dictionary.handover.empty.title}
                  description={dictionary.handover.empty.description}
                  actionLabel={onCreate ? dictionary.handover.new : null}
                  onAction={onCreate}
                />
              ) : (
                data.handovers.map(handover => (
                  <tr key={handover.id}>
                    <td className='cursor-pointer' onClick={() => onView(handover.id)}>
                      <div className='flex min-is-[145px] items-center gap-3'>
                        <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
                          <i className='tabler-file-certificate' />
                        </span>
                        <Typography className='whitespace-nowrap font-semibold text-primary'>
                          {handover.handover_number}
                        </Typography>
                      </div>
                    </td>
                    <td>
                      <div className='min-is-[180px]'>
                        <Typography className='font-medium'>{handover.staff?.full_name || '—'}</Typography>
                        <Typography variant='caption' color='text.secondary'>
                          {handover.staff?.position || '—'}
                        </Typography>
                      </div>
                    </td>
                    <td className='whitespace-nowrap'>{formatDisplayDate(handover.issued_at, locale)}</td>
                    <td className='text-end'>{handover.items?.length || 0}</td>
                    <td>
                      <Chip
                        size='small'
                        variant='tonal'
                        color={statusInfo(handover.status).color}
                        label={statusInfo(handover.status).label(dictionary)}
                      />
                    </td>
                    <td className='text-end'>{renderActions(handover)}</td>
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
        rowsPerPageOptions={[10, 25, 50]}
        rowsPerPageLabel={dictionary.common.rowsPerPage}
        ofLabel={dictionary.common.of}
        onPageChange={onPageChange}
        onRowsPerPageChange={onRowsPerPageChange}
      />
    </>
  )
}

export default AssetHandoversTable
