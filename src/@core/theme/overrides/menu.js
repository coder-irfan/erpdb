const menu = skin => ({
  MuiMenu: {
    defaultProps: {
      transitionDuration: 300,
      slotProps: {
        paper: {
          ...(skin === 'bordered' && { elevation: 0 }),
          sx: {
            maxHeight: 320,
            overflowY: 'auto'
          }
        }
      }
    },
    styleOverrides: {
      list: ({ theme }) => ({
        overflowX: 'auto',
        whiteSpace: 'nowrap',
        [theme.breakpoints.down('md')]: {
          paddingBlock: theme.spacing(0.5)
        }
      }),
      paper: ({ theme }) => ({
        maxHeight: 320,
        maxWidth: 'calc(100vw - 32px)',
        overflow: 'auto',
        marginBlockStart: theme.spacing(0.5),
        backgroundColor: theme.palette.mode === 'dark' ? '#151515' : '#F5F4F7',
        border: '1px solid var(--mui-palette-divider)',
        borderRadius: 'var(--mui-shape-customBorderRadius-md)',
        boxShadow: '0 10px 28px rgb(0 0 0 / 0.14)',
        ...(skin !== 'bordered' && {
          boxShadow: '0 10px 28px rgb(0 0 0 / 0.14)'
        })
      })
    }
  },
  MuiMenuItem: {
    styleOverrides: {
      root: ({ theme }) => ({
        paddingBlock: theme.spacing(1.5),
        gap: theme.spacing(2),
        color: 'var(--mui-palette-text-primary)',
        fontSize: '0.875rem',
        marginInline: theme.spacing(2),
        borderRadius: 'var(--mui-shape-borderRadius)',
        whiteSpace: 'nowrap',
        minWidth: 'max-content',
        overflowWrap: 'normal',
        '& i, & svg': {
          fontSize: '1.375rem'
        },
        '& .MuiListItemIcon-root': {
          minInlineSize: 0
        },
        '&:not(:last-of-type)': {
          marginBlockEnd: theme.spacing(0.5)
        },
        '&.Mui-selected': {
          backgroundColor: 'var(--mui-palette-primary-lightOpacity)',
          color: 'var(--mui-palette-primary-main)',
          '& .MuiListItemIcon-root': {
            color: 'var(--mui-palette-primary-main)'
          },
          '&:hover, &.Mui-focused, &.Mui-focusVisible': {
            backgroundColor: 'var(--mui-palette-primary-mainOpacity)'
          }
        },
        '&.Mui-disabled': {
          color: 'var(--mui-palette-text-disabled)',
          opacity: 0.45
        },
        [theme.breakpoints.down('md')]: {
          minHeight: 32,
          paddingBlock: theme.spacing(0.5),
          paddingInline: theme.spacing(1.5),
          gap: theme.spacing(1),
          marginInline: theme.spacing(1),
          '&:not(:last-of-type)': { marginBlockEnd: theme.spacing(0.125) },
          fontSize: theme.typography.caption.fontSize,
          '& i, & svg': { fontSize: '1rem' }
        }
      })
    }
  }
})

export default menu
