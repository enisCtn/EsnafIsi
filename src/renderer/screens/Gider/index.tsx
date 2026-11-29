import React, { useState, useEffect } from 'react'
import { api } from '../../api'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { MoneyInput } from '../../ui/MoneyInput'
import { Toast } from '../../ui/Toast'
import {
  IconBolt,
  IconDroplet,
  IconFlame,
  IconHome,
  IconWifi,
  IconCalculator,
  IconReceipt,
  IconGift,
  IconCashOut
} from '../../ui/icons'
import { formatTL } from '../../../shared/money'
import { todayLocal } from '../../../shared/dates'
import type { Expense, ProductWithStock } from '../../../shared/api-types'
import type { ExpenseCategory, MoneySource } from '../../../shared/enums'

const EXPENSE_CATEGORIES: {
  key: ExpenseCategory
  label: string
  defaultSource: MoneySource
  icon: React.ReactNode
}[] = [
  { key: 'ELEKTRIK', label: 'Elektrik', defaultSource: 'BANKA', icon: <IconBolt size={20} /> },
  { key: 'SU', label: 'Su', defaultSource: 'BANKA', icon: <IconDroplet size={20} /> },
  { key: 'DOGALGAZ', label: 'Doğalgaz', defaultSource: 'BANKA', icon: <IconFlame size={20} /> },
  { key: 'KIRA', label: 'Kira', defaultSource: 'BANKA', icon: <IconHome size={20} /> },
  { key: 'INTERNET', label: 'İnternet', defaultSource: 'BANKA', icon: <IconWifi size={20} /> },
  { key: 'MUHASEBE', label: 'Muhasebe', defaultSource: 'BANKA', icon: <IconCalculator size={20} /> },
  { key: 'DIGER', label: 'Diğer Masraf', defaultSource: 'KASA', icon: <IconReceipt size={20} /> }
]

export const GiderScreen: React.FC = () => {
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // Standard Expense Dialog
  const [isExpenseOpen, setIsExpenseOpen] = useState(false)
  const [activeCategory, setActiveCategory] = useState<{ key: ExpenseCategory; label: string; defaultSource: MoneySource } | null>(null)
  const [expenseAmountKurus, setExpenseAmountKurus] = useState<number | null>(null)
  const [expenseSource, setExpenseSource] = useState<MoneySource>('BANKA')
  const [expenseNote, setExpenseNote] = useState('')

  // İkram Dialog
  const [isIkramOpen, setIsIkramOpen] = useState(false)
  const [ikramSearch, setIkramSearch] = useState('')
  const [ikramProducts, setIkramProducts] = useState<ProductWithStock[]>([])
  const [selectedIkramProduct, setSelectedIkramProduct] = useState<ProductWithStock | null>(null)
  const [ikramQty, setIkramQty] = useState('1')
  const [ikramNote, setIkramNote] = useState('')

  // Para Çıkışı Dialog
  const [isWithdrawalOpen, setIsWithdrawalOpen] = useState(false)
  const [withdrawalAmountKurus, setWithdrawalAmountKurus] = useState<number | null>(null)
  const [withdrawalNote, setWithdrawalNote] = useState('')

  const loadExpenses = async () => {
    try {
      const today = todayLocal()
      const data = await api<Expense[]>('GET', `/api/expenses?from=${today}&to=${today}`)
      setExpenses(data)
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadExpenses()
  }, [])

  useEffect(() => {
    if (ikramSearch.trim()) {
      api<ProductWithStock[]>('GET', `/api/products?q=${encodeURIComponent(ikramSearch.trim())}`)
        .then(setIkramProducts)
        .catch(() => setIkramProducts([]))
    } else {
      setIkramProducts([])
    }
  }, [ikramSearch])

  const openExpenseDialog = (cat: { key: ExpenseCategory; label: string; defaultSource: MoneySource }) => {
    setActiveCategory(cat)
    setExpenseAmountKurus(null)
    setExpenseSource(cat.defaultSource)
    setExpenseNote('')
    setIsExpenseOpen(true)
  }

  const handleSaveExpense = async () => {
    if (!activeCategory || !expenseAmountKurus || expenseAmountKurus <= 0) return

    try {
      await api('POST', '/api/expenses', {
        category: activeCategory.key,
        amountKurus: expenseAmountKurus,
        source: expenseSource,
        note: expenseNote.trim() || null
      })
      setIsExpenseOpen(false)
      setToastMessage('✓ Gider kaydedildi')
      await loadExpenses()
    } catch (err: any) {
      alert(err.message || 'Gider kaydedilemedi')
    }
  }

  const handleSaveIkram = async () => {
    if (!selectedIkramProduct) return
    const num =
      selectedIkramProduct.unit === 'KG'
        ? Math.round(parseFloat(ikramQty.replace(',', '.')) * 1000)
        : parseInt(ikramQty, 10) * 1000

    if (isNaN(num) || num <= 0) {
      alert('Lütfen geçerli bir miktar girin')
      return
    }

    try {
      const result = await api<Expense>('POST', '/api/expenses/ikram', {
        productId: selectedIkramProduct.id,
        qtyMilli: num,
        note: ikramNote.trim() || null
      })
      setIsIkramOpen(false)
      setSelectedIkramProduct(null)
      setIkramSearch('')
      setIkramQty('1')
      setIkramNote('')
      setToastMessage(`✓ İkram kaydedildi. Stoktan düşüldü, maliyet ${formatTL(result.amountKurus)}`)
      await loadExpenses()
    } catch (err: any) {
      alert(err.message || 'İkram kaydedilemedi')
    }
  }

  const handleSaveWithdrawal = async () => {
    if (!withdrawalAmountKurus || withdrawalAmountKurus <= 0) return

    try {
      await api('POST', '/api/expenses/withdrawal', {
        amountKurus: withdrawalAmountKurus,
        note: withdrawalNote.trim() || null
      })
      setIsWithdrawalOpen(false)
      setWithdrawalAmountKurus(null)
      setWithdrawalNote('')
      setToastMessage('✓ Kasadan para çıkışı kaydedildi')
      await loadExpenses()
    } catch (err: any) {
      alert(err.message || 'Para çıkışı kaydedilemedi')
    }
  }

  const totalCashExpenses = expenses
    .filter((e) => e.source === 'KASA')
    .reduce((sum, e) => sum + e.amountKurus, 0)

  const totalBankExpenses = expenses
    .filter((e) => e.source === 'BANKA' && e.category !== 'IKRAM')
    .reduce((sum, e) => sum + e.amountKurus, 0)

  const totalIkramExpenses = expenses
    .filter((e) => e.category === 'IKRAM')
    .reduce((sum, e) => sum + e.amountKurus, 0)

  const grandTotal = totalCashExpenses + totalBankExpenses + totalIkramExpenses

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Category Buttons Grid & Action Cards */}
      <div
        style={{
          padding: 24,
          background: 'var(--surface)',
          borderBottom: '2px solid var(--line)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16
        }}
      >
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--muted)' }}>
          HIZLI GİDER / FATURA GİRİŞİ
        </div>

        {/* Categories Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 12 }}>
          {EXPENSE_CATEGORIES.map((cat) => (
            <Button
              key={cat.key}
              variant="plain"
              icon={cat.icon}
              onClick={() => openExpenseDialog(cat)}
              style={{
                minHeight: 64,
                height: 64,
                fontSize: 17,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              {cat.label}
            </Button>
          ))}
        </div>

        {/* Special Actions: İkram & Kasadan Para Çıkışı */}
        <div style={{ display: 'flex', gap: 16, marginTop: 8 }}>
          <Button
            variant="plain"
            icon={<IconGift size={22} />}
            onClick={() => {
              setSelectedIkramProduct(null)
              setIkramSearch('')
              setIkramQty('1')
              setIkramNote('')
              setIsIkramOpen(true)
            }}
            style={{
              flex: 1,
              minHeight: 56,
              height: 56,
              fontSize: 18,
              fontWeight: 700,
              border: '2px solid var(--green)',
              color: 'var(--green)',
              background: 'var(--green-bg)'
            }}
          >
            İkram Kaydet (Müşteri / Personele İkram)
          </Button>

          <Button
            variant="amber"
            icon={<IconCashOut size={22} />}
            onClick={() => {
              setWithdrawalAmountKurus(null)
              setWithdrawalNote('')
              setIsWithdrawalOpen(true)
            }}
            style={{
              flex: 1,
              minHeight: 56,
              height: 56,
              fontSize: 18,
              fontWeight: 700
            }}
          >
            Kasadan Para Çıkışı (Bozuk Para / Şahsi Çekim)
          </Button>
        </div>
      </div>

      {/* Today's Expenses Table */}
      <div style={{ flex: 1, padding: 24, overflowY: 'auto' }}>
        <h3 style={{ margin: '0 0 16px 0', fontSize: 20 }}>Bugünün Giderleri</h3>
        {expenses.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--muted)', fontSize: 18 }}>
            Bugün henüz herhangi bir gider kaydı yapılmadı.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--line)', color: 'var(--muted)', fontSize: 15 }}>
                <th style={{ padding: 12 }}>Saat</th>
                <th style={{ padding: 12 }}>Kategori</th>
                <th style={{ padding: 12 }}>Ödeme Kaynağı</th>
                <th style={{ padding: 12 }}>Açıklama / Not</th>
                <th style={{ padding: 12, textAlign: 'right' }}>Tutar</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => {
                const timeStr = new Date(e.createdAt).toLocaleTimeString('tr-TR', {
                  hour: '2-digit',
                  minute: '2-digit'
                })

                return (
                  <tr key={e.id} style={{ borderBottom: '1px solid var(--line)', fontSize: 16 }}>
                    <td style={{ padding: 14 }}>{timeStr}</td>
                    <td style={{ padding: 14, fontWeight: 600 }}>{e.category}</td>
                    <td style={{ padding: 14 }}>
                      <span
                        style={{
                          padding: '4px 10px',
                          borderRadius: 'var(--radius)',
                          fontSize: 13,
                          fontWeight: 700,
                          background:
                            e.category === 'IKRAM'
                              ? 'var(--bg)'
                              : e.source === 'KASA'
                                ? 'var(--amber-bg)'
                                : 'var(--green-bg)',
                          color:
                            e.category === 'IKRAM'
                              ? 'var(--blue)'
                              : e.source === 'KASA'
                                ? 'var(--amber)'
                                : 'var(--green)'
                        }}
                      >
                        {e.category === 'IKRAM'
                          ? 'STOKTAN'
                          : e.source === 'KASA'
                            ? 'KASADAN'
                            : 'BANKADAN'}
                      </span>
                    </td>
                    <td style={{ padding: 14, color: 'var(--muted)' }}>{e.note || '-'}</td>
                    <td
                      style={{
                        padding: 14,
                        textAlign: 'right',
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                        color: 'var(--red)'
                      }}
                    >
                      {formatTL(e.amountKurus)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Bottom Summary Bar */}
      <div
        style={{
          padding: '16px 24px',
          background: 'var(--surface)',
          borderTop: '2px solid var(--line)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <div style={{ display: 'flex', gap: 32, alignItems: 'center' }}>
          <div>
            <span style={{ fontSize: 14, color: 'var(--muted)', display: 'block' }}>KASADAN ÇIKAN</span>
            <span style={{ fontSize: 24, fontWeight: 700, color: 'var(--amber)', fontVariantNumeric: 'tabular-nums' }}>
              {formatTL(totalCashExpenses)}
            </span>
          </div>
          <div>
            <span style={{ fontSize: 14, color: 'var(--muted)', display: 'block' }}>BANKADAN ÖDENEN</span>
            <span style={{ fontSize: 24, fontWeight: 700, color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>
              {formatTL(totalBankExpenses)}
            </span>
          </div>
          {totalIkramExpenses > 0 && (
            <div>
              <span style={{ fontSize: 14, color: 'var(--muted)', display: 'block' }}>STOKTAN İKRAM</span>
              <span style={{ fontSize: 24, fontWeight: 700, color: 'var(--blue)', fontVariantNumeric: 'tabular-nums' }}>
                {formatTL(totalIkramExpenses)}
              </span>
            </div>
          )}
        </div>

        <div>
          <span style={{ fontSize: 14, color: 'var(--muted)', display: 'block', textAlign: 'right' }}>
            GÜNLÜK TOPLAM GİDER
          </span>
          <span
            style={{
              fontSize: 32,
              fontWeight: 700,
              color: 'var(--red)',
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            {formatTL(grandTotal)}
          </span>
        </div>
      </div>

      {/* Gider Kayıt Dialog */}
      {activeCategory && (
        <Dialog
          isOpen={isExpenseOpen}
          onClose={() => setIsExpenseOpen(false)}
          onConfirm={handleSaveExpense}
          title={`${activeCategory.label} Gideri Kaydet`}
          maxWidth={460}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
                Tutar (TL) *
              </label>
              <MoneyInput
                autoFocus
                value={expenseAmountKurus}
                onChange={setExpenseAmountKurus}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
                Ödeme Kaynağı
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button
                  variant={expenseSource === 'BANKA' ? 'primary' : 'plain'}
                  onClick={() => setExpenseSource('BANKA')}
                  style={{ flex: 1, height: 48 }}
                >
                  Bankadan (Hesap / Kart)
                </Button>
                <Button
                  variant={expenseSource === 'KASA' ? 'primary' : 'plain'}
                  onClick={() => setExpenseSource('KASA')}
                  style={{ flex: 1, height: 48 }}
                >
                  Kasadan (Nakit)
                </Button>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
                Açıklama / Not
              </label>
              <input
                type="text"
                placeholder="Örn: Kasım ayı faturası"
                value={expenseNote}
                onChange={(e) => setExpenseNote(e.target.value)}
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
              <Button variant="plain" onClick={() => setIsExpenseOpen(false)}>
                Vazgeç
              </Button>
              <Button
                variant="primary"
                onClick={handleSaveExpense}
                disabled={!expenseAmountKurus || expenseAmountKurus <= 0}
              >
                Gideri Kaydet
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {/* İkram Dialog */}
      <Dialog
        isOpen={isIkramOpen}
        onClose={() => setIsIkramOpen(false)}
        onConfirm={handleSaveIkram}
        title="İkram Kaydı (Stoktan Düşüş)"
        maxWidth={500}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {!selectedIkramProduct ? (
            <div>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
                İkram Edilen Ürünü Ara
              </label>
              <input
                autoFocus
                type="text"
                placeholder="Ürün adı veya barkod..."
                value={ikramSearch}
                onChange={(e) => setIkramSearch(e.target.value)}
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
              <div style={{ marginTop: 8, maxHeight: 200, overflowY: 'auto' }}>
                {ikramProducts.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      setSelectedIkramProduct(p)
                      setIkramQty('1')
                    }}
                    style={{
                      padding: '10px 12px',
                      borderBottom: '1px solid var(--line)',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>{p.name}</div>
                      <div style={{ fontSize: 13, color: 'var(--muted)' }}>Barkod: {p.barcode || '-'}</div>
                    </div>
                    <Button variant="plain" style={{ height: 32, minHeight: 32, padding: '0 10px', fontSize: 13 }}>
                      Seç
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div
                style={{
                  padding: 12,
                  background: 'var(--bg)',
                  borderRadius: 'var(--radius)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 18 }}>{selectedIkramProduct.name}</div>
                  <div style={{ fontSize: 14, color: 'var(--muted)' }}>
                    Birim: {selectedIkramProduct.unit} | Stok: {selectedIkramProduct.stockMilli / 1000}
                  </div>
                </div>
                <Button
                  variant="plain"
                  onClick={() => setSelectedIkramProduct(null)}
                  style={{ height: 32, minHeight: 32, padding: '0 10px', fontSize: 13 }}
                >
                  Değiştir
                </Button>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
                  İkram Miktarı ({selectedIkramProduct.unit}) *
                </label>
                <input
                  autoFocus
                  type="text"
                  value={ikramQty}
                  onChange={(e) => setIkramQty(e.target.value)}
                  style={{
                    height: 48,
                    padding: '0 12px',
                    fontSize: 18,
                    borderRadius: 'var(--radius)',
                    border: '2px solid var(--line)',
                    width: '100%',
                    outline: 'none'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
                  Açıklama / Not
                </label>
                <input
                  type="text"
                  placeholder="Örn: Müşteri çay ikramı"
                  value={ikramNote}
                  onChange={(e) => setIkramNote(e.target.value)}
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
                <Button variant="plain" onClick={() => setIsIkramOpen(false)}>
                  Vazgeç
                </Button>
                <Button variant="green" onClick={handleSaveIkram}>
                  İkramı Onayla
                </Button>
              </div>
            </div>
          )}
        </div>
      </Dialog>

      {/* Kasadan Para Çıkışı Dialog */}
      <Dialog
        isOpen={isWithdrawalOpen}
        onClose={() => setIsWithdrawalOpen(false)}
        onConfirm={handleSaveWithdrawal}
        title="Kasadan Para Çıkışı"
        maxWidth={460}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
              Çıkarılan Tutar (TL) *
            </label>
            <MoneyInput
              autoFocus
              value={withdrawalAmountKurus}
              onChange={setWithdrawalAmountKurus}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
              Sebep / Not
            </label>
            <input
              type="text"
              placeholder="Örn: Bozuk para temini, şahsi kullanım"
              value={withdrawalNote}
              onChange={(e) => setWithdrawalNote(e.target.value)}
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
            <Button variant="plain" onClick={() => setIsWithdrawalOpen(false)}>
              Vazgeç
            </Button>
            <Button
              variant="primary"
              onClick={handleSaveWithdrawal}
              disabled={!withdrawalAmountKurus || withdrawalAmountKurus <= 0}
            >
              Para Çıkışını Onayla
            </Button>
          </div>
        </div>
      </Dialog>

      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}
    </div>
  )
}
