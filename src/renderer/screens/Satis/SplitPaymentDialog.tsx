import React, { useState, useEffect } from 'react'
import { Dialog } from '../../ui/Dialog'
import { MoneyInput } from '../../ui/MoneyInput'
import { Button } from '../../ui/Button'
import { formatTL } from '../../../shared/money'
import { api } from '../../api'
import type { CustomerWithBalance, SalePaymentInput } from '../../../shared/api-types'
import type { PaymentMethod } from '../../../shared/enums'

export interface SplitPaymentDialogProps {
  isOpen: boolean
  totalKurus: number
  onClose: () => void
  onConfirm: (payments: SalePaymentInput[], customerId?: number | null) => void
}

interface PaymentRow {
  id: string
  method: PaymentMethod
  amountKurus: number | null
}

export const SplitPaymentDialog: React.FC<SplitPaymentDialogProps> = ({
  isOpen,
  totalKurus,
  onClose,
  onConfirm
}) => {
  const [rows, setRows] = useState<PaymentRow[]>([
    { id: '1', method: 'NAKIT', amountKurus: null },
    { id: '2', method: 'KART', amountKurus: null }
  ])
  const [customersList, setCustomersList] = useState<CustomerWithBalance[]>([])
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null)

  useEffect(() => {
    if (isOpen) {
      setRows([
        { id: '1', method: 'NAKIT', amountKurus: null },
        { id: '2', method: 'KART', amountKurus: null }
      ])
      setSelectedCustomerId(null)

      api<CustomerWithBalance[]>('GET', '/api/customers')
        .then((list) => setCustomersList(list))
        .catch(() => {})
    }
  }, [isOpen])

  const totalPaid = rows.reduce((acc, r) => acc + (r.amountKurus ?? 0), 0)
  const remaining = totalKurus - totalPaid

  const hasVeresiye = rows.some(
    (r) => r.method === 'VERESIYE' && (r.amountKurus ?? 0) > 0
  )

  const canConfirm =
    remaining === 0 && (!hasVeresiye || selectedCustomerId !== null)

  const handleConfirm = () => {
    if (!canConfirm) return
    const validPayments = rows
      .filter((r) => r.amountKurus != null && r.amountKurus > 0)
      .map((r) => ({
        method: r.method,
        amountKurus: r.amountKurus!
      }))
    onConfirm(validPayments, selectedCustomerId)
  }

  const addRow = () => {
    setRows([
      ...rows,
      { id: Date.now().toString(), method: 'NAKIT', amountKurus: null }
    ])
  }

  const updateRow = (id: string, patch: Partial<PaymentRow>) => {
    setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  const removeRow = (id: string) => {
    if (rows.length <= 1) return
    setRows(rows.filter((r) => r.id !== id))
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      title="Parçalı Ödeme"
      maxWidth={540}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20 }}>
          <span>Toplam: <strong>{formatTL(totalKurus)}</strong></span>
          <span style={{ color: remaining === 0 ? 'var(--green)' : 'var(--red)', fontWeight: 700 }}>
            Kalan: {formatTL(remaining)}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {rows.map((r) => (
            <div key={r.id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <select
                value={r.method}
                onChange={(e) => updateRow(r.id, { method: e.target.value as PaymentMethod })}
                style={{
                  height: 56,
                  padding: '0 12px',
                  fontSize: 18,
                  fontWeight: 600,
                  borderRadius: 'var(--radius)',
                  border: '2px solid var(--line)',
                  backgroundColor: 'var(--surface)',
                  width: 140
                }}
              >
                <option value="NAKIT">Nakit</option>
                <option value="KART">Kart</option>
                <option value="VERESIYE">Veresiye</option>
              </select>

              <div style={{ flex: 1 }}>
                <MoneyInput
                  value={r.amountKurus}
                  onChange={(val) => updateRow(r.id, { amountKurus: val })}
                  placeholder="₺0,00"
                />
              </div>

              {rows.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeRow(r.id)}
                  style={{
                    height: 56,
                    width: 44,
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--red)',
                    fontSize: 22,
                    cursor: 'pointer'
                  }}
                  title="Satırı Sil"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>

        <Button
          type="button"
          variant="plain"
          onClick={addRow}
          style={{ minHeight: 44, fontSize: 16 }}
        >
          + Yeni Ödeme Satırı Ekle
        </Button>

        {hasVeresiye && (
          <div style={{ padding: 12, border: '2px solid var(--amber)', borderRadius: 'var(--radius)', backgroundColor: 'var(--amber-bg)' }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 700, color: 'var(--amber)' }}>
              Veresiye için Müşteri Seçin:
            </label>
            <select
              value={selectedCustomerId ?? ''}
              onChange={(e) => setSelectedCustomerId(e.target.value ? Number(e.target.value) : null)}
              style={{
                height: 48,
                padding: '0 12px',
                fontSize: 18,
                borderRadius: 'var(--radius)',
                border: '1px solid var(--line)',
                width: '100%',
                backgroundColor: 'var(--surface)'
              }}
            >
              <option value="">-- Müşteri Seçin --</option>
              {customersList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({formatTL(c.balanceKurus)})
                </option>
              ))}
            </select>
          </div>
        )}

        <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
          <Button type="button" variant="plain" onClick={onClose} style={{ flex: 1 }}>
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
