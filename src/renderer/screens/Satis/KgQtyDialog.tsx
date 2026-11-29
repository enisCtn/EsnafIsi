import React, { useState, useEffect } from 'react'
import { Dialog } from '../../ui/Dialog'
import { Button } from '../../ui/Button'
import { NumPad } from '../../ui/NumPad'
import { parseQty, formatQty } from '../../../shared/qty'
import { formatTL, lineTotal } from '../../../shared/money'
import type { Product } from '../../../shared/api-types'

export interface KgQtyDialogProps {
  isOpen: boolean
  product: Product | null
  initialQtyMilli?: number
  onConfirm: (qtyMilli: number) => void
  onClose: () => void
}

function milliToEditableKg(qtyMilli?: number): string {
  if (!qtyMilli || qtyMilli <= 0) return ''
  return (qtyMilli / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 3 })
}

export const KgQtyDialog: React.FC<KgQtyDialogProps> = ({
  isOpen,
  product,
  initialQtyMilli,
  onConfirm,
  onClose
}) => {
  const [rawText, setRawText] = useState<string>(milliToEditableKg(initialQtyMilli))

  useEffect(() => {
    if (isOpen) {
      setRawText(milliToEditableKg(initialQtyMilli))
    }
  }, [isOpen, initialQtyMilli])

  if (!product) return null

  const cleanText = rawText.replace(/\s*kg$/i, '').trim()
  const qtyMilli = parseQty(cleanText, 'KG')
  const isInvalid = cleanText.length > 0 && !cleanText.endsWith(',') && !cleanText.endsWith('.') && qtyMilli === null

  const handleConfirm = () => {
    if (qtyMilli && qtyMilli > 0) {
      onConfirm(qtyMilli)
    }
  }

  const handleNumPadInput = (char: string) => {
    const base = rawText.replace(/\s*kg$/i, '').trim()
    if (char === ',') {
      if (base.includes(',') || base.includes('.')) return
      setRawText(base === '' ? '0,' : `${base},`)
      return
    }

    // Digits ('0'-'9' or '00')
    const sepIdx = Math.max(base.indexOf(','), base.indexOf('.'))
    if (sepIdx !== -1) {
      const decimals = base.slice(sepIdx + 1)
      const remainingSlots = 3 - decimals.length
      if (remainingSlots <= 0) return
      setRawText(base + char.slice(0, remainingSlots))
      return
    }

    if (base === '0' && (char === '0' || char === '00')) return
    setRawText(base === '0' ? char : base + char)
  }

  const handleNumPadBackspace = () => {
    const base = rawText.replace(/\s*kg$/i, '').trim()
    if (!base) return
    setRawText(base.slice(0, -1))
  }

  const handleBlur = () => {
    if (qtyMilli && qtyMilli > 0) {
      setRawText(formatQty(qtyMilli, 'KG'))
    }
  }

  const handleFocus = () => {
    if (rawText.toLowerCase().endsWith('kg') && qtyMilli && qtyMilli > 0) {
      setRawText(milliToEditableKg(qtyMilli))
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      title={`${product.name} – Miktar (Kg)`}
      maxWidth={460}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
            <label style={{ fontSize: 18, color: 'var(--muted)' }}>
              Kaç kg?
            </label>
            {qtyMilli && qtyMilli > 0 && (
              <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--green)' }} className="tabular-nums">
                Tutar: {formatTL(lineTotal(qtyMilli, product.salePriceKurus))}
              </span>
            )}
          </div>
          <input
            autoFocus
            type="text"
            inputMode="decimal"
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            onFocus={handleFocus}
            onBlur={handleBlur}
            placeholder="0,000 kg"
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
              fontVariantNumeric: 'tabular-nums'
            }}
          />
        </div>

        <NumPad
          onInput={handleNumPadInput}
          onBackspace={handleNumPadBackspace}
          onClear={() => setRawText('')}
        />

        <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
          <Button
            type="button"
            variant="plain"
            onClick={onClose}
            style={{ flex: 1 }}
          >
            İptal
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleConfirm}
            disabled={!qtyMilli || qtyMilli <= 0}
            style={{ flex: 1 }}
          >
            Sepete Ekle
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
