import React, { useEffect } from 'react'
import { IconCheck, IconAlertTriangle, IconInfo } from './icons'

export interface ToastProps {
  message: string
  isOpen?: boolean
  onClose: () => void
  type?: 'success' | 'error' | 'info'
  duration?: number
}

export const Toast: React.FC<ToastProps> = ({
  message,
  isOpen = true,
  onClose,
  type = 'success',
  duration = 2500
}) => {
  useEffect(() => {
    if (!isOpen) return
    const timer = setTimeout(() => {
      onClose()
    }, duration)
    return () => clearTimeout(timer)
  }, [isOpen, onClose, duration])

  if (!isOpen) return null

  const getColors = () => {
    switch (type) {
      case 'error':
        return {
          bg: 'var(--red)',
          color: '#FFFFFF',
          icon: <IconAlertTriangle size={24} />
        }
      case 'info':
        return {
          bg: 'var(--blue)',
          color: '#FFFFFF',
          icon: <IconInfo size={24} />
        }
      case 'success':
      default:
        return {
          bg: 'var(--green)',
          color: '#FFFFFF',
          icon: <IconCheck size={24} />
        }
    }
  }

  const colors = getColors()
  const cleanMessage = message.replace(/^[✓⚠ℹ]\s*/, '')

  return (
    <div
      role="status"
      style={{
        position: 'fixed',
        bottom: 32,
        left: '50%',
        transform: 'translateX(-50%)',
        backgroundColor: colors.bg,
        color: colors.color,
        padding: '14px 28px',
        borderRadius: 'var(--radius)',
        fontSize: 20,
        fontWeight: 600,
        boxShadow: '0 8px 24px rgba(0,0,0,.22)',
        zIndex: 2000,
        maxWidth: '90vw',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        textAlign: 'center',
        pointerEvents: 'none'
      }}
    >
      {colors.icon}
      <span>{cleanMessage}</span>
    </div>
  )
}
