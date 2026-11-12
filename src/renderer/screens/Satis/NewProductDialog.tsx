import React, { useState, useEffect } from 'react'
import { Dialog } from '../../ui/Dialog'
import { MoneyInput } from '../../ui/MoneyInput'
import { Button } from '../../ui/Button'
import { api } from '../../api'
import type { Product } from '../../../shared/api-types'
import type { Unit } from '../../../shared/enums'

export interface NewProductDialogProps {
  isOpen: boolean
  barcode: string
  onClose: () => void
  onSaved: (product: Product) => void
}

export const NewProductDialog: React.FC<NewProductDialogProps> = ({
  isOpen,
  barcode,
  onClose,
  onSaved
}) => {
  const [name, setName] = useState('')
  const [unit, setUnit] = useState<Unit>('ADET')
  const [salePriceKurus, setSalePriceKurus] = useState<number | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      setName('')
      setUnit('ADET')
      setSalePriceKurus(null)
      setError(null)
      setIsSubmitting(false)
    }
  }, [isOpen, barcode])

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Ürün adı gereklidir.')
      return
    }
    if (salePriceKurus == null || salePriceKurus < 0) {
      setError('Satış fiyatı gereklidir.')
      return
    }

    try {
      setIsSubmitting(true)
      setError(null)
      const created = await api<Product>('POST', '/api/products', {
        name: name.trim(),
        barcode: barcode.trim() || null,
        unit,
        salePriceKurus
      })
      onSaved(created)
      onClose()
    } catch (err: any) {
      setError(err.message || 'Ürün kaydedilemedi.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleSave}
      title="Bu barkod kayıtlı değil"
      maxWidth={480}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {barcode && (
          <div style={{ fontSize: 16, color: 'var(--muted)' }}>
            Barkod: <strong>{barcode}</strong>
          </div>
        )}

        <div>
          <label style={{ display: 'block', marginBottom: 6, fontSize: 16, color: 'var(--muted)' }}>
            Ürün Adı
          </label>
          <input
            autoFocus
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Örn. Çaykur Tiryaki Çay 1kg"
            style={{
              height: 56,
              padding: '0 16px',
              fontSize: 20,
              borderRadius: 'var(--radius)',
              border: '2px solid var(--line)',
              width: '100%',
              outline: 'none'
            }}
          />
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: 6, fontSize: 16, color: 'var(--muted)' }}>
            Birim
          </label>
          <div style={{ display: 'flex', gap: 12 }}>
            <Button
              type="button"
              variant={unit === 'ADET' ? 'primary' : 'plain'}
              onClick={() => setUnit('ADET')}
              style={{ flex: 1 }}
            >
              ADET
            </Button>
            <Button
              type="button"
              variant={unit === 'KG' ? 'primary' : 'plain'}
              onClick={() => setUnit('KG')}
              style={{ flex: 1 }}
            >
              KG
            </Button>
          </div>
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: 6, fontSize: 16, color: 'var(--muted)' }}>
            Satış Fiyatı (TL)
          </label>
          <MoneyInput
            value={salePriceKurus}
            onChange={setSalePriceKurus}
            placeholder="₺0,00"
          />
        </div>

        {error && (
          <div style={{ color: 'var(--red)', fontSize: 16, fontWeight: 600 }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
          <Button
            type="button"
            variant="plain"
            onClick={onClose}
            style={{ flex: 1 }}
            disabled={isSubmitting}
          >
            İptal
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleSave}
            disabled={isSubmitting || !name.trim() || salePriceKurus == null}
            style={{ flex: 1 }}
          >
            Kaydet ve Sepete Ekle
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
