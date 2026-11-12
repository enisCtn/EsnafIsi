import React, { useState, useEffect } from 'react'
import { Dialog } from '../../ui/Dialog'
import { MoneyInput } from '../../ui/MoneyInput'
import { Button } from '../../ui/Button'
import { formatTL } from '../../../shared/money'

export interface CashPaymentDialogProps {
  isOpen: boolean
  totalKurus: number
  onClose: () => void
  onConfirm: (changeKurus: number) => void
}

export const CashPaymentDialog: React.FC<CashPaymentDialogProps> = ({
  isOpen,
  totalKurus,
  onClose,
  onConfirm
}) => {
  const [receivedKurus, setReceivedKurus] = useState<number | null>(totalKurus)

  useEffect(() => {
    if (isOpen) {
      setReceivedKurus(totalKurus)
    }
  }, [isOpen, totalKurus])

  const change =
    receivedKurus != null && receivedKurus >= totalKurus
      ? receivedKurus - totalKurus
      : 0

  const canConfirm = receivedKurus != null && receivedKurus >= totalKurus

  const handleConfirm = () => {
    if (canConfirm) {
      onConfirm(change)
    }
  }

  const banknotes = [50, 100, 200, 500, 1000]

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      title="Nakit Ödeme"
      maxWidth={480}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span style={{ fontSize: 20, color: 'var(--muted)' }}>Ödenecek Tutar:</span>
          <span style={{ fontSize: 32, fontWeight: 700 }} className="tabular-nums">
            {formatTL(totalKurus)}
          </span>
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: 6, fontSize: 16, color: 'var(--muted)' }}>
            Hızlı Banknot
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <Button
              type="button"
              variant="plain"
              onClick={() => setReceivedKurus(totalKurus)}
              style={{ minHeight: 48, fontSize: 18 }}
            >
              Tam
            </Button>
            {banknotes.map((tl) => (
              <Button
                key={tl}
                type="button"
                variant="plain"
                onClick={() => setReceivedKurus(tl * 100)}
                style={{ minHeight: 48, fontSize: 18 }}
              >
                ₺{tl}
              </Button>
            ))}
          </div>
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: 6, fontSize: 16, color: 'var(--muted)' }}>
            Alınan Tutar
          </label>
          <MoneyInput
            autoFocus
            value={receivedKurus}
            onChange={setReceivedKurus}
            placeholder="₺0,00"
          />
        </div>

        <div
          style={{
            padding: 16,
            borderRadius: 'var(--radius)',
            backgroundColor: 'var(--green-bg)',
            border: '2px solid var(--green)',
            textAlign: 'center'
          }}
        >
          <div style={{ fontSize: 18, color: 'var(--green)', fontWeight: 600 }}>
            Para Üstü
          </div>
          <div
            style={{
              fontSize: 48,
              fontWeight: 700,
              color: 'var(--green)',
              lineHeight: 1.1,
              marginTop: 4
            }}
            className="tabular-nums"
          >
            {formatTL(change)}
          </div>
        </div>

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
            disabled={!canConfirm}
            style={{ flex: 1 }}
          >
            Satışı Tamamla
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
