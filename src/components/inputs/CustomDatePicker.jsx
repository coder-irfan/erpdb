'use client'

import { forwardRef, useId } from 'react'

import { useParams } from 'next/navigation'

import { DatePicker } from '@mui/x-date-pickers/DatePicker'
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns'
import { AdapterDateFnsJalali } from '@mui/x-date-pickers/AdapterDateFnsJalali'
import { enUS as enPickerText, faIR as faPickerText } from '@mui/x-date-pickers/locales'
import FormLabel from '@mui/material/FormLabel'

import { normalizeAppLocale } from '@/utils/afghanDate'
import {
  getDatePickerLocale,
  isoDateTimeToPickerValue,
  isoToPickerValue,
  isSolarLocale,
  pickerValueToIsoDateTime,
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
    mode = 'date',
    minDate,
    maxDate,
    locale,
    className = '',
    fullWidth = true,
    size = 'small',
    inputProps,
    slotProps,
    sx,
    slots: pickerSlots,
    ...props
  },
  ref
) {
  const params = useParams()
  const generatedId = useId()
  const language = normalizeAppLocale(locale || params?.lang)
  const solar = isSolarLocale(language)
  const Adapter = solar ? AdapterDateFnsJalali : AdapterDateFns
  const Picker = mode === 'datetime' ? DateTimePicker : DatePicker
  const inputId = id || name || `date-${generatedId}`
  const resolvedMinDate = minDate || inputProps?.min
  const resolvedMaxDate = maxDate || inputProps?.max
  const { min: _min, max: _max, ...htmlInputProps } = inputProps || {}
  const { htmlInput: _htmlInput, inputLabel, textField, ...pickerSlotProps } = slotProps || {}
  const { textField: _customTextField, ...compatiblePickerSlots } = pickerSlots || {}
  const ariaLabel = props['aria-label']
  const pickerProps = { ...props }
  const isDateTime = mode === 'datetime'

  delete pickerProps['aria-label']

  return (
    <LocalizationProvider
      key={language}
      dateAdapter={Adapter}
      adapterLocale={getDatePickerLocale(language)}
      localeText={pickerLocaleText[language]}
    >
      <div className={className}>
        {label && (
          <FormLabel
            component='label'
            htmlFor={inputId}
            required={required}
            error={error}
            disabled={disabled}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              width: 'fit-content',
              maxWidth: '100%',
              mb: 'calc(2px + 1px)',
              fontSize: theme => theme.typography.body2.fontSize,
              fontWeight: 600,
              lineHeight: 1.153,
              color: 'var(--mui-palette-text-primary)',
              '.locale-fa &, .locale-ps &': { lineHeight: 1.45 }
            }}
          >
            {label}
          </FormLabel>
        )}
        <Picker
          {...pickerProps}
          value={isDateTime ? isoDateTimeToPickerValue(value, language) : isoToPickerValue(value, language)}
          onChange={nextValue =>
            onChange?.(
              isDateTime ? pickerValueToIsoDateTime(nextValue, language) : pickerValueToIso(nextValue, language)
            )
          }
          disabled={disabled}
          minDate={isoToPickerValue(resolvedMinDate, language)}
          maxDate={isoToPickerValue(resolvedMaxDate, language)}
          format={isDateTime ? 'yyyy/MM/dd HH:mm' : 'yyyy/MM/dd'}
          {...(!isDateTime ? { views: ['year', 'month', 'day'], openTo: 'day', yearsPerRow: 3, monthsPerRow: 3 } : {})}
          desktopModeMediaQuery='@media (min-width: 768px) and (pointer: fine)'
          sx={{
            '& .MuiPickersInputBase-root': {
              backgroundColor: 'var(--mui-palette-background-paper) !important'
            },
            ...sx
          }}
          slots={compatiblePickerSlots}
          slotProps={{
            ...pickerSlotProps,
            popper: {
              placement: 'bottom-start',
              modifiers: [
                { name: 'flip', options: { padding: 12 } },
                { name: 'preventOverflow', options: { padding: 12 } }
              ],
              sx: {
                zIndex: theme => theme.zIndex.modal + 1,
                '& .MuiPaper-root': { maxWidth: 'calc(100vw - 24px)' }
              },
              ...pickerSlotProps.popper
            },
            dialog: {
              ...pickerSlotProps.dialog,
              fullWidth: false,
              maxWidth: false,
              sx: {
                '& .MuiDialog-container': { alignItems: 'center', padding: 1.5 },
                '& .MuiDialog-paper': { margin: 0, maxHeight: 'calc(100dvh - 24px)' },
                ...pickerSlotProps.dialog?.sx
              }
            },
            mobilePaper: {
              ...pickerSlotProps.mobilePaper,
              sx: {
                width: 'calc(100vw - 24px)',
                maxWidth: 380,
                maxHeight: 'calc(100dvh - 24px)',
                margin: 0,
                overflow: 'auto',
                '& .MuiPickersLayout-root': { minWidth: 0, width: '100%' },
                '& .MuiDateCalendar-root': { width: '100%', maxWidth: 360, maxHeight: 'min(336px, calc(100dvh - 112px))' },
                '& .MuiPickersSlideTransition-root': { minHeight: 230 },
                '& .MuiPickersDay-root, & .MuiPickersCalendarHeader-switchViewButton, & .MuiPickersArrowSwitcher-button':
                  {
                    minWidth: 40,
                    minHeight: 40
                  },
                ...pickerSlotProps.mobilePaper?.sx
              }
            },
            field: {
              clearable: !required && !disabled,
              ...pickerSlotProps.field
            },
            textField: {
              ...textField,
              id: inputId,
              name,
              label: undefined,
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
                },
                htmlInput: {
                  ...htmlInputProps,
                  ...(ariaLabel ? { 'aria-label': ariaLabel } : {}),
                  ...textField?.slotProps?.htmlInput
                }
              }
            }
          }}
        />
      </div>
    </LocalizationProvider>
  )
})

export default CustomDatePicker
