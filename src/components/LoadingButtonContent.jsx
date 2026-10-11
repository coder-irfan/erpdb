// MUI Imports
import CircularProgress from '@mui/material/CircularProgress'

const LoadingButtonContent = ({ loading, loadingLabel = 'Please wait...', children }) => (
  <span className='inline-grid min-h-6 place-items-center' aria-label={loading ? loadingLabel : undefined} aria-busy={loading}>
    <span className={loading ? 'invisible col-start-1 row-start-1' : 'col-start-1 row-start-1'}>{children}</span>
    {loading && <CircularProgress className='col-start-1 row-start-1' size={18} color='inherit' />}
  </span>
)

export default LoadingButtonContent
