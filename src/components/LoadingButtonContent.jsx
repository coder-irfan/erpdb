// MUI Imports
import CircularProgress from '@mui/material/CircularProgress'

const LoadingButtonContent = ({ loading, loadingLabel = 'Please wait...', children }) => (
  <span className='flex items-center justify-center' aria-label={loading ? loadingLabel : undefined}>
    {loading ? <CircularProgress size={18} color='inherit' /> : children}
  </span>
)

export default LoadingButtonContent
