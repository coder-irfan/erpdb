'use client'

import { forwardRef, useId, useRef } from 'react'

import { CalendarDays } from 'lucide-react'

const normalizeDate = value => {
  if (!value) return ''

  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)

  const date = value instanceof Date ? value : new Date(value)

  if (Number.isNaN(date.getTime())) return ''

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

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
    className = '',
    inputProps,
    slotProps,
    locale: _locale,
    size: _size,
    sx: _sx,
    fullWidth: _fullWidth,
    ...props
  },
  ref
) {
  const generatedId = useId()
  const inputId = id || name || `date-${generatedId}`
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

  const nativeProps = { ...slotProps?.htmlInput, ...inputProps }

  return (
    <div className={`block min-w-0 ${className}`}>
      {label && (
        <label htmlFor={inputId} className='mb-1 inline-flex items-center gap-1 text-xs font-medium text-textSecondary'>
          <span>{label}</span>
          {required && <span className='inline-flex items-center font-bold leading-none text-error'>*</span>}
        </label>
      )}
      <div
        className={`relative flex h-9 items-center rounded-lg border bg-backgroundPaper transition-all focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30 ${
          error ? 'border-error' : 'border-divider'
        } ${disabled ? 'pointer-events-none border-divider bg-backgroundDefault opacity-30' : 'hover:border-primary/60'}`}
      >
        <input
          {...props}
          {...nativeProps}
          ref={setInputRef}
          id={inputId}
          name={name}
          type='date'
          {...(value !== undefined ? { value: normalizeDate(value) } : {})}
          disabled={disabled}
          required={required}
          aria-invalid={error || undefined}
          aria-describedby={helperText ? `${inputId}-helper` : undefined}
          onChange={event => {
            if (!event) return
            onChange?.(event)
          }}
          onBlur={onBlur}
          onClick={openPicker}
          className='h-full w-full cursor-pointer bg-transparent px-3 pe-10 text-sm font-medium text-textPrimary outline-none [color-scheme:dark]'
        />
        <button
          type='button'
          disabled={disabled}
          onClick={openPicker}
          className='absolute end-1.5 flex size-7 items-center justify-center rounded-md bg-backgroundPaper text-textSecondary transition-colors hover:bg-actionHover hover:text-primary'
          aria-label={`Open ${label || 'date'} picker`}
        >
          <CalendarDays size={16} strokeWidth={1.8} />
        </button>
      </div>
      {helperText && (
        <span id={`${inputId}-helper`} className={`mt-1 block text-xs ${error ? 'text-error' : 'text-textSecondary'}`}>
          {helperText}
        </span>
      )}
    </div>
  )
})

export default DatePickerInput
