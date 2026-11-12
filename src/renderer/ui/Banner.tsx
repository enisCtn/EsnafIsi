import React from 'react'
import { Button } from './Button'
import { IconAlertTriangle, IconInfo } from './icons'

export interface BannerProps {
  variant?: 'amber' | 'red'
  message: string
  actionText?: string
  onAction?: () => void
  style?: React.CSSProperties
}

export const Banner: React.FC<BannerProps> = ({
  variant = 'amber',
  message,
  actionText,
  onAction,
  style
}) => {
  const isRed = variant === 'red'

  return (
    <div
      role="alert"
      style={{
        width: '100%',
        padding: '10px 24px',
        backgroundColor: isRed ? 'var(--red-bg)' : 'var(--amber-bg)',
        color: isRed ? 'var(--red)' : 'var(--amber)',
        borderBottom: `2px solid ${isRed ? 'var(--red)' : 'var(--amber-solid)'}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: 18,
        fontWeight: 600,
        gap: 16,
        ...style
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {isRed ? <IconAlertTriangle size={22} /> : <IconInfo size={22} />}
        <span>{message}</span>
      </div>
      {actionText && onAction && (
        <Button
          variant={isRed ? 'red' : 'amber'}
          onClick={onAction}
          style={{
            minHeight: 40,
            padding: '6px 16px',
            fontSize: 16
          }}
        >
          {actionText}
        </Button>
      )}
    </div>
  )
}
