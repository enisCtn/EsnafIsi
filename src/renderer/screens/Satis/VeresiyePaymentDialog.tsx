import React, { useState, useEffect } from 'react'
import { Dialog } from '../../ui/Dialog'
import { Button } from '../../ui/Button'
import { IconAlertTriangle, IconPlus, IconCheck } from '../../ui/icons'
import { formatTL } from '../../../shared/money'
import { api } from '../../api'
import type { CustomerWithBalance } from '../../../shared/api-types'

export interface VeresiyePaymentDialogProps {
  isOpen: boolean
  totalKurus: number
  enableLimitWarning?: boolean
  onClose: () => void
  onConfirm: (customerId: number) => void
}

export const VeresiyePaymentDialog: React.FC<VeresiyePaymentDialogProps> = ({
  isOpen,
  totalKurus,
  enableLimitWarning = true,
  onClose,
  onConfirm
}) => {
  const [search, setSearch] = useState('')
  const [customersList, setCustomersList] = useState<CustomerWithBalance[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerWithBalance | null>(null)
  const [isCreatingNew, setIsCreatingNew] = useState(false)
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')

  useEffect(() => {
    if (!isOpen) return
    let active = true

    async function loadCustomers() {
      try {
        const query = search ? `?q=${encodeURIComponent(search)}` : ''
        const list = await api<CustomerWithBalance[]>('GET', `/api/customers${query}`)
        if (active) {
          setCustomersList(list)
        }
      } catch {
        // ignore
      }
    }

    loadCustomers()
    return () => {
      active = false
    }
  }, [isOpen, search])

  useEffect(() => {
    if (isOpen) {
      setSearch('')
      setSelectedCustomer(null)
      setIsCreatingNew(false)
      setNewName('')
      setNewPhone('')
    }
  }, [isOpen])

  const handleCreateCustomer = async () => {
    if (!newName.trim()) return
    try {
      const created = await api<CustomerWithBalance>('POST', '/api/customers', {
        name: newName.trim(),
        phone: newPhone.trim() || null
      })
      setSelectedCustomer({ ...created, balanceKurus: 0 })
      setIsCreatingNew(false)
    } catch {
      // ignore
    }
  }

  const oldBalance = selectedCustomer?.balanceKurus ?? 0
  const newBalance = oldBalance + totalKurus
  const isOverLimit =
    enableLimitWarning &&
    selectedCustomer?.creditLimitKurus != null &&
    newBalance > selectedCustomer.creditLimitKurus

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={() => selectedCustomer && onConfirm(selectedCustomer.id)}
      title="Veresiye ile Satış"
      maxWidth={520}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {!isCreatingNew ? (
          <>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label style={{ fontSize: 16, color: 'var(--muted)' }}>Müşteri Ara</label>
                <button
                  type="button"
                  onClick={() => setIsCreatingNew(true)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--focus)',
                    fontSize: 16,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4
                  }}
                >
                  <IconPlus size={16} />
                  <span>Yeni Müşteri Ekle</span>
                </button>
              </div>
              <input
                autoFocus
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Müşteri adı veya telefon..."
                style={{
                  height: 52,
                  padding: '0 16px',
                  fontSize: 18,
                  borderRadius: 'var(--radius)',
                  border: '2px solid var(--line)',
                  width: '100%',
                  outline: 'none'
                }}
              />
            </div>

            <div
              style={{
                maxHeight: 180,
                overflowY: 'auto',
                border: '1px solid var(--line)',
                borderRadius: 'var(--radius)'
              }}
            >
              {customersList.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setSelectedCustomer(c)}
                  style={{
                    padding: '12px 16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    borderBottom: '1px solid var(--line)',
                    backgroundColor:
                      selectedCustomer?.id === c.id ? 'var(--focus)' : 'var(--surface)',
                    color: selectedCustomer?.id === c.id ? '#FFFFFF' : 'var(--ink)'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    {c.phone && (
                      <div style={{ fontSize: 14, opacity: 0.8 }}>{c.phone}</div>
                    )}
                  </div>
                  <div style={{ fontWeight: 700 }} className="tabular-nums">
                    Borç: {formatTL(c.balanceKurus)}
                  </div>
                </div>
              ))}
              {customersList.length === 0 && (
                <div style={{ padding: 16, textAlign: 'center', color: 'var(--muted)' }}>
                  Müşteri bulunamadı
                </div>
              )}
            </div>
          </>
        ) : (
          <div style={{ padding: 12, backgroundColor: 'var(--surface)', borderRadius: 'var(--radius)', border: '1px solid var(--line)' }}>
            <div style={{ fontWeight: 700, marginBottom: 12 }}>Yeni Müşteri</div>
            <input
              type="text"
              placeholder="Ad Soyad"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              style={{
                height: 48,
                padding: '0 12px',
                fontSize: 18,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                width: '100%',
                marginBottom: 8
              }}
            />
            <input
              type="text"
              placeholder="Telefon (İsteğe bağlı)"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              style={{
                height: 48,
                padding: '0 12px',
                fontSize: 18,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                width: '100%',
                marginBottom: 12
              }}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <Button type="button" variant="plain" onClick={() => setIsCreatingNew(false)} style={{ flex: 1, minHeight: 44 }}>
                Vazgeç
              </Button>
              <Button type="button" variant="primary" onClick={handleCreateCustomer} disabled={!newName.trim()} style={{ flex: 1, minHeight: 44 }}>
                Kaydet
              </Button>
            </div>
          </div>
        )}

        {selectedCustomer && (
          <div
            style={{
              padding: 16,
              borderRadius: 'var(--radius)',
              backgroundColor: isOverLimit ? 'var(--amber-bg)' : 'var(--bg)',
              border: `2px solid ${isOverLimit ? 'var(--amber-solid)' : 'var(--line)'}`
            }}
          >
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>
              {selectedCustomer.name}
            </div>
            <div style={{ fontSize: 18 }} className="tabular-nums">
              Eski borç {formatTL(oldBalance)} →{' '}
              <strong style={{ color: 'var(--red)' }}>Yeni borç {formatTL(newBalance)}</strong>
            </div>
            {isOverLimit && (
              <div
                style={{
                  color: 'var(--amber)',
                  fontSize: 15,
                  fontWeight: 700,
                  marginTop: 6,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <IconAlertTriangle size={18} />
                <span>
                  Dikkat: Müşteri kredi limitini ({formatTL(selectedCustomer.creditLimitKurus!)}) aşıyor!
                </span>
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', gap: 12 }}>
          <Button type="button" variant="plain" onClick={onClose} style={{ flex: 1 }}>
            İptal
          </Button>
          <Button
            type="button"
            variant="primary"
            icon={<IconCheck size={20} />}
            onClick={() => selectedCustomer && onConfirm(selectedCustomer.id)}
            disabled={!selectedCustomer}
            style={{ flex: 1 }}
          >
            Veresiye Satışı Onayla
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
