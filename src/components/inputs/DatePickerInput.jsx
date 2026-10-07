'use client'

import { forwardRef } from 'react'

import CustomDatePicker from './CustomDatePicker'

const DatePickerInput = forwardRef(function DatePickerInput(
  {
    label,
    id,
    name,
    value,
    onChange,
    onBlur,
    disabled = false,
    required,
    error,
    helperText,
    mode,
    className = '',
    inputProps,
    slotProps,
    locale,
    size,
    sx,
    fullWidth,
    ...props
  },
  ref
) {
  const nativeProps = { ...slotProps?.htmlInput, ...inputProps }

  return (
    <CustomDatePicker
      {...props}
      ref={ref}
      id={id}
      name={name}
      value={value}
      locale={locale}
      label={label}
      disabled={disabled}
      required={required}
      error={error}
      helperText={helperText}
      mode={mode}
      className={className}
      size={size}
      sx={sx}
      fullWidth={fullWidth}
      inputProps={nativeProps}
      slotProps={slotProps}
      onBlur={onBlur}
      onChange={nextValue =>
        onChange?.({
          target: { name, value: nextValue },
          currentTarget: { name, value: nextValue }
        })
      }
    />
  )
})

export default DatePickerInput
