// Gives every `Skeleton animation="wave"` a brighter, brand-aware loading sweep.
// The palette variables keep it in sync with the user's selected theme color and mode.
const skeleton = {
  MuiSkeleton: {
    styleOverrides: {
      root: {
        '&.MuiSkeleton-wave': {
          backgroundColor:
            'color-mix(in srgb, var(--mui-palette-primary-main) 14%, var(--mui-palette-background-paper))',
          boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.08)',

          '&::after': {
            background:
              'linear-gradient(105deg, transparent 20%, rgb(255 255 255 / 0.12) 38%, color-mix(in srgb, var(--mui-palette-primary-main) 38%, white) 50%, rgb(255 255 255 / 0.18) 62%, transparent 80%)',
            filter: 'blur(0.5px)',
            transform: 'translateX(-125%)',
            animation: 'skeleton-wave-sweep 1.15s cubic-bezier(0.4, 0, 0.2, 1) infinite'
          }
        }
      }
    }
  }
}

export default skeleton
