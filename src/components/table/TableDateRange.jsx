const TableDateRange = ({ start, end, className = '' }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap ${className}`.trim()}>
    <span>{start}</span>
    <i className='tabler-arrow-right shrink-0 text-sm text-textSecondary' aria-hidden='true' />
    <span>{end}</span>
  </span>
)

export default TableDateRange
