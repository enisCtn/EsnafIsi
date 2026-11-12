import React, { useEffect } from 'react'

export interface ToastProps {
  message: string
  isOpen: boolean
  onClose: () => void
  type?: 'success' | 'error' | 'info'
  duration?: number
}

export const Toast: React.FC<ToastProps> = ({
  message,
  isOpen,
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
          color: '#FFFFFF'
        }
      case 'info':
        return {
          bg: 'var(--ink)',
          color: '#FFFFFF'
        }
      case 'success':
      default:
        return {
          bg: 'var(--green)',
          color: '#FFFFFF'
        }
    }
  }

  const colors = getColors()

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
        padding: '16px 32px',
        borderRadius: 'var(--radius)',
        fontSize: 22,
        fontWeight: 600,
        boxShadow: '0 8px 24px rgba(0,0,0,.18)',
        zIndex: 2000,
        maxWidth: '90vw',
        textAlign: 'center',
        pointerEvents: 'none'
      }}
    >
      {message}
    </div>
  )
}
