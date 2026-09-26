const backdrop = {
  MuiBackdrop: {
    styleOverrides: {
      root: {
        '&:not(.MuiBackdrop-invisible)': {
          backgroundColor: 'rgb(15 23 42 / 52%)',
          backdropFilter: 'none',
          WebkitBackdropFilter: 'none'
        }
      }
    }
  }
}

export default backdrop
