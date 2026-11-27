// Gives every `Skeleton animation="wave"` a brighter, neutral loading sweep.
// Mixing with the paper color keeps the gray appropriate in both color modes.
const skeleton = {
  MuiSkeleton: {
    styleOverrides: {
      root: {
        '&.MuiSkeleton-wave': {
          backgroundColor:
            'color-mix(in srgb, var(--mui-palette-text-primary) 12%, var(--mui-palette-background-paper))',
          boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.08)',

          '&::after': {
            background:
              'linear-gradient(105deg, transparent 20%, rgb(255 255 255 / 0.12) 38%, color-mix(in srgb, var(--mui-palette-text-primary) 20%, var(--mui-palette-background-paper)) 50%, rgb(255 255 255 / 0.18) 62%, transparent 80%)',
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
