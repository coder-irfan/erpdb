'use client'

import { useMemo } from 'react'

import Autocomplete from '@mui/material/Autocomplete'

import CustomTextField from '@core/components/mui/TextField'

const hasValue = value => value !== undefined && value !== null && value !== ''

const defaultOptionValue = option => {
  if (option && typeof option === 'object') return option.id ?? option.value ?? option.label

  return option
}

const defaultOptionLabel = option => {
  if (option && typeof option === 'object') return option.label ?? option.name ?? option.id ?? ''

  return option ?? ''
}

const SearchableSelect = ({
  options = [],
  value,
  onChange,
  getOptionLabel = defaultOptionLabel,
  getOptionValue = defaultOptionValue,
  getOptionDisabled,
  multiple = false,
  label,
  error = false,
  helperText,
  required = false,
  disabled = false,
  noOptionsText = 'No options',
  placeholder,
  className,
  fullWidth = true,
  textFieldProps = {},
  sx,
  ...autocompleteProps
}) => {
  const normalizedOptions = useMemo(() => (Array.isArray(options) ? options : []), [options])

  const selectedValue = useMemo(() => {
    if (multiple) {
      const selectedIds = Array.isArray(value) ? value : []

      return normalizedOptions.filter(option => selectedIds.some(id => String(id) === String(getOptionValue(option))))
    }

    if (!hasValue(value)) return null

    return normalizedOptions.find(option => String(getOptionValue(option)) === String(value)) || null
  }, [getOptionValue, multiple, normalizedOptions, value])

  const optionLabel = option => String(getOptionLabel(option) ?? '')

  return (
    <Autocomplete
      {...autocompleteProps}
      autoHighlight
      clearOnEscape
      className={className}
      disableCloseOnSelect={multiple}
      disabled={disabled}
      fullWidth={fullWidth}
      getOptionDisabled={getOptionDisabled}
      getOptionLabel={optionLabel}
      isOptionEqualToValue={(option, selected) => String(getOptionValue(option)) === String(getOptionValue(selected))}
      multiple={multiple}
      noOptionsText={noOptionsText}
      options={normalizedOptions}
      sx={[
        multiple && {
          '& .MuiAutocomplete-inputRoot': {
            position: 'relative',
            flexWrap: 'nowrap',
            overflowX: 'auto',
            overflowY: 'hidden',
            paddingInlineEnd: '4.75rem !important',
            scrollbarWidth: 'none',
            '&::-webkit-scrollbar': { display: 'none' }
          },
          '& .MuiAutocomplete-tag': {
            flex: '0 0 auto'
          },
          '& .MuiAutocomplete-input': {
            minInlineSize: '2.5rem'
          },
          '& .MuiAutocomplete-endAdornment': {
            position: 'absolute !important',
            insetInlineEnd: '0.5rem !important',
            top: '50% !important',
            zIndex: 1,
            display: 'flex',
            alignItems: 'center',
            transform: 'translateY(-50%)',
            backgroundColor: 'var(--mui-palette-background-paper)'
          }
        },
        sx
      ]}
      value={selectedValue}
      onChange={(_, selected, reason, details) => {
        const nextValue = multiple ? selected.map(getOptionValue) : selected ? getOptionValue(selected) : ''

        onChange?.(nextValue, selected, reason, details)
      }}
      renderInput={params => (
        <CustomTextField
          {...params}
          {...textFieldProps}
          error={error}
          helperText={helperText}
          label={label}
          placeholder={placeholder}
          required={required}
        />
      )}
    />
  )
}

export default SearchableSelect
