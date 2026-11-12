import React, { useState, useEffect } from 'react'
import { Dialog } from '../../ui/Dialog'
import { QtyInput } from '../../ui/QtyInput'
import { Button } from '../../ui/Button'
import { NumPad } from '../../ui/NumPad'
import type { Product } from '../../../shared/api-types'

export interface KgQtyDialogProps {
  isOpen: boolean
  product: Product | null
  initialQtyMilli?: number
  onConfirm: (qtyMilli: number) => void
  onClose: () => void
}

export const KgQtyDialog: React.FC<KgQtyDialogProps> = ({
  isOpen,
  product,
  initialQtyMilli,
  onConfirm,
  onClose
}) => {
  const [qtyMilli, setQtyMilli] = useState<number | null>(initialQtyMilli ?? null)

  useEffect(() => {
    if (isOpen) {
      setQtyMilli(initialQtyMilli ?? null)
    }
  }, [isOpen, initialQtyMilli])

  if (!product) return null

  const handleConfirm = () => {
    if (qtyMilli && qtyMilli > 0) {
      onConfirm(qtyMilli)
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
          <label style={{ display: 'block', marginBottom: 6, fontSize: 18, color: 'var(--muted)' }}>
            Kaç kg?
          </label>
          <QtyInput
            autoFocus
            unit="KG"
            value={qtyMilli}
            onChange={setQtyMilli}
            placeholder="0,000 kg"
          />
        </div>

        <NumPad
          onInput={(char) => {
            // Simulated numpad input into milli
            const currentStr = qtyMilli ? (qtyMilli / 1000).toString().replace('.', ',') : ''
            const newStr = currentStr + char
            const normalized = newStr.replace(',', '.')
            const val = parseFloat(normalized)
            if (!isNaN(val)) {
              setQtyMilli(Math.round(val * 1000))
            }
          }}
          onBackspace={() => {
            if (!qtyMilli) return
            const currentStr = (qtyMilli / 1000).toString().replace('.', ',')
            const sliced = currentStr.slice(0, -1)
            if (!sliced) {
              setQtyMilli(null)
            } else {
              const val = parseFloat(sliced.replace(',', '.'))
              setQtyMilli(!isNaN(val) ? Math.round(val * 1000) : null)
            }
          }}
          onClear={() => setQtyMilli(null)}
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
