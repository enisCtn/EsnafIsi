import React, { useState } from 'react'
import { Dialog } from '../../ui/Dialog'
import { MoneyInput } from '../../ui/MoneyInput'
import { Button } from '../../ui/Button'
import { IconSun, IconCheck, IconCash } from '../../ui/icons'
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
  const [dontAskAgain, setDontAskAgain] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const savePreferenceIfChecked = async () => {
    if (dontAskAgain) {
      try {
        await api('PUT', '/api/settings', { askMorningFloat: false })
      } catch {
        // ignore
      }
    }
  }

  const handleOpenWithFloat = async (floatKurus: number) => {
    try {
      setIsSubmitting(true)
      setError(null)
      await savePreferenceIfChecked()
      await api('POST', '/api/cash/open', {
        openingFloatKurus: floatKurus
      })
      onStarted()
    } catch (err: any) {
      if (err.code === 'GUN_ACIK') {
        onStarted()
        return
      }
      setError(err.message || 'Gün açılamadı.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleOpen = async () => {
    if (openingFloatKurus == null || openingFloatKurus < 0) {
      setError('Geçerli bir kasa devir tutarı girin.')
      return
    }
    await handleOpenWithFloat(openingFloatKurus)
  }

  const handleSkipCount = async () => {
    try {
      setIsSubmitting(true)
      setError(null)
      await savePreferenceIfChecked()
      await api('POST', '/api/cash/open', {
        openingFloatKurus: 0
      })
    } catch {
      // Never block or trap the user if they choose to skip morning cash count
    } finally {
      setIsSubmitting(false)
      onStarted()
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={handleSkipCount}
      onConfirm={handleOpen}
      title="Güne Başla"
      maxWidth={480}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Fast 1-Click Option for Shopkeepers Who Don't Count Morning Cash */}
        <div
          style={{
            padding: 16,
            backgroundColor: 'var(--green-bg)',
            border: '2px solid var(--green)',
            borderRadius: 'var(--radius)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink)' }}>
            Sabah kasadaki bozuk parayı saymıyor musunuz?
          </div>
          <Button
            type="button"
            variant="green"
            icon={<IconCheck size={22} />}
            onClick={handleSkipCount}
            disabled={isSubmitting}
            style={{ width: '100%', minHeight: 54, fontSize: 19 }}
          >
            Kasayı Saymadan Hemen Başla (₺0 Devir)
          </Button>
        </div>

        {/* Optional Morning Cash Float Input */}
        <div
          style={{
            padding: 16,
            backgroundColor: 'var(--bg)',
            border: '2px solid var(--line)',
            borderRadius: 'var(--radius)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12
          }}
        >
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 16,
              fontWeight: 600,
              color: 'var(--muted)'
            }}
          >
            <IconCash size={18} />
            <span>İsteğe Bağlı: Sabah Kasa Açılış Tutarı (TL)</span>
          </label>
          <MoneyInput
            autoFocus
            value={openingFloatKurus}
            onChange={setOpeningFloatKurus}
            placeholder="₺0,00"
          />

          <Button
            type="button"
            variant="primary"
            icon={<IconSun size={20} />}
            onClick={handleOpen}
            disabled={isSubmitting || openingFloatKurus == null}
            style={{ width: '100%', minHeight: 52, fontSize: 18 }}
          >
            Günü Aç ve Satışa Başla
          </Button>
        </div>

        {/* Don't Ask Every Morning Toggle */}
        <label
          htmlFor="dontAskMorningFloat"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '6px 4px',
            fontSize: 15,
            color: 'var(--muted)',
            cursor: 'pointer'
          }}
        >
          <input
            id="dontAskMorningFloat"
            type="checkbox"
            checked={dontAskAgain}
            onChange={(e) => setDontAskAgain(e.target.checked)}
            style={{ width: 20, height: 20, cursor: 'pointer' }}
          />
          <span>
            Bunu her sabah sorma, günü otomatik başlat{' '}
            <strong style={{ color: 'var(--ink)' }}>(Ayarlar&apos;dan değiştirilebilir)</strong>
          </span>
        </label>

        {error && (
          <div style={{ color: 'var(--red)', fontSize: 16, fontWeight: 600 }}>
            {error}
          </div>
        )}
      </div>
    </Dialog>
  )
}
