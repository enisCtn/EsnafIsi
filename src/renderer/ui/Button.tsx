import React from 'react'

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'green' | 'red' | 'plain'
  hotkey?: string
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'plain',
  hotkey,
  children,
  style,
  disabled,
  ...props
}) => {
  const getColors = () => {
    if (disabled) {
      return {
        bg: 'var(--line)',
        color: 'var(--muted)',
        border: 'var(--line)'
      }
    }
    switch (variant) {
      case 'primary':
        return {
          bg: 'var(--ink)',
          color: '#FFFFFF',
          border: 'var(--ink)'
        }
      case 'green':
        return {
          bg: 'var(--green-bg)',
          color: 'var(--green)',
          border: 'var(--green)'
        }
      case 'red':
        return {
          bg: 'var(--red-bg)',
          color: 'var(--red)',
          border: 'var(--red)'
        }
      case 'plain':
      default:
        return {
          bg: 'var(--surface)',
          color: 'var(--ink)',
          border: 'var(--line)'
        }
    }
  }

  const colors = getColors()

  return (
    <button
      disabled={disabled}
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
        transition: 'background-color 0.1s, border-color 0.1s',
        ...style
      }}
      {...props}
    >
      <span>{children}</span>
      {hotkey && (
        <span
          style={{
            fontSize: 14,
            fontWeight: 700,
            padding: '2px 6px',
            borderRadius: 4,
            backgroundColor:
              variant === 'primary' ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.08)',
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
