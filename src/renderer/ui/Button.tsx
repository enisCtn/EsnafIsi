import React from 'react'

export type ButtonVariant =
  | 'primary'
  | 'green'
  | 'red'
  | 'amber'
  | 'indigo'
  | 'plain'

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  hotkey?: string
  icon?: React.ReactNode
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'plain',
  hotkey,
  icon,
  children,
  style,
  disabled,
  className,
  ...props
}) => {
  const getColors = () => {
    if (disabled) {
      return {
        bg: '#E5E2DA',
        color: '#8C9196',
        border: '#D4CFC4',
        hotkeyBg: 'rgba(0,0,0,0.06)'
      }
    }
    switch (variant) {
      case 'primary':
        return {
          bg: 'var(--blue)',
          color: '#FFFFFF',
          border: 'var(--blue-hover)',
          hotkeyBg: 'rgba(255,255,255,0.2)'
        }
      case 'green':
        return {
          bg: 'var(--green)',
          color: '#FFFFFF',
          border: 'var(--green-hover)',
          hotkeyBg: 'rgba(255,255,255,0.2)'
        }
      case 'amber':
        return {
          bg: 'var(--amber-bg)',
          color: 'var(--amber)',
          border: 'var(--amber-solid)',
          hotkeyBg: 'rgba(148, 87, 0, 0.12)'
        }
      case 'indigo':
        return {
          bg: 'var(--indigo-bg)',
          color: 'var(--indigo)',
          border: 'var(--indigo)',
          hotkeyBg: 'rgba(67, 56, 202, 0.12)'
        }
      case 'red':
        return {
          bg: 'var(--red-bg)',
          color: 'var(--red)',
          border: 'var(--red)',
          hotkeyBg: 'rgba(180, 35, 24, 0.12)'
        }
      case 'plain':
      default:
        return {
          bg: 'var(--surface)',
          color: 'var(--ink)',
          border: 'var(--line-strong)',
          hotkeyBg: 'rgba(0,0,0,0.06)'
        }
    }
  }

  const colors = getColors()

  return (
    <button
      disabled={disabled}
      className={`esnaf-btn ${className || ''}`.trim()}
      style={{
        minHeight: 56,
        padding: '10px 20px',
        fontSize: 20,
        fontWeight: 600,
        borderRadius: 'var(--radius)',
        backgroundColor: colors.bg,
        color: colors.color,
        border: `2px solid ${colors.border}`,
        cursor: disabled ? 'not-allowed' : 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        position: 'relative',
        ...style
      }}
      {...props}
    >
      {icon && <span style={{ display: 'inline-flex', alignItems: 'center' }}>{icon}</span>}
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>{children}</span>
      {hotkey && (
        <span
          style={{
            fontSize: 14,
            fontWeight: 700,
            padding: '3px 7px',
            borderRadius: 5,
            backgroundColor: colors.hotkeyBg,
            color: 'inherit',
            border: '1px solid currentColor',
            lineHeight: 1
          }}
        >
          {hotkey}
        </span>
      )}
    </button>
  )
}
