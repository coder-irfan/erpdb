import Skeleton from '@mui/material/Skeleton'

const TableSkeletonRows = ({ columns, rows = 5, selectionColumn = false }) =>
  Array.from({ length: rows }, (_, rowIndex) => (
    <tr key={`skeleton-row-${rowIndex}`} aria-hidden='true'>
      {Array.from({ length: columns }, (_, columnIndex) => (
        <td
          key={`skeleton-cell-${rowIndex}-${columnIndex}`}
          className={selectionColumn && columnIndex === 0 ? 'is-12' : undefined}
        >
          <Skeleton
            variant={selectionColumn && columnIndex === 0 ? 'rectangular' : 'rounded'}
            width={selectionColumn && columnIndex === 0 ? 20 : undefined}
            height={selectionColumn && columnIndex === 0 ? 20 : 24}
            animation='wave'
          />
        </td>
      ))}
    </tr>
  ))

export default TableSkeletonRows
