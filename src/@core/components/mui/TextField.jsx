'use client'

// React Imports
import { forwardRef } from 'react'

// MUI Imports
import { styled } from '@mui/material/styles'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import TextField from '@mui/material/TextField'

const TextFieldStyled = styled(TextField)(({ theme }) => ({
  '& .MuiInputLabel-root': {
    display: 'inline-flex',
    alignItems: 'center',
    transform: 'none',
    width: 'fit-content',
    maxWidth: '100%',
    lineHeight: 1.153,
    position: 'relative',
    fontSize: theme.typography.body2.fontSize,
    marginBottom: `calc(${theme.spacing(1.5)} + 1px)`,
    fontWeight: 600,
    color: 'var(--mui-palette-text-primary)',
    '&:not(.Mui-error).MuiFormLabel-colorPrimary.Mui-focused': {
      color: 'var(--mui-palette-primary-main) !important'
    },
    '&.Mui-disabled': {
      color: 'var(--mui-palette-text-disabled)'
    },
    '&.Mui-error': {
      color: 'var(--mui-palette-error-main)'
    }
  },
  '.locale-fa &, .locale-ps &': {
    '& .MuiInputLabel-root': {
      lineHeight: 1.45
    }
  },
  '& .MuiInputBase-root': {
    backgroundColor: 'var(--mui-palette-background-paper) !important',
    border: `1px solid var(--mui-palette-customColors-inputBorder)`,
    transition: 'border-color 0.2s ease-in-out, box-shadow 0.2s ease-in-out',
    '&:not(.Mui-focused):not(.Mui-disabled):not(.Mui-error):hover': {
      borderColor: 'var(--mui-palette-action-active)',
      boxShadow: '0 0 0 3px rgb(var(--mui-palette-primary-mainChannel) / 0.08)'
    },
    '&:before, &:after': {
      display: 'none'
    },
    '&.MuiInputBase-sizeSmall': {
      borderRadius: 'var(--mui-shape-borderRadius)'
    },
    '&.Mui-error': {
      borderColor: 'var(--mui-palette-error-main)'
    },
    '&.Mui-focused': {
      '& .MuiInputBase-input:not(.MuiInputBase-readOnly):not([readonly])::placeholder': {
        transform: 'translateX(4px)'
      },
      '&:not(.Mui-error).MuiInputBase-colorPrimary': {
        borderColor: 'var(--mui-palette-primary-main)',
        boxShadow: '0 0 0 3px rgb(var(--mui-palette-primary-mainChannel) / 0.16)'
      },
      '&.MuiInputBase-colorSecondary': {
        borderColor: 'var(--mui-palette-secondary-main)'
      },
      '&.MuiInputBase-colorInfo': {
        borderColor: 'var(--mui-palette-info-main)'
      },
      '&.MuiInputBase-colorSuccess': {
        borderColor: 'var(--mui-palette-success-main)'
      },
      '&.MuiInputBase-colorWarning': {
        borderColor: 'var(--mui-palette-warning-main)'
      },
      '&.MuiInputBase-colorError': {
        borderColor: 'var(--mui-palette-error-main)'
      },
      '&.Mui-error': {
        borderColor: 'var(--mui-palette-error-main)'
      }
    },
    '&.Mui-disabled': {
      backgroundColor: 'var(--mui-palette-action-hover) !important'
    }
  },

  // Adornments
  '& .MuiInputAdornment-root': {
    marginBlockStart: '0px !important',
    '&.MuiInputAdornment-positionStart + .MuiInputBase-input:not(textarea)': {
      paddingInlineStart: '0px !important'
    }
  },
  '& .MuiInputBase-inputAdornedEnd.MuiInputBase-input': {
    paddingInlineEnd: '0px !important'
  },
  '& .MuiInputBase-sizeSmall.MuiInputBase-adornedStart:not(.MuiAutocomplete-inputRoot)': {
    paddingInlineStart: '14px'
  },
  '& .MuiInputBase-sizeSmall.MuiInputBase-adornedEnd:not(.MuiAutocomplete-inputRoot)': {
    paddingInlineEnd: '14px'
  },
  '& :not(.MuiInputBase-sizeSmall).MuiInputBase-adornedStart': {
    paddingInlineStart: '16px'
  },
  '& :not(.MuiInputBase-sizeSmall).MuiInputBase-adornedEnd': {
    paddingInlineEnd: '16px'
  },
  '& .MuiInputAdornment-sizeMedium': {
    'i, svg': {
      fontSize: '1.25rem'
    }
  },
  '& .MuiInputBase-input': {
    color: 'rgb(var(--mui-palette-text-primaryChannel) / 0.78)',
    '&::placeholder': {
      color: 'rgb(var(--mui-palette-text-primaryChannel) / 0.6)',
      opacity: 1
    },
    '&:not(textarea).MuiInputBase-inputSizeSmall': {
      padding: '7.25px 14px'
    },
    '&:not(.MuiInputBase-readOnly):not([readonly])::placeholder': {
      transition: theme.transitions.create(['opacity', 'transform'], {
        duration: theme.transitions.duration.shorter
      })
    }
  },
  '& :not(.MuiInputBase-sizeSmall).MuiInputBase-root': {
    borderRadius: '8px',
    fontSize: '16px',
    lineHeight: '1.41',
    '& .MuiInputBase-input': {
      padding: '10.8px 16px'
    },
  },
  '& .MuiFormHelperText-root': {
    lineHeight: 1.3,
    margin: theme.spacing(0.75, 0, 0),
    fontSize: '0.6875rem',
    color: 'rgb(var(--mui-palette-text-secondaryChannel) / 0.8)',
    '&.Mui-error': {
      color: 'var(--mui-palette-error-main)'
    },
    '&.Mui-disabled': {
      color: 'var(--mui-palette-text-disabled)'
    }
  },

  // For Select
  '& .MuiSelect-select.MuiInputBase-inputSizeSmall, & .MuiNativeSelect-select.MuiInputBase-inputSizeSmall': {
    '& ~ i, & ~ svg': {
      inlineSize: '1.125rem',
      blockSize: '1.125rem'
    }
  },
  '& .MuiSelect-select': {
    // lineHeight: 1.5,
    minHeight: 'unset !important',
    lineHeight: '1.4375em',
    fontSize: '0.875rem',
    '&.MuiInputBase-input': {
      paddingInlineEnd: '32px !important',
      color: 'rgb(var(--mui-palette-text-primaryChannel) / 0.78)'
    }
  },
  '& .MuiInputBase-root.MuiSelect-root-with-clear .MuiSelect-select.MuiInputBase-input': {
    paddingInlineEnd: '64px !important'
  },
  '& .MuiSelect-clearButton': {
    position: 'absolute',
    insetInlineEnd: '34px',
    zIndex: 1,
    padding: '3px',
    color: 'var(--mui-palette-text-secondary)',
    '&:hover': {
      color: 'var(--mui-palette-text-primary)',
      backgroundColor: 'var(--mui-palette-action-hover)'
    },
    '& i': {
      fontSize: '1rem'
    }
  },
  '& .Mui-focused .MuiSelect-select': {
    '& ~ i, & ~ svg': {
      insetInlineEnd: '0.9375rem'
    }
  },
  '& .MuiSelect-select:focus, & .MuiNativeSelect-select:focus': {
    backgroundColor: 'transparent'
  },

  // For Autocomplete
  '& :not(.MuiInputBase-sizeSmall).MuiAutocomplete-inputRoot': {
    paddingBlock: '5.55px',
    '& .MuiAutocomplete-input': {
      paddingInline: '8px !important',
      paddingBlock: '5.25px !important',
      fontSize: '0.875rem'
    },
    '& .MuiAutocomplete-endAdornment': {
      top: 'calc(50% - 12px)'
    }
  },
  '& .MuiAutocomplete-inputRoot.MuiInputBase-sizeSmall': {
    paddingBlock: '4.75px !important',
    paddingInlineStart: '10px',
    '& .MuiAutocomplete-input': {
      paddingInline: '3px !important',
      fontSize: '0.875rem'
    },
    [theme.breakpoints.down('sm')]: {
      paddingBlock: '0 !important'
    }
  },
  '& .MuiAutocomplete-inputRoot': {
    display: 'flex',
    gap: '0.25rem',
    '& .MuiAutocomplete-tag': {
      margin: 0
    }
  },
  '& .MuiAutocomplete-inputRoot.Mui-focused .MuiAutocomplete-endAdornment': {
    insetInlineEnd: '.9375rem'
  },

  // For Textarea
  '& .MuiInputBase-multiline': {
    '&.MuiInputBase-sizeSmall': {
      padding: '6px 14px'
    },
    '& textarea.MuiInputBase-inputSizeSmall:placeholder-shown': {
      overflowX: 'hidden'
    }
  }
}))

const CustomTextField = forwardRef((props, ref) => {
  const { size = 'small', slotProps, clearable = true, onClear, onKeyDown, onWheel, ...rest } = props

  const handleWheel = event => {
    onWheel?.(event)

    // Native number inputs change their value when the pointer scrolls over them.
    // Removing focus keeps the page scroll usable while preventing accidental steps.
    if (!event.defaultPrevented && event.target instanceof HTMLInputElement && event.target.type === 'number') {
      event.target.blur()
    }
  }

  const handleKeyDown = event => {
    onKeyDown?.(event)

    if (
      !event.defaultPrevented &&
      event.target instanceof HTMLInputElement &&
      event.target.type === 'number' &&
      ['ArrowDown', 'ArrowUp'].includes(event.key)
    ) {
      event.preventDefault()
    }
  }

  const hasSelectValue =
    rest.select && clearable && rest.value !== undefined && rest.value !== null && rest.value !== ''

  const clearSelect = event => {
    event.preventDefault()
    event.stopPropagation()

    if (onClear) {
      onClear(event)

      return
    }

    rest.onChange?.({
      target: { name: rest.name, value: '' },
      currentTarget: { name: rest.name, value: '' }
    })
  }

  const selectClearAdornment = hasSelectValue ? (
    <InputAdornment position='end'>
      {slotProps?.input?.endAdornment}
      <IconButton
        className='MuiSelect-clearButton'
        size='small'
        aria-label='Clear selection'
        onMouseDown={event => {
          event.preventDefault()
          event.stopPropagation()
        }}
        onClick={clearSelect}
      >
        <i className='tabler-x' aria-hidden='true' />
      </IconButton>
    </InputAdornment>
  ) : (
    slotProps?.input?.endAdornment
  )

  return (
    <TextFieldStyled
      size={size}
      inputRef={ref}
      {...rest}
      onKeyDown={handleKeyDown}
      onWheel={handleWheel}
      variant='filled'
      slotProps={{
        ...slotProps,
        ...((slotProps?.input || hasSelectValue) && {
          input: {
            ...slotProps?.input,
            ...(hasSelectValue
              ? {
                  className: [slotProps?.input?.className, 'MuiSelect-root-with-clear'].filter(Boolean).join(' '),
                  endAdornment: selectClearAdornment
                }
              : {})
          }
        }),
        inputLabel: { ...slotProps?.inputLabel, shrink: true }
      }}
    />
  )
})

export default CustomTextField
