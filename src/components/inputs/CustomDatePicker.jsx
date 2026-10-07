'use client'

import { forwardRef, useId } from 'react'

import { useParams } from 'next/navigation'

import { DatePicker } from '@mui/x-date-pickers/DatePicker'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns'
import { AdapterDateFnsJalali } from '@mui/x-date-pickers/AdapterDateFnsJalali'
import { enUS as enPickerText, faIR as faPickerText } from '@mui/x-date-pickers/locales'

import { normalizeAppLocale } from '@/utils/afghanDate'
import {
  getDatePickerLocale,
  isoToPickerValue,
  isSolarLocale,
  pickerValueToIso
} from '@/utils/dateConversion'

const pickerLocaleText = {
  en: enPickerText.components.MuiLocalizationProvider.defaultProps.localeText,
  fa: faPickerText.components.MuiLocalizationProvider.defaultProps.localeText,
  ps: faPickerText.components.MuiLocalizationProvider.defaultProps.localeText
}

const CustomDatePicker = forwardRef(function CustomDatePicker(
  {
    id,
    name,
    value,
    onChange,
    onBlur,
    label,
    error = false,
    helperText,
    required = false,
    disabled = false,
    minDate,
    maxDate,
    locale,
    className = '',
    fullWidth = true,
    size = 'small',
    inputProps,
    slotProps,
    sx,
    ...props
  },
  ref
) {
  const params = useParams()
  const generatedId = useId()
  const language = normalizeAppLocale(locale || params?.lang)
  const solar = isSolarLocale(language)
  const Adapter = solar ? AdapterDateFnsJalali : AdapterDateFns
  const inputId = id || name || `date-${generatedId}`
  const resolvedMinDate = minDate || inputProps?.min
  const resolvedMaxDate = maxDate || inputProps?.max
  const { min: _min, max: _max, ...htmlInputProps } = inputProps || {}
  const { htmlInput: _htmlInput, inputLabel, textField, ...pickerSlotProps } = slotProps || {}
  const ariaLabel = props['aria-label']
  const pickerProps = { ...props }

  delete pickerProps['aria-label']

  return (
    <LocalizationProvider
      key={language}
      dateAdapter={Adapter}
      adapterLocale={getDatePickerLocale(language)}
      localeText={pickerLocaleText[language]}
    >
      <DatePicker
        {...pickerProps}
        value={isoToPickerValue(value, language)}
        onChange={nextValue => onChange?.(pickerValueToIso(nextValue, language))}
        disabled={disabled}
        minDate={isoToPickerValue(resolvedMinDate, language)}
        maxDate={isoToPickerValue(resolvedMaxDate, language)}
        format='yyyy/MM/dd'
        sx={sx}
        slotProps={{
          ...pickerSlotProps,
          field: {
            clearable: !required && !disabled,
            ...pickerSlotProps.field
          },
          textField: {
            ...textField,
            id: inputId,
            name,
            label,
            required,
            error,
            helperText,
            disabled,
            fullWidth,
            size,
            className: `${className} ${textField?.className || ''}`.trim(),
            onBlur,
            inputRef: ref,
            slotProps: {
              ...textField?.slotProps,
              inputLabel: {
                ...inputLabel,
                ...textField?.slotProps?.inputLabel
              }
            },
            inputProps: {
              ...htmlInputProps,
              ...(ariaLabel ? { 'aria-label': ariaLabel } : {}),
              ...textField?.inputProps
            }
          }
        }}
      />
    </LocalizationProvider>
  )
})

export default CustomDatePicker
