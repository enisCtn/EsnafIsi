import React from 'react'
import { Dialog } from '../../ui/Dialog'
import { Button } from '../../ui/Button'
import { formatTL } from '../../../shared/money'

export interface CardPaymentDialogProps {
  isOpen: boolean
  totalKurus: number
  onClose: () => void
  onConfirm: () => void
}

export const CardPaymentDialog: React.FC<CardPaymentDialogProps> = ({
  isOpen,
  totalKurus,
  onClose,
  onConfirm
}) => {
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      title="Kart ile Ödeme"
      maxWidth={420}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ textAlign: 'center', padding: '12px 0' }}>
          <div style={{ fontSize: 18, color: 'var(--muted)', marginBottom: 8 }}>
            POS Cihazından Çekilecek Tutar:
          </div>
          <div
            style={{ fontSize: 44, fontWeight: 700, color: 'var(--ink)' }}
            className="tabular-nums"
          >
            {formatTL(totalKurus)}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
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
            onClick={onConfirm}
            style={{ flex: 1 }}
          >
            Ödemeyi Onayla
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
