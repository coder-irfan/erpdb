'use client'

import { forwardRef, useId } from 'react'

import { useParams } from 'next/navigation'

import { DatePicker } from '@mui/x-date-pickers/DatePicker'
import { MobileDateTimePicker } from '@mui/x-date-pickers/MobileDateTimePicker'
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

  // The desktop DateTimePicker deliberately renders its calendar and clock side by side.
  // Use the stepped picker for date-time values so the reusable field stays compact: a
  // date is picked first, then its time, rather than showing two large controls at once.
  const Picker = mode === 'datetime' ? MobileDateTimePicker : DatePicker
  const inputId = id || name || `date-${generatedId}`
  const resolvedMinDate = minDate || inputProps?.min
  const resolvedMaxDate = maxDate || inputProps?.max
  const { min: _min, max: _max, ...htmlInputProps } = inputProps || {}
  const { htmlInput: _htmlInput, inputLabel, textField, ...pickerSlotProps } = slotProps || {}
  const { textField: _customTextField, ...compatiblePickerSlots } = pickerSlots || {}
  const ariaLabel = props['aria-label']
  const pickerProps = { ...props }
  const isDateTime = mode === 'datetime'
  const isMonthPicker = mode === 'month'
  const pickerWidth = isDateTime ? 304 : isMonthPicker ? 360 : 304
  const calendarWidth = isMonthPicker ? 352 : 296

  const pickerValue = isDateTime
    ? isoDateTimeToPickerValue(value, language)
    : isoToPickerValue(isMonthPicker && value ? `${value}-01` : value, language)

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
          value={pickerValue}
          onChange={nextValue =>
            onChange?.(
              isDateTime
                ? pickerValueToIsoDateTime(nextValue, language)
                : isMonthPicker
                  ? pickerValueToIso(nextValue, language).slice(0, 7)
                  : pickerValueToIso(nextValue, language)
            )
          }
          disabled={disabled}
          minDate={isoToPickerValue(resolvedMinDate, language)}
          maxDate={isoToPickerValue(resolvedMaxDate, language)}
          format={isDateTime ? 'yyyy/MM/dd HH:mm' : isMonthPicker ? 'yyyy/MM' : 'yyyy/MM/dd'}
          {...(!isDateTime
            ? {
                views: isMonthPicker ? ['year', 'month'] : ['year', 'month', 'day'],
                openTo: isMonthPicker ? 'month' : 'day',
                yearsPerRow: 3,
                monthsPerRow: 3
              }
            : {})}
          {...(isDateTime ? { ampm: false } : {})}
          closeOnSelect={isDateTime ? true : undefined}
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
                '& .MuiPaper-root': {
                  maxWidth: 'calc(100vw - 24px)',
                  maxHeight: 'calc(100dvh - 24px)',
                  overflow: 'auto'
                },
                '& .MuiPickersLayout-root': {
                  minWidth: 0,
                  width: pickerWidth,
                  maxWidth: '100%'
                },
                '& .MuiPickersLayout-contentWrapper': {
                  maxHeight: 'calc(100dvh - 40px)',
                  overflowY: 'auto',
                  ...(isDateTime ? { flexDirection: 'column', alignItems: 'center', rowGap: 4 } : {})
                },
                '& .MuiPickersToolbar-root': { minHeight: 0, padding: '10px 14px 6px' },
                '& .MuiPickersToolbar-content': { padding: 0 },
                '& .MuiDateCalendar-root': { width: calendarWidth, height: 288, maxHeight: 288 },
                ...(isMonthPicker && {
                  '& .MuiMonthCalendar-root': { width: calendarWidth },
                  '& .MuiMonthCalendar-button': { minWidth: 96 }
                }),
                '& .MuiPickersCalendarHeader-root': { minHeight: 36, marginTop: 0, paddingLeft: 6, paddingRight: 6 },
                '& .MuiPickersArrowSwitcher-root': { columnGap: 4 },
                '& .MuiDayCalendar-weekContainer': { margin: '1px 0' },
                '& .MuiPickersDay-root, & .MuiPickersCalendarHeader-switchViewButton, & .MuiPickersArrowSwitcher-button':
                  {
                    minWidth: 32,
                    minHeight: 32,
                    width: 32,
                    height: 32
                  },
                '& .MuiPickersDay-dayWithMargin': { margin: '0 2px' },
                '& .MuiTimeClock-root': { width: 248, height: 248 },
                '& .MuiMultiSectionDigitalClock-root': {
                  width: 288,
                  minWidth: 288,
                  maxHeight: 144,
                  flex: '0 0 288px',
                  overflow: 'hidden'
                },
                '& .MuiMultiSectionDigitalClockSection-root': {
                  width: 144,
                  minWidth: 144,
                  maxHeight: 144,
                  flex: '1 1 0'
                },
                '& .MuiDigitalClock-root': { width: 288, maxHeight: 144, flex: '0 0 288px' },
                '& .MuiPickersActionBar-root': { padding: '6px 10px 8px' }
              },
              ...pickerSlotProps.popper
            },
            dialog: {
              ...pickerSlotProps.dialog,
              fullWidth: false,
              maxWidth: false,
              sx: {
                '& .MuiDialog-container': { alignItems: 'center', padding: 1.5 },
                '& .MuiDialog-paper': { margin: 0, maxHeight: 'calc(100dvh - 24px)', overflow: 'auto' },
                ...pickerSlotProps.dialog?.sx
              }
            },
            mobilePaper: {
              ...pickerSlotProps.mobilePaper,
              sx: {
                width: 'calc(100vw - 24px)',
                maxWidth: 340,
                maxHeight: 'calc(100dvh - 24px)',
                margin: 0,
                overflow: 'auto',
                '& .MuiPickersLayout-root': { minWidth: 0, width: '100%' },
                '& .MuiPickersToolbar-root': { minHeight: 0, padding: '8px 12px 4px' },
                '& .MuiPickersLayout-contentWrapper': {
                  maxHeight: 'calc(100dvh - 88px)',
                  overflowY: 'auto',
                  ...(isDateTime ? { flexDirection: 'column', alignItems: 'center', rowGap: 4 } : {})
                },
                '& .MuiDateCalendar-root': {
                  width: '100%',
                  maxWidth: 304,
                  height: 288,
                  maxHeight: 'min(288px, calc(100dvh - 112px))'
                },
                '& .MuiPickersCalendarHeader-root': { minHeight: 36, marginTop: 0, paddingLeft: 4, paddingRight: 4 },
                '& .MuiPickersArrowSwitcher-root': { columnGap: 4 },
                '& .MuiPickersSlideTransition-root': { minHeight: 206 },
                '& .MuiDayCalendar-weekContainer': { margin: '1px 0' },
                '& .MuiPickersDay-root, & .MuiPickersCalendarHeader-switchViewButton, & .MuiPickersArrowSwitcher-button':
                  {
                    minWidth: 32,
                    minHeight: 32,
                    width: 32,
                    height: 32
                  },
                '& .MuiPickersDay-dayWithMargin': { margin: '0 2px' },
                '& .MuiTimeClock-root': { width: 248, height: 248, flexShrink: 0 },
                '& .MuiMultiSectionDigitalClock-root': {
                  width: 272,
                  minWidth: 272,
                  maxHeight: 272,
                  flex: '0 0 272px',
                  overflow: 'hidden'
                },
                '& .MuiMultiSectionDigitalClockSection-root': {
                  width: 136,
                  minWidth: 136,
                  maxHeight: 272,
                  flex: '1 1 0',
                  scrollbarWidth: 'none',
                  '&::-webkit-scrollbar': { display: 'none' }
                },
                '& .MuiDigitalClock-root': { width: 272, maxHeight: 272, flex: '0 0 272px', scrollbarWidth: 'none' },
                '& .MuiDigitalClock-root::-webkit-scrollbar': { display: 'none' },
                '& .MuiMultiSectionDigitalClock-root .MuiMultiSectionDigitalClockSection-item, & .MuiDigitalClock-root .MuiDigitalClock-item': {
                  color: 'var(--mui-palette-text-primary) !important',
                  opacity: '1 !important',
                  '&.Mui-disabled': { color: 'var(--mui-palette-text-disabled) !important' }
                },
                '& .MuiMultiSectionDigitalClock-root .MuiMultiSectionDigitalClockSection-item.Mui-selected, & .MuiDigitalClock-root .MuiDigitalClock-item.Mui-selected': {
                  backgroundColor: 'var(--mui-palette-primary-main) !important',
                  color: 'var(--mui-palette-primary-contrastText) !important',
                  fontWeight: 700,
                  '&:hover, &:focus-visible': {
                    backgroundColor: 'var(--mui-palette-primary-dark) !important',
                    color: 'var(--mui-palette-primary-contrastText) !important'
                  }
                },
                '& .MuiPickersActionBar-root': { padding: '5px 8px 7px' },
                ...pickerSlotProps.mobilePaper?.sx
              }
            },
            actionBar: {
              ...pickerSlotProps.actionBar,
              ...(isDateTime ? { actions: [] } : {})
            },
            toolbar: {
              ...pickerSlotProps.toolbar,
              ...(isDateTime ? { hidden: true } : {})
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
