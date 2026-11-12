import React, { useState } from 'react'
import { Dialog } from '../../ui/Dialog'
import { MoneyInput } from '../../ui/MoneyInput'
import { Button } from '../../ui/Button'
import { api } from '../../api'

export interface StartDayDialogProps {
  isOpen: boolean
  onStarted: () => void
}

export const StartDayDialog: React.FC<StartDayDialogProps> = ({
  isOpen,
  onStarted
}) => {
  const [openingFloatKurus, setOpeningFloatKurus] = useState<number | null>(10000) // Default ₺100
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleOpen = async () => {
    if (openingFloatKurus == null || openingFloatKurus < 0) {
      setError('Geçerli bir kasa devir tutarı girin.')
      return
    }

    try {
      setIsSubmitting(true)
      setError(null)
      await api('POST', '/api/cash/open', {
        openingFloatKurus
      })
      onStarted()
    } catch (err: any) {
      setError(err.message || 'Gün açılamadı.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={() => {}} // Do not close on outside click when required
      onConfirm={handleOpen}
      title="Güne Başla"
      maxWidth={440}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <p style={{ fontSize: 18, color: 'var(--muted)' }}>
          Güne başlamadan önce kasadaki sabah devir nakit miktarını girin.
        </p>

        <div>
          <label style={{ display: 'block', marginBottom: 6, fontSize: 16, color: 'var(--muted)' }}>
            Kasa Açılış Tutarı (TL)
          </label>
          <MoneyInput
            autoFocus
            value={openingFloatKurus}
            onChange={setOpeningFloatKurus}
            placeholder="₺0,00"
          />
        </div>

        {error && (
          <div style={{ color: 'var(--red)', fontSize: 16, fontWeight: 600 }}>
            {error}
          </div>
        )}

        <Button
          type="button"
          variant="primary"
          onClick={handleOpen}
          disabled={isSubmitting || openingFloatKurus == null}
          style={{ width: '100%', marginTop: 8 }}
        >
          Günü Aç ve Satışa Başla
        </Button>
      </div>
    </Dialog>
  )
}
