'use client'

import { forwardRef, useRef } from 'react'

import { CalendarClock } from 'lucide-react'

import DatePickerInput from './DatePickerInput'
import TimePickerInput from './TimePickerInput'

const pad = value => String(value).padStart(2, '0')

const normalizeValue = (value, type) => {
  if (!value) return ''

  const stringValue = String(value)

  if (type === 'date') return stringValue.slice(0, 10)
  if (type === 'time' && /^\d{2}:\d{2}/.test(stringValue)) return stringValue.slice(0, 5)
  if (type === 'datetime-local' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(stringValue)) return stringValue.slice(0, 16)

  const date = new Date(stringValue)

  if (Number.isNaN(date.getTime())) return ''
  if (type === 'time') return `${pad(date.getHours())}:${pad(date.getMinutes())}`

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const NativeDateTimeInput = forwardRef(function NativeDateTimeInput(
  {
    label,
    mode = 'date',
    type,
    id,
    name,
    value,
    onChange,
    onBlur,
    disabled,
    required,
    error,
    helperText,
    className = '',
    locale,
    size,
    sx,
    fullWidth,
    format24Hour,
    slotProps,
    inputProps,
    ...props
  },
  ref
) {
  const inputType = type || (mode === 'datetime' ? 'datetime-local' : mode === 'time' ? 'time' : 'date')
  const inputId = id || name
  const inputRef = useRef(null)

  const setInputRef = node => {
    inputRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }

  const openPicker = () => {
    if (disabled) return

    try {
      inputRef.current?.showPicker?.()
    } catch {
      inputRef.current?.focus()
    }
  }

  const sharedProps = {
    ...props,
    id: inputId,
    name,
    label,
    onChange,
    onBlur,
    disabled,
    required,
    error,
    helperText,
    className,
    locale,
    size,
    sx,
    fullWidth,
    format24Hour,
    inputProps,
    slotProps
  }

  if (value !== undefined) sharedProps.value = normalizeValue(value, inputType)

  if (inputType === 'time') return <TimePickerInput {...sharedProps} ref={ref} />
  if (inputType === 'date') return <DatePickerInput {...sharedProps} ref={ref} />
  if (inputType === 'datetime-local') return <DatePickerInput {...sharedProps} ref={ref} mode='datetime' />

  return (
    <div className={`block min-w-0 ${className}`}>
      {label && (
        <label htmlFor={inputId} className='mb-1.5 inline-flex items-center gap-1 text-xs font-semibold text-textSecondary'>
          <span>{label}</span>
          {required && <span className='inline-flex items-center font-bold leading-none text-error'>*</span>}
        </label>
      )}
      <div className='relative'>
        <input
          {...props}
          {...slotProps?.htmlInput}
          {...inputProps}
          ref={setInputRef}
          id={inputId}
          name={name}
          type={inputType}
          {...(value !== undefined ? { value: normalizeValue(value, inputType) } : {})}
          onChange={event => {
            if (!event) return
            onChange?.(event)
          }}
          onBlur={onBlur}
          onClick={openPicker}
          disabled={disabled}
          required={required}
          aria-invalid={error || undefined}
          className={`bidi-ltr h-9 w-full rounded-lg border bg-backgroundPaper px-2.5 pe-10 text-sm font-medium text-textPrimary outline-none transition-all [color-scheme:light] focus:border-primary focus:ring-2 focus:ring-primary/30 disabled:pointer-events-none disabled:bg-backgroundDefault disabled:opacity-30 dark:[color-scheme:dark] ${
            error ? 'border-error' : 'border-divider'
          }`}
        />
        <button
          type='button'
          disabled={disabled}
          onClick={openPicker}
          className='absolute end-1.5 top-1 flex size-7 items-center justify-center rounded-md bg-backgroundPaper text-textSecondary transition-colors hover:bg-actionHover hover:text-primary disabled:pointer-events-none disabled:opacity-30'
          aria-label={`Open ${label || 'date and time'} picker`}
        >
          <CalendarClock size={16} strokeWidth={1.8} />
        </button>
      </div>
      {helperText && (
        <span className={`mt-1 block text-[11px] ${error ? 'text-error' : 'text-textSecondary/80'}`}>{helperText}</span>
      )}
    </div>
  )
})

export default NativeDateTimeInput
