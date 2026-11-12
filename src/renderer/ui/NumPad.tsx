import React from 'react'

export interface NumPadProps {
  onInput: (char: string) => void
  onBackspace: () => void
  onClear?: () => void
  style?: React.CSSProperties
}

export const NumPad: React.FC<NumPadProps> = ({
  onInput,
  onBackspace,
  onClear,
  style
}) => {
  const buttons = [
    '7', '8', '9',
    '4', '5', '6',
    '1', '2', '3',
    '0', '00', ','
  ]

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: 8,
        ...style
      }}
    >
      {buttons.map((b) => (
        <button
          key={b}
          type="button"
          onClick={() => onInput(b)}
          style={{
            minHeight: 56,
            fontSize: 24,
            fontWeight: 700,
            borderRadius: 'var(--radius)',
            border: '2px solid var(--line)',
            backgroundColor: 'var(--surface)',
            color: 'var(--ink)',
            cursor: 'pointer'
          }}
        >
          {b}
        </button>
      ))}
      <button
        type="button"
        onClick={onBackspace}
        style={{
          minHeight: 56,
          fontSize: 22,
          fontWeight: 700,
          borderRadius: 'var(--radius)',
          border: '2px solid var(--line)',
          backgroundColor: 'var(--surface)',
          color: 'var(--red)',
          cursor: 'pointer'
        }}
        aria-label="Sil"
      >
        ⌫
      </button>
      {onClear ? (
        <button
          type="button"
          onClick={onClear}
          style={{
            gridColumn: 'span 2',
            minHeight: 56,
            fontSize: 18,
            fontWeight: 700,
            borderRadius: 'var(--radius)',
            border: '2px solid var(--line)',
            backgroundColor: 'var(--surface)',
            color: 'var(--muted)',
            cursor: 'pointer'
          }}
        >
          Temizle
        </button>
      ) : null}
    </div>
  )
}
