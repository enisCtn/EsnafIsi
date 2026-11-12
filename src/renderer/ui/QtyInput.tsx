import React, { useState, useEffect } from 'react'
import { parseQty, formatQty } from '../../shared/qty'
import type { Unit } from '../../shared/enums'

export interface QtyInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value?: number | null // milli
  unit: Unit
  onChange: (qtyMilli: number | null) => void
  onValidChange?: (isValid: boolean) => void
}

export const QtyInput: React.FC<QtyInputProps> = ({
  value,
  unit,
  onChange,
  onValidChange,
  style,
  onFocus,
  onBlur,
  ...props
}) => {
  const [text, setText] = useState<string>(
    value != null ? formatQty(value, unit) : ''
  )
  const [isFocused, setIsFocused] = useState<boolean>(false)
  const [isInvalid, setIsInvalid] = useState<boolean>(false)

  useEffect(() => {
    if (!isFocused) {
      setText(value != null ? formatQty(value, unit) : '')
      setIsInvalid(false)
    }
  }, [value, unit, isFocused])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    setText(raw)

    if (!raw.trim()) {
      setIsInvalid(false)
      onValidChange?.(true)
      onChange(null)
      return
    }

    const parsed = parseQty(raw, unit)
    if (parsed === null) {
      setIsInvalid(true)
      onValidChange?.(false)
      onChange(null)
    } else {
      setIsInvalid(false)
      onValidChange?.(true)
      onChange(parsed)
    }
  }

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(false)
    const raw = text.trim()
    if (!raw) {
      setText('')
      setIsInvalid(false)
      onBlur?.(e)
      return
    }

    const parsed = parseQty(raw, unit)
    if (parsed !== null) {
      setText(formatQty(parsed, unit))
      setIsInvalid(false)
    } else {
      setIsInvalid(true)
    }
    onBlur?.(e)
  }

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true)
    if (value != null) {
      if (unit === 'ADET') {
        setText(`${Math.round(value / 1000)}`)
      } else {
        const kg = value / 1000
        setText(kg.toLocaleString('tr-TR', { maximumFractionDigits: 3 }))
      }
    }
    onFocus?.(e)
  }

  return (
    <input
      type="text"
      inputMode={unit === 'ADET' ? 'numeric' : 'decimal'}
      value={text}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      style={{
        height: 56,
        padding: '0 16px',
        fontSize: 22,
        borderRadius: 'var(--radius)',
        border: `2px solid ${isInvalid ? 'var(--red)' : 'var(--line)'}`,
        backgroundColor: 'var(--surface)',
        color: 'var(--ink)',
        width: '100%',
        outline: 'none',
        fontVariantNumeric: 'tabular-nums',
        ...style
      }}
      {...props}
    />
  )
}
