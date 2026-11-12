import React, { useEffect, useRef } from 'react'

export interface DialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm?: () => void
  title?: string
  children: React.ReactNode
  maxWidth?: number | string
}

export const Dialog: React.FC<DialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  children,
  maxWidth = 540
}) => {
  const dialogRef = useRef<HTMLDivElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (isOpen) {
      openerRef.current = document.activeElement as HTMLElement
      // Focus the dialog or the first input inside
      setTimeout(() => {
        const focusable = dialogRef.current?.querySelector<HTMLElement>(
          'input, button, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
        if (focusable) {
          focusable.focus()
        } else {
          dialogRef.current?.focus()
        }
      }, 20)
    } else {
      if (openerRef.current && typeof openerRef.current.focus === 'function') {
        openerRef.current.focus()
      }
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      } else if (e.key === 'Enter') {
        const target = e.target as HTMLElement
        // Don't auto-confirm if user is in a button or multiline textarea
        if (target.tagName !== 'BUTTON' && target.tagName !== 'TEXTAREA') {
          if (onConfirm) {
            e.preventDefault()
            e.stopPropagation()
            onConfirm()
          }
        }
      } else if (e.key === 'Tab') {
        // Focus trap
        if (!dialogRef.current) return
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'input:not([disabled]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
        if (focusables.length === 0) return

        const first = focusables[0]
        const last = focusables[focusables.length - 1]

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [isOpen, onClose, onConfirm])

  if (!isOpen) return null

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: 20
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        style={{
          width: '100%',
          maxWidth,
          backgroundColor: 'var(--surface)',
          borderRadius: 'var(--radius)',
          border: '2px solid var(--line)',
          boxShadow: '0 8px 24px rgba(0,0,0,.18)',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh',
          outline: 'none'
        }}
      >
        {title && (
          <div
            style={{
              padding: '20px 24px',
              borderBottom: '1px solid var(--line)',
              fontSize: 22,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <span>{title}</span>
            <button
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: 24,
                cursor: 'pointer',
                color: 'var(--muted)',
                padding: '0 4px',
                lineHeight: 1
              }}
              aria-label="Kapat"
            >
              ✕
            </button>
          </div>
        )}
        <div style={{ padding: 24, overflowY: 'auto' }}>{children}</div>
      </div>
    </div>
  )
}
