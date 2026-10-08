import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'

const TableEmptyStateRow = ({
  colSpan,
  icon = 'tabler-file-x',
  title,
  description,
  actionLabel,
  onAction,
  compact = false
}) => (
  <tr data-empty-state='true' className='!bg-transparent hover:!bg-transparent'>
    <td colSpan={colSpan} className='!p-0'>
      <div className={`flex flex-col items-center justify-center px-4 text-center ${compact ? 'py-7' : 'py-10'}`}>
        <div
          className={`flex items-center justify-center rounded-full bg-primaryLighter text-primary ${compact ? 'mb-3 size-12' : 'mb-4 size-16'}`}
        >
          <i className={`${icon} ${compact ? 'text-3xl' : 'text-5xl'} opacity-70`} />
        </div>
        <Typography variant='h6' color='text.primary'>
          {title}
        </Typography>
        {description && (
          <Typography color='text.secondary' className='mt-1 max-is-[460px]'>
            {description}
          </Typography>
        )}
        {actionLabel && onAction && (
          <Button
            variant='tonal'
            color='secondary'
            startIcon={<i className='tabler-plus' />}
            onClick={onAction}
            className='mt-5'
          >
            {actionLabel}
          </Button>
        )}
      </div>
    </td>
  </tr>
)

export default TableEmptyStateRow
