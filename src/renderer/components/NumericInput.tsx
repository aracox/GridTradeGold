/**
 * NumericInput — a text input that displays numbers with comma separators.
 * Internally stores a raw number; shows formatted string while not focused,
 * strips commas and reformats on blur.
 */
import React, { useState, useEffect, useRef } from 'react'

interface NumericInputProps {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  decimals?: number   // decimal places to allow (default 0)
  className?: string
  disabled?: boolean
  placeholder?: string
}

function formatWithCommas(value: number, decimals: number): string {
  if (isNaN(value)) return ''
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })
}

function parseRaw(str: string): number {
  // strip all commas and spaces, then parse
  return parseFloat(str.replace(/,/g, '').replace(/\s/g, ''))
}

export function NumericInput({
  value,
  onChange,
  min,
  max,
  step,
  decimals = 0,
  className = 'input',
  disabled = false,
  placeholder
}: NumericInputProps) {
  const [displayValue, setDisplayValue] = useState(formatWithCommas(value, decimals))
  const [focused, setFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Sync display when external value changes (e.g. Reset button)
  useEffect(() => {
    if (!focused) {
      setDisplayValue(formatWithCommas(value, decimals))
    }
  }, [value, focused, decimals])

  const handleFocus = () => {
    setFocused(true)
    // Show raw number without commas for easy editing
    setDisplayValue(isNaN(value) ? '' : String(value))
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    // Allow digits, commas, dots, minus
    if (/^-?[\d,]*\.?\d*$/.test(raw) || raw === '' || raw === '-') {
      setDisplayValue(raw)
      const parsed = parseRaw(raw)
      if (!isNaN(parsed)) {
        const clamped = min !== undefined && parsed < min ? min
                      : max !== undefined && parsed > max ? max
                      : parsed
        onChange(clamped)
      }
    }
  }

  const handleBlur = () => {
    setFocused(false)
    const parsed = parseRaw(displayValue)
    if (isNaN(parsed)) {
      setDisplayValue(formatWithCommas(value, decimals))
    } else {
      const clamped = min !== undefined && parsed < min ? min
                    : max !== undefined && parsed > max ? max
                    : parsed
      onChange(clamped)
      setDisplayValue(formatWithCommas(clamped, decimals))
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (step && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
      const delta = e.key === 'ArrowUp' ? step : -step
      const next = (value || 0) + delta
      const clamped = min !== undefined && next < min ? min
                    : max !== undefined && next > max ? max
                    : next
      onChange(clamped)
      setDisplayValue(focused ? String(clamped) : formatWithCommas(clamped, decimals))
    }
  }

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="numeric"
      className={className}
      value={displayValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      disabled={disabled}
      placeholder={placeholder}
    />
  )
}
