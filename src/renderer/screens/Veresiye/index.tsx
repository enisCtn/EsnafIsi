import React, { useState, useEffect } from 'react'
import { api } from '../../api'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { MoneyInput } from '../../ui/MoneyInput'
import { Toast } from '../../ui/Toast'
import { IconAlertTriangle, IconPlus, IconCash } from '../../ui/icons'
import { formatTL } from '../../../shared/money'
import { formatDateTR } from '../../../shared/dates'
import { resolvePreferences, DEFAULT_PREFERENCES, type PreferenceKeyMap } from '../../../shared/preferences'
import type { CustomerWithBalance, LedgerRow } from '../../../shared/api-types'

export const VeresiyeScreen: React.FC = () => {
  const [customers, setCustomers] = useState<CustomerWithBalance[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null)
  const [history, setHistory] = useState<LedgerRow[]>([])
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [prefs, setPrefs] = useState<PreferenceKeyMap>(DEFAULT_PREFERENCES)

  // Dialog states
  const [isNewCustomerOpen, setIsNewCustomerOpen] = useState(false)
  const [isPaymentOpen, setIsPaymentOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)

  // Payment dialog state
  const [paymentAmountKurus, setPaymentAmountKurus] = useState<number | null>(null)
  const [paymentMethod, setPaymentMethod] = useState<'NAKIT' | 'KART'>('NAKIT')
  const [paymentNote, setPaymentNote] = useState('')
  const [paymentError, setPaymentError] = useState<string | null>(null)
  const [confirmOverpayment, setConfirmOverpayment] = useState(false)

  // New customer form state
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [newLimitKurus, setNewLimitKurus] = useState<number | null>(null)
  const [newNote, setNewNote] = useState('')

  // Edit customer form state
  const [editName, setEditName] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editLimitKurus, setEditLimitKurus] = useState<number | null>(null)
  const [editNote, setEditNote] = useState('')

  const loadCustomers = async () => {
    try {
      const q = searchQuery.trim()
      const data = await api<CustomerWithBalance[]>('GET', `/api/customers?q=${encodeURIComponent(q)}&sort=debt`)
      setCustomers(data)
      if (selectedCustomerId && !data.some((c) => c.id === selectedCustomerId)) {
        setSelectedCustomerId(null)
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    api<Record<string, any>>('GET', '/api/settings')
      .then((s) => setPrefs(resolvePreferences(s)))
      .catch(() => {})
  }, [])

  useEffect(() => {
    loadCustomers()
  }, [searchQuery])

  useEffect(() => {
    if (selectedCustomerId) {
      api<LedgerRow[]>('GET', `/api/customers/${selectedCustomerId}/history`)
        .then(setHistory)
        .catch(() => setHistory([]))
    } else {
      setHistory([])
    }
  }, [selectedCustomerId])

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId) || null

  const totalOpenVeresiye = customers.reduce(
    (sum, c) => (c.balanceKurus > 0 ? sum + c.balanceKurus : sum),
    0
  )

  const handleCreateCustomer = async () => {
    if (!newName.trim()) return
    try {
      const created = await api<CustomerWithBalance>('POST', '/api/customers', {
        name: newName.trim(),
        phone: newPhone.trim() || null,
        note: newNote.trim() || null,
        creditLimitKurus: newLimitKurus
      })
      setIsNewCustomerOpen(false)
      setNewName('')
      setNewPhone('')
      setNewLimitKurus(null)
      setNewNote('')
      setToastMessage('✓ Yeni müşteri kaydedildi')
      await loadCustomers()
      setSelectedCustomerId(created.id)
    } catch (err: any) {
      alert(err.message || 'Müşteri kaydedilemedi')
    }
  }

  const handleUpdateCustomer = async () => {
    if (!selectedCustomer || !editName.trim()) return
    try {
      await api('PATCH', `/api/customers/${selectedCustomer.id}`, {
        name: editName.trim(),
        phone: editPhone.trim() || null,
        note: editNote.trim() || null,
        creditLimitKurus: editLimitKurus
      })
      setIsEditOpen(false)
      setToastMessage('✓ Müşteri bilgileri güncellendi')
      await loadCustomers()
    } catch (err: any) {
      alert(err.message || 'Müşteri güncellenemedi')
    }
  }

  const isOverpayment =
    selectedCustomer != null &&
    paymentAmountKurus != null &&
    paymentAmountKurus > 0 &&
    paymentAmountKurus > Math.max(0, selectedCustomer.balanceKurus)

  const handleReceivePayment = async () => {
    if (!selectedCustomer || !paymentAmountKurus || paymentAmountKurus <= 0) {
      setPaymentError('Lütfen geçerli bir tutar girin.')
      return
    }

    if (isOverpayment && !confirmOverpayment) {
      setPaymentError('Mevcut borçtan fazla ödeme almak için lütfen aşağıdaki onay kutusunu işaretleyin.')
      return
    }

    try {
      await api('POST', `/api/customers/${selectedCustomer.id}/payments`, {
        amountKurus: paymentAmountKurus,
        method: paymentMethod,
        note: paymentNote.trim() || null
      })
      setIsPaymentOpen(false)
      setPaymentAmountKurus(null)
      setPaymentNote('')
      setPaymentError(null)
      setConfirmOverpayment(false)
      setToastMessage('✓ Ödeme kaydedildi')
      await loadCustomers()
      const updatedHistory = await api<LedgerRow[]>('GET', `/api/customers/${selectedCustomer.id}/history`)
      setHistory(updatedHistory)
    } catch (err: any) {
      setPaymentError(err.message || 'Ödeme kaydedilemedi.')
    }
  }

  const openPaymentDialog = () => {
    if (!selectedCustomer) return
    setPaymentAmountKurus(null)
    setPaymentMethod('NAKIT')
    setPaymentNote('')
    setPaymentError(null)
    setConfirmOverpayment(false)
    setIsPaymentOpen(true)
  }

  const openEditDialog = () => {
    if (!selectedCustomer) return
    setEditName(selectedCustomer.name)
    setEditPhone(selectedCustomer.phone || '')
    setEditLimitKurus(selectedCustomer.creditLimitKurus || null)
    setEditNote(selectedCustomer.note || '')
    setIsEditOpen(true)
  }

  return (
    <div style={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
      {/* Left Column: Customer List */}
      <div
        style={{
          width: 420,
          borderRight: '2px solid var(--line)',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--surface)'
        }}
      >
        <div style={{ padding: 16, borderBottom: '2px solid var(--line)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontSize: 15, color: 'var(--muted)', fontWeight: 600 }}>TOPLAM AÇIK VERESİYE</span>
            <span style={{ fontSize: 24, fontWeight: 700, color: 'var(--red)', fontVariantNumeric: 'tabular-nums' }}>
              {formatTL(totalOpenVeresiye)}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              placeholder="Müşteri ara (isim/tel)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                flex: 1,
                height: 44,
                padding: '0 12px',
                fontSize: 16,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                outline: 'none'
              }}
            />
            <Button
              variant="green"
              icon={<IconPlus size={18} />}
              onClick={() => setIsNewCustomerOpen(true)}
              style={{ minHeight: 44, height: 44, padding: '0 16px', fontSize: 16 }}
            >
              Yeni Müşteri
            </Button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {customers.length === 0 ? (
            <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
              Kayıtlı veresiye müşterisi bulunamadı.
            </div>
          ) : (
            customers.map((c) => {
              const isSelected = c.id === selectedCustomerId
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedCustomerId(c.id)}
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid var(--line)',
                    cursor: 'pointer',
                    background: isSelected ? 'var(--green-bg)' : 'transparent',
                    borderLeft: isSelected ? '4px solid var(--green)' : '4px solid transparent',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 18 }}>{c.name}</div>
                    {c.phone && <div style={{ fontSize: 14, color: 'var(--muted)' }}>{c.phone}</div>}
                  </div>
                  <div
                    style={{
                      fontSize: 20,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: c.balanceKurus > 0 ? 'var(--red)' : 'var(--green)'
                    }}
                  >
                    {formatTL(c.balanceKurus)}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Right Column: Customer Detail */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {selectedCustomer ? (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
            {/* Top Detail Card */}
            <div
              style={{
                padding: 24,
                background: 'var(--surface)',
                borderBottom: '2px solid var(--line)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <h2 style={{ fontSize: 28, margin: 0 }}>{selectedCustomer.name}</h2>
                  <Button
                    variant="plain"
                    onClick={openEditDialog}
                    style={{ minHeight: 32, height: 32, padding: '0 12px', fontSize: 14 }}
                  >
                    Düzenle
                  </Button>
                </div>
                <div style={{ marginTop: 8, color: 'var(--muted)', fontSize: 16, display: 'flex', gap: 16 }}>
                  {selectedCustomer.phone && <span>Tel: <strong>{selectedCustomer.phone}</strong></span>}
                  {selectedCustomer.creditLimitKurus != null && (
                    <span>Limit: <strong>{formatTL(selectedCustomer.creditLimitKurus)}</strong></span>
                  )}
                  {selectedCustomer.note && <span>Not: {selectedCustomer.note}</span>}
                </div>

                {prefs.enableVeresiyeLimitWarning &&
                  selectedCustomer.creditLimitKurus != null &&
                  selectedCustomer.balanceKurus > selectedCustomer.creditLimitKurus && (
                    <div
                      style={{
                        marginTop: 12,
                        padding: '6px 12px',
                        background: 'var(--amber-bg)',
                        color: 'var(--amber)',
                        borderRadius: 'var(--radius)',
                        fontWeight: 600,
                        fontSize: 14,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6
                      }}
                    >
                      <IconAlertTriangle size={16} />
                      <span>Kredi limiti ({formatTL(selectedCustomer.creditLimitKurus)}) aşıldı!</span>
                    </div>
                  )}
              </div>

              <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                <span style={{ fontSize: 14, color: 'var(--muted)', fontWeight: 600 }}>MEVCUT BORÇ</span>
                <span
                  style={{
                    fontSize: 48,
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    color: selectedCustomer.balanceKurus > 0 ? 'var(--red)' : 'var(--green)',
                    lineHeight: 1
                  }}
                >
                  {formatTL(selectedCustomer.balanceKurus)}
                </span>
                <Button
                  variant="green"
                  icon={<IconCash size={20} />}
                  onClick={openPaymentDialog}
                  style={{ minHeight: 52, height: 52, padding: '0 28px', fontSize: 20, marginTop: 4 }}
                >
                  Ödeme Al
                </Button>
              </div>
            </div>

            {/* History Table */}
            <div style={{ flex: 1, padding: 24, overflowY: 'auto' }}>
              <h3 style={{ margin: '0 0 16px 0', fontSize: 20 }}>Hesap Hareketleri</h3>
              {history.length === 0 ? (
                <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
                  Bu müşteriye ait hesap hareketi bulunmuyor.
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--line)', color: 'var(--muted)', fontSize: 14 }}>
                      <th style={{ padding: '8px 12px' }}>Tarih</th>
                      <th style={{ padding: '8px 12px' }}>İşlem</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right' }}>Tutar</th>
                      <th style={{ padding: '8px 12px', textAlign: 'right' }}>Kalan Bakiye</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((row) => {
                      let description = 'İşlem'
                      if (row.type === 'BORC') {
                        description = row.saleId ? `Satış #${row.saleId}` : 'Borçlandırma'
                      } else if (row.type === 'ODEME') {
                        description = `Ödeme (${row.method === 'KART' ? 'Kart' : 'Nakit'})`
                      } else if (row.type === 'IADE') {
                        description = 'İade'
                      }
                      if (row.note && row.note.trim() !== description) {
                        description += ` - ${row.note}`
                      }

                      return (
                        <tr key={row.id} style={{ borderBottom: '1px solid var(--line)', fontSize: 16 }}>
                          <td style={{ padding: '12px' }}>{formatDateTR(row.createdAt)}</td>
                          <td style={{ padding: '12px' }}>{description}</td>
                          <td
                            style={{
                              padding: '12px',
                              textAlign: 'right',
                              fontWeight: 600,
                              fontVariantNumeric: 'tabular-nums',
                              color: row.type === 'BORC' ? 'var(--red)' : 'var(--green)'
                            }}
                          >
                            {row.type === 'BORC' ? '+' : '-'} {formatTL(row.amountKurus)}
                          </td>
                          <td
                            style={{
                              padding: '12px',
                              textAlign: 'right',
                              fontWeight: 600,
                              fontVariantNumeric: 'tabular-nums'
                            }}
                          >
                            {formatTL(row.runningBalanceKurus)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        ) : (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: 18 }}>
            Detaylarını görmek veya ödeme almak için soldan bir müşteri seçin.
          </div>
        )}
      </div>

      {/* Ödeme Al Dialog */}
      {selectedCustomer && (
        <Dialog
          isOpen={isPaymentOpen}
          onClose={() => setIsPaymentOpen(false)}
          onConfirm={handleReceivePayment}
          title={`Ödeme Al - ${selectedCustomer.name}`}
          maxWidth={480}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18 }}>
              <span style={{ color: 'var(--muted)' }}>Mevcut Borç:</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--red)' }}>
                {formatTL(selectedCustomer.balanceKurus)}
              </strong>
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 16, color: 'var(--muted)' }}>
                Alınan Tutar
              </label>
              <MoneyInput
                autoFocus
                value={paymentAmountKurus}
                onChange={(val) => {
                  setPaymentAmountKurus(val)
                  setConfirmOverpayment(false)
                  setPaymentError(null)
                }}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 16, color: 'var(--muted)' }}>
                Ödeme Yöntemi
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button
                  variant={paymentMethod === 'NAKIT' ? 'primary' : 'plain'}
                  onClick={() => setPaymentMethod('NAKIT')}
                  style={{ flex: 1, height: 48 }}
                >
                  Nakit
                </Button>
                <Button
                  variant={paymentMethod === 'KART' ? 'primary' : 'plain'}
                  onClick={() => setPaymentMethod('KART')}
                  style={{ flex: 1, height: 48 }}
                >
                  Kredi Kartı
                </Button>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 16, color: 'var(--muted)' }}>
                Not (İsteğe Bağlı)
              </label>
              <input
                type="text"
                placeholder="Örn: Kısmi ödeme"
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                style={{
                  height: 48,
                  padding: '0 12px',
                  fontSize: 16,
                  borderRadius: 'var(--radius)',
                  border: '2px solid var(--line)',
                  width: '100%',
                  outline: 'none'
                }}
              />
            </div>

            {/* Live New Balance Preview */}
            <div
              style={{
                marginTop: 8,
                padding: '12px 16px',
                background: 'var(--bg)',
                borderRadius: 'var(--radius)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <span style={{ fontSize: 16, color: 'var(--muted)' }}>Kalan Borç:</span>
              <span
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  color:
                    selectedCustomer.balanceKurus - (paymentAmountKurus || 0) > 0
                      ? 'var(--red)'
                      : 'var(--green)'
                }}
              >
                {formatTL(selectedCustomer.balanceKurus - (paymentAmountKurus || 0))}
              </span>
            </div>

            {isOverpayment && (
              <div
                style={{
                  padding: '12px 14px',
                  background: 'var(--amber-bg)',
                  border: '2px solid var(--amber-solid)',
                  borderRadius: 'var(--radius)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8
                }}
              >
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--amber)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <IconAlertTriangle size={16} />
                  <span>
                    Girilen tutar mevcut borçtan ({formatTL(Math.max(0, selectedCustomer.balanceKurus))}) fazla.
                    Müşteri {formatTL((paymentAmountKurus || 0) - selectedCustomer.balanceKurus)} alacaklı (avans) duruma geçecek.
                  </span>
                </div>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 14,
                    fontWeight: 600,
                    color: 'var(--ink)',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={confirmOverpayment}
                    onChange={(e) => {
                      setConfirmOverpayment(e.target.checked)
                      setPaymentError(null)
                    }}
                    style={{ width: 18, height: 18, cursor: 'pointer' }}
                  />
                  <span>Fazla ödemeyi (alacak/avans) onaylıyorum</span>
                </label>
              </div>
            )}

            {paymentError && (
              <div style={{ color: 'var(--red)', fontSize: 14, fontWeight: 600 }}>{paymentError}</div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
              <Button variant="plain" onClick={() => setIsPaymentOpen(false)}>
                Vazgeç
              </Button>
              <Button
                variant="green"
                onClick={handleReceivePayment}
                disabled={!paymentAmountKurus || paymentAmountKurus <= 0 || (isOverpayment && !confirmOverpayment)}
              >
                Ödemeyi Kaydet
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Yeni Müşteri Dialog */}
      <Dialog
        isOpen={isNewCustomerOpen}
        onClose={() => setIsNewCustomerOpen(false)}
        onConfirm={handleCreateCustomer}
        title="Yeni Veresiye Müşterisi"
        maxWidth={460}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
              Müşteri Adı Soyadı *
            </label>
            <input
              autoFocus
              type="text"
              placeholder="Örn: Ahmet Yılmaz"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              style={{
                height: 48,
                padding: '0 12px',
                fontSize: 16,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                width: '100%',
                outline: 'none'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
              Telefon Numarası
            </label>
            <input
              type="text"
              placeholder="05XX XXX XX XX"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              style={{
                height: 48,
                padding: '0 12px',
                fontSize: 16,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                width: '100%',
                outline: 'none'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
              Veresiye Limiti (TL)
            </label>
            <MoneyInput
              value={newLimitKurus}
              onChange={setNewLimitKurus}
              placeholder="İsteğe bağlı"
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>Not</label>
            <input
              type="text"
              placeholder="Örn: 3. blok no 12"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              style={{
                height: 48,
                padding: '0 12px',
                fontSize: 16,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                width: '100%',
                outline: 'none'
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            <Button variant="plain" onClick={() => setIsNewCustomerOpen(false)}>
              Vazgeç
            </Button>
            <Button variant="green" onClick={handleCreateCustomer} disabled={!newName.trim()}>
              Kaydet
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Müşteri Düzenle Dialog */}
      {selectedCustomer && (
        <Dialog
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          onConfirm={handleUpdateCustomer}
          title="Müşteri Bilgilerini Düzenle"
          maxWidth={460}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
                Müşteri Adı Soyadı *
              </label>
              <input
                autoFocus
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                style={{
                  height: 48,
                  padding: '0 12px',
                  fontSize: 16,
                  borderRadius: 'var(--radius)',
                  border: '2px solid var(--line)',
                  width: '100%',
                  outline: 'none'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
                Telefon
              </label>
              <input
                type="text"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                style={{
                  height: 48,
                  padding: '0 12px',
                  fontSize: 16,
                  borderRadius: 'var(--radius)',
                  border: '2px solid var(--line)',
                  width: '100%',
                  outline: 'none'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
                Veresiye Limiti
              </label>
              <MoneyInput
                value={editLimitKurus}
                onChange={setEditLimitKurus}
                placeholder="Limitsiz"
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>Not</label>
              <input
                type="text"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                style={{
                  height: 48,
                  padding: '0 12px',
                  fontSize: 16,
                  borderRadius: 'var(--radius)',
                  border: '2px solid var(--line)',
                  width: '100%',
                  outline: 'none'
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
              <Button variant="plain" onClick={() => setIsEditOpen(false)}>
                Vazgeç
              </Button>
              <Button variant="primary" onClick={handleUpdateCustomer} disabled={!editName.trim()}>
                Güncelle
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}
    </div>
  )
}
