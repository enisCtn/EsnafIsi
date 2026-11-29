import React, { useState, useEffect } from 'react'
import { Dialog } from '../../ui/Dialog'
import { Button } from '../../ui/Button'
import { QtyInput } from '../../ui/QtyInput'
import { formatTL, lineTotal } from '../../../shared/money'
import { formatQty } from '../../../shared/qty'
import { defaultRefundMethod } from '../../../server/services/refunds'
import { api } from '../../api'
import type { SaleSummary } from '../../../shared/api-types'
import type { PaymentMethod } from '../../../shared/enums'

export interface RecentSalesDialogProps {
  isOpen: boolean
  onClose: () => void
  onRefundSuccess: () => void
}

export const RecentSalesDialog: React.FC<RecentSalesDialogProps> = ({
  isOpen,
  onClose,
  onRefundSuccess
}) => {
  const [salesList, setSalesList] = useState<SaleSummary[]>([])
  const [selectedSale, setSelectedSale] = useState<SaleSummary | null>(null)
  const [refundQtys, setRefundQtys] = useState<Record<number, number>>({})
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>('NAKIT')
  const [isRefunding, setIsRefunding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      setSelectedSale(null)
      setError(null)
      api<SaleSummary[]>('GET', '/api/sales/recent')
        .then((list) => setSalesList(list))
        .catch(() => {})
    }
  }, [isOpen])

  const handleSelectSale = (s: SaleSummary) => {
    setSelectedSale(s)
    const initialQtys: Record<number, number> = {}
    for (const item of s.items) {
      initialQtys[item.id] = 0
    }
    setRefundQtys(initialQtys)
    setRefundMethod(defaultRefundMethod(s))
    setError(null)
  }

  const totalRefundAmount =
    selectedSale?.items.reduce((acc, item) => {
      const q = refundQtys[item.id] || 0
      return acc + lineTotal(q, item.unitPriceKurus)
    }, 0) ?? 0

  const hasOverRefund =
    selectedSale?.items.some((item) => {
      const remaining = item.qtyMilli - item.refundedQtyMilli
      return (refundQtys[item.id] || 0) > remaining
    }) ?? false

  const hasAnyRefund = totalRefundAmount > 0 && !hasOverRefund

  const handleConfirmRefund = async () => {
    if (!selectedSale || !hasAnyRefund) return

    const itemsToRefund = selectedSale.items
      .filter((i) => (refundQtys[i.id] || 0) > 0)
      .map((i) => ({
        saleItemId: i.id,
        qtyMilli: refundQtys[i.id]!
      }))

    try {
      setIsRefunding(true)
      setError(null)
      await api('POST', `/api/sales/${selectedSale.id}/refund`, {
        items: itemsToRefund,
        method: refundMethod
      })
      onRefundSuccess()
      onClose()
    } catch (err: any) {
      setError(err.message || 'İade gerçekleştirilemedi.')
    } finally {
      setIsRefunding(false)
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={selectedSale ? `Satış #${selectedSale.id} – İade Al` : 'Son Satışlar'}
      maxWidth={640}
    >
      {!selectedSale ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 400, overflowY: 'auto' }}>
          {salesList.map((s) => {
            const timeStr = new Date(s.createdAt).toLocaleTimeString('tr-TR', {
              hour: '2-digit',
              minute: '2-digit'
            })
            return (
              <div
                key={s.id}
                onClick={() => handleSelectSale(s)}
                style={{
                  padding: '14px 16px',
                  border: '1px solid var(--line)',
                  borderRadius: 'var(--radius)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer',
                  backgroundColor: 'var(--surface)'
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 18 }}>
                    Satış #{s.id} – {timeStr}
                  </div>
                  <div style={{ fontSize: 15, color: 'var(--muted)' }}>
                    {s.customerName ? `Müşteri: ${s.customerName}` : 'Perakende'} •{' '}
                    {s.items.length} kalem
                  </div>
                </div>
                <div style={{ fontSize: 22, fontWeight: 700 }} className="tabular-nums">
                  {formatTL(s.totalKurus)}
                </div>
              </div>
            )
          })}
          {salesList.length === 0 && (
            <div style={{ textAlign: 'center', padding: 24, color: 'var(--muted)' }}>
              Henüz satış bulunmuyor
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 16, color: 'var(--muted)' }}>
            İade edilecek miktarları seçin:
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {selectedSale.items.map((item) => {
              const unit = item.unit || 'ADET'
              const remaining = item.qtyMilli - item.refundedQtyMilli
              const currentReturn = refundQtys[item.id] || 0
              const isExceeding = currentReturn > remaining

              return (
                <div
                  key={item.id}
                  style={{
                    padding: 12,
                    border: `1px solid ${isExceeding ? 'var(--red)' : 'var(--line)'}`,
                    borderRadius: 'var(--radius)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>{item.productName}</div>
                    <div style={{ fontSize: 14, color: 'var(--muted)' }}>
                      Satılan: {formatQty(item.qtyMilli, unit)} • Kalan: {formatQty(remaining, unit)} • {formatTL(item.unitPriceKurus)}{unit === 'KG' ? '/kg' : ''}
                    </div>
                    {isExceeding && (
                      <div style={{ fontSize: 13, color: 'var(--red)', fontWeight: 600, marginTop: 2 }}>
                        İade miktarı kalan miktardan ({formatQty(remaining, unit)}) fazla olamaz.
                      </div>
                    )}
                  </div>

                  {unit === 'KG' ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <QtyInput
                        unit="KG"
                        value={currentReturn > 0 ? currentReturn : null}
                        onChange={(val) =>
                          setRefundQtys({
                            ...refundQtys,
                            [item.id]: val ?? 0
                          })
                        }
                        placeholder="0,000 kg"
                        disabled={remaining <= 0}
                        style={{ width: 135, height: 40, fontSize: 16, padding: '0 10px' }}
                      />
                      <Button
                        type="button"
                        variant="plain"
                        disabled={remaining <= 0 || currentReturn === remaining}
                        onClick={() =>
                          setRefundQtys({
                            ...refundQtys,
                            [item.id]: remaining
                          })
                        }
                        style={{ minHeight: 40, height: 40, padding: '0 12px', fontSize: 14 }}
                      >
                        Tamamı
                      </Button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button
                        type="button"
                        onClick={() =>
                          setRefundQtys({
                            ...refundQtys,
                            [item.id]: Math.max(0, currentReturn - 1000)
                          })
                        }
                        disabled={currentReturn <= 0}
                        style={{ width: 36, height: 36, fontSize: 18, cursor: 'pointer' }}
                      >
                        -
                      </button>
                      <span style={{ minWidth: 68, textAlign: 'center', fontWeight: 700 }}>
                        {formatQty(currentReturn, 'ADET')}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setRefundQtys({
                            ...refundQtys,
                            [item.id]: Math.min(remaining, currentReturn + 1000)
                          })
                        }
                        disabled={currentReturn >= remaining}
                        style={{ width: 36, height: 36, fontSize: 18, cursor: 'pointer' }}
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 16, color: 'var(--muted)' }}>
              İade Ödeme Yöntemi
            </label>
            <select
              value={refundMethod}
              onChange={(e) => setRefundMethod(e.target.value as PaymentMethod)}
              style={{
                height: 48,
                padding: '0 12px',
                fontSize: 18,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                width: '100%',
                backgroundColor: 'var(--surface)'
              }}
            >
              {Array.from(new Set(selectedSale.payments.map((p) => p.method))).map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20 }}>
            <span>İade Tutarı:</span>
            <span style={{ fontWeight: 700, color: 'var(--red)' }} className="tabular-nums">
              {formatTL(totalRefundAmount)}
            </span>
          </div>

          {error && (
            <div style={{ color: 'var(--red)', fontSize: 16, fontWeight: 600 }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', gap: 12 }}>
            <Button
              type="button"
              variant="plain"
              onClick={() => setSelectedSale(null)}
              style={{ flex: 1 }}
              disabled={isRefunding}
            >
              Geri
            </Button>
            <Button
              type="button"
              variant="red"
              onClick={handleConfirmRefund}
              disabled={!hasAnyRefund || isRefunding}
              style={{ flex: 1 }}
            >
              İadeyi Tamamla
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
