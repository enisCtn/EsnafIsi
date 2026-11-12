import React, { useState, useEffect } from 'react'
import { parseTL, formatTL } from '../../shared/money'

export interface MoneyInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value?: number | null // kuruş
  onChange: (kurus: number | null) => void
  onValidChange?: (isValid: boolean) => void
  inputRef?: React.Ref<HTMLInputElement>
}

export const MoneyInput: React.FC<MoneyInputProps> = ({
  value,
  onChange,
  onValidChange,
  inputRef,
  placeholder = '₺0,00',
  style,
  onFocus,
  onBlur,
  ...props
}) => {
  const [text, setText] = useState<string>(
    value != null ? formatTL(value) : ''
  )
  const [isFocused, setIsFocused] = useState<boolean>(false)
  const [isInvalid, setIsInvalid] = useState<boolean>(false)

  useEffect(() => {
    if (!isFocused) {
      setText(value != null ? formatTL(value) : '')
      setIsInvalid(false)
    }
  }, [value, isFocused])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    setText(raw)

    if (!raw.trim()) {
      setIsInvalid(false)
      onValidChange?.(true)
      onChange(null)
      return
    }

    const parsed = parseTL(raw)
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

    const parsed = parseTL(raw)
    if (parsed !== null) {
      setText(formatTL(parsed))
      setIsInvalid(false)
    } else {
      setIsInvalid(true)
    }
    onBlur?.(e)
  }

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true)
    // When focused, strip currency symbol for easy typing
    if (value != null && text.includes('₺')) {
      const lira = Math.floor(value / 100)
      const kurus = value % 100
      setText(kurus > 0 ? `${lira},${kurus.toString().padStart(2, '0')}` : `${lira}`)
    }
    const target = e.currentTarget
    setTimeout(() => {
      try {
        target?.select()
      } catch {}
    }, 0)
    onFocus?.(e)
  }

  return (
    <input
      ref={inputRef}
      type="text"
      placeholder={placeholder}
      inputMode="decimal"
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
