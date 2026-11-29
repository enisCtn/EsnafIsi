import React, { useState, useEffect, useRef } from 'react'
import { api } from '../../api'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { MoneyInput } from '../../ui/MoneyInput'
import { Toast } from '../../ui/Toast'
import { NewProductDialog } from '../Satis/NewProductDialog'
import { formatTL } from '../../../shared/money'
import { parseDateTR, formatDateTR } from '../../../shared/dates'
import type { Product } from '../../../shared/api-types'
import type { Unit } from '../../../shared/enums'

interface Supplier {
  id: number
  name: string
  phone?: string | null
  note?: string | null
}

interface PendingItem {
  id: string
  productId: number
  name: string
  barcode: string | null
  unit: Unit
  qtyMilli: number
  unitCostKurus: number
  expiryDate: string | null
}

export const MalGirisiScreen: React.FC<{ onGlobalDataChange?: () => void }> = ({
  onGlobalDataChange
}) => {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('')
  const [isNewSupplierOpen, setIsNewSupplierOpen] = useState(false)
  const [newSupplierName, setNewSupplierName] = useState('')
  const [newSupplierPhone, setNewSupplierPhone] = useState('')

  // Search / Scan state
  const [scanValue, setScanValue] = useState('')
  const [isNewProductOpen, setIsNewProductOpen] = useState(false)
  const [pendingBarcode, setPendingBarcode] = useState('')

  // Active intake row state
  const [activeProduct, setActiveProduct] = useState<Product | null>(null)
  const [qtyValue, setQtyValue] = useState<string>('1')
  const [unitCostKurus, setUnitCostKurus] = useState<number | null>(0)
  const [sktValue, setSktValue] = useState<string>('')
  const [sktError, setSktError] = useState<string | null>(null)

  // Pending delivery list
  const [pendingItems, setPendingItems] = useState<PendingItem[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // Input refs for sequential focus navigation: Miktar -> Alış -> SKT -> Add
  const scanInputRef = useRef<HTMLInputElement>(null)
  const qtyInputRef = useRef<HTMLInputElement>(null)
  const costInputRef = useRef<HTMLInputElement>(null)
  const sktInputRef = useRef<HTMLInputElement>(null)

  const loadSuppliers = async () => {
    try {
      const data = await api<Supplier[]>('GET', '/api/suppliers')
      setSuppliers(data)
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadSuppliers()
  }, [])

  const handleCreateSupplier = async () => {
    if (!newSupplierName.trim()) return
    try {
      const created = await api<Supplier>('POST', '/api/suppliers', {
        name: newSupplierName.trim(),
        phone: newSupplierPhone.trim() || null
      })
      setIsNewSupplierOpen(false)
      setNewSupplierName('')
      setNewSupplierPhone('')
      await loadSuppliers()
      setSelectedSupplierId(String(created.id))
      setToastMessage('✓ Tedarikçi kaydedildi')
    } catch (err: any) {
      alert(err.message || 'Tedarikçi kaydedilemedi')
    }
  }

  const handleScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const query = scanValue.trim()
    if (!query) return

    try {
      let product: Product | null = null
      const isDigits = /^\d{8,14}$/.test(query)

      if (isDigits) {
        try {
          product = await api<Product>('GET', `/api/products/barcode/${query}`)
        } catch (err: any) {
          if (err.code === 'URUN_BULUNAMADI' || err.status === 404) {
            setPendingBarcode(query)
            setIsNewProductOpen(true)
            return
          }
          throw err
        }
      } else {
        const results = await api<Product[]>('GET', `/api/products?q=${encodeURIComponent(query)}`)
        if (results.length > 0) {
          product = results[0]
        } else {
          setPendingBarcode(query)
          setIsNewProductOpen(true)
          return
        }
      }

      if (product) {
        selectProductForRow(product)
      }
    } catch {
      // fallback
    }
  }

  const selectProductForRow = (product: Product) => {
    setActiveProduct(product)
    setScanValue('')
    setQtyValue(product.unit === 'KG' ? '1,000' : '1')
    setUnitCostKurus(product.lastCostKurus ?? 0)
    setSktValue('')
    setSktError(null)

    // Focus Miktar input next tick
    setTimeout(() => {
      qtyInputRef.current?.focus()
      qtyInputRef.current?.select()
    }, 50)
  }

  const handleSktChange = (val: string) => {
    setSktValue(val)
    if (!val.trim()) {
      setSktError(null)
      return
    }
    const parsed = parseDateTR(val)
    if (!parsed) {
      setSktError('Geçersiz SKT (GG.AA.YY)')
    } else {
      setSktError(null)
    }
  }

  const handleAddActiveRow = () => {
    if (!activeProduct) return

    // Validate SKT
    const trimmedSkt = sktValue.trim()
    let parsedSkt: string | null = null
    if (trimmedSkt) {
      parsedSkt = parseDateTR(trimmedSkt)
      if (!parsedSkt) {
        setSktError('Geçersiz SKT (GG.AA.YY)')
        sktInputRef.current?.focus()
        return
      }
    }

    // Validate Qty
    let qtyMilli = 1000
    if (activeProduct.unit === 'KG') {
      const normalized = qtyValue.replace(',', '.')
      const num = parseFloat(normalized)
      if (isNaN(num) || num <= 0) {
        alert('Lütfen geçerli bir miktar girin')
        qtyInputRef.current?.focus()
        return
      }
      qtyMilli = Math.round(num * 1000)
    } else {
      const num = parseInt(qtyValue, 10)
      if (isNaN(num) || num <= 0) {
        alert('Lütfen geçerli bir adet girin')
        qtyInputRef.current?.focus()
        return
      }
      qtyMilli = num * 1000
    }

    const costKurus = unitCostKurus ?? 0

    const newItem: PendingItem = {
      id: `${activeProduct.id}-${Date.now()}-${Math.random()}`,
      productId: activeProduct.id,
      name: activeProduct.name,
      barcode: activeProduct.barcode,
      unit: activeProduct.unit,
      qtyMilli,
      unitCostKurus: costKurus,
      expiryDate: parsedSkt
    }

    setPendingItems((prev) => [...prev, newItem])
    setActiveProduct(null)
    setScanValue('')
    setSktError(null)

    // Return focus to scan input
    setTimeout(() => {
      scanInputRef.current?.focus()
    }, 50)
  }

  const handleRemoveItem = (id: string) => {
    setPendingItems((prev) => prev.filter((item) => item.id !== id))
  }

  const handleSaveIntake = async () => {
    if (pendingItems.length === 0) return

    try {
      setIsSubmitting(true)
      const payload = {
        supplierId: selectedSupplierId ? Number(selectedSupplierId) : null,
        items: pendingItems.map((item) => ({
          productId: item.productId,
          qtyMilli: item.qtyMilli,
          unitCostKurus: item.unitCostKurus,
          expiryDate: item.expiryDate || undefined
        }))
      }

      await api('POST', '/api/stock/receive', payload)
      setToastMessage('✓ Mal girişi kaydedildi')
      setPendingItems([])
      setSelectedSupplierId('')
      setActiveProduct(null)
      onGlobalDataChange?.()
      scanInputRef.current?.focus()
    } catch (err: any) {
      alert(err.message || 'Mal girişi kaydedilemedi')
    } finally {
      setIsSubmitting(false)
    }
  }

  const totalCost = pendingItems.reduce(
    (sum, item) => sum + Math.round((item.unitCostKurus * item.qtyMilli) / 1000),
    0
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Top Bar: Supplier Selection & Scan Header */}
      <div
        style={{
          padding: '16px 24px',
          background: 'var(--surface)',
          borderBottom: '2px solid var(--line)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
            <label style={{ fontSize: 16, fontWeight: 600, color: 'var(--muted)', whiteSpace: 'nowrap' }}>
              Tedarikçi:
            </label>
            <select
              value={selectedSupplierId}
              onChange={(e) => setSelectedSupplierId(e.target.value)}
              style={{
                height: 48,
                padding: '0 12px',
                fontSize: 16,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                outline: 'none',
                flex: 1,
                maxWidth: 400
              }}
            >
              <option value="">Tedarikçi Seçilmedi (İsteğe Bağlı)</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.phone ? `(${s.phone})` : ''}
                </option>
              ))}
            </select>
            <Button
              variant="plain"
              onClick={() => setIsNewSupplierOpen(true)}
              style={{ height: 48, padding: '0 16px', fontSize: 16 }}
            >
              + Yeni Tedarikçi
            </Button>
          </div>
        </div>

        {/* Scan Bar or Active Product Row */}
        {!activeProduct ? (
          <form onSubmit={handleScanSubmit} style={{ display: 'flex', gap: 12 }}>
            <input
              ref={scanInputRef}
              type="text"
              placeholder="Barkod okutun veya ürün adı yazıp Enter'a basın..."
              value={scanValue}
              onChange={(e) => setScanValue(e.target.value)}
              autoFocus
              style={{
                flex: 1,
                height: 56,
                padding: '0 16px',
                fontSize: 20,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                outline: 'none'
              }}
            />
            <Button
              type="submit"
              variant="primary"
              style={{ minHeight: 56, height: 56, padding: '0 28px', fontSize: 18 }}
            >
              Ürün Bul
            </Button>
          </form>
        ) : (
          <div
            style={{
              padding: 16,
              background: 'var(--bg)',
              borderRadius: 'var(--radius)',
              border: '2px solid var(--line)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: 20, fontWeight: 700 }}>{activeProduct.name}</span>
                {activeProduct.barcode && (
                  <span style={{ marginLeft: 12, color: 'var(--muted)', fontSize: 15 }}>
                    Barkod: {activeProduct.barcode}
                  </span>
                )}
                <span style={{ marginLeft: 12, color: 'var(--muted)', fontSize: 15 }}>
                  Birim: {activeProduct.unit}
                </span>
              </div>
              <Button
                variant="plain"
                onClick={() => {
                  setActiveProduct(null)
                  scanInputRef.current?.focus()
                }}
                style={{ height: 36, minHeight: 36, padding: '0 12px', fontSize: 14 }}
              >
                Vazgeç
              </Button>
            </div>

            {/* Sequential Input Flow: Miktar -> Alış Fiyatı -> SKT -> Enter adds row */}
            <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
              {/* Miktar */}
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: 4, fontSize: 14, color: 'var(--muted)', fontWeight: 600 }}>
                  Miktar ({activeProduct.unit})
                </label>
                <input
                  ref={qtyInputRef}
                  type="text"
                  value={qtyValue}
                  onChange={(e) => setQtyValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      costInputRef.current?.focus()
                      costInputRef.current?.select()
                    }
                  }}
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

              {/* Alış Fiyatı */}
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: 4, fontSize: 14, color: 'var(--muted)', fontWeight: 600 }}>
                  Alış Fiyatı (TL)
                </label>
                <MoneyInput
                  inputRef={costInputRef}
                  value={unitCostKurus}
                  onChange={setUnitCostKurus}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      sktInputRef.current?.focus()
                      sktInputRef.current?.select()
                    }
                  }}
                  style={{ width: '100%', height: 48 }}
                />
              </div>

              {/* SKT */}
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: 4, fontSize: 14, color: 'var(--muted)', fontWeight: 600 }}>
                  Son Kullanma Tarihi (GG.AA.YY)
                </label>
                <input
                  ref={sktInputRef}
                  type="text"
                  placeholder="GG.AA.YY (İsteğe bağlı)"
                  value={sktValue}
                  onChange={(e) => handleSktChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddActiveRow()
                    }
                  }}
                  aria-invalid={!!sktError}
                  style={{
                    height: 48,
                    padding: '0 12px',
                    fontSize: 18,
                    borderRadius: 'var(--radius)',
                    border: `2px solid ${sktError ? 'var(--red)' : 'var(--line)'}`,
                    width: '100%',
                    outline: 'none',
                    background: sktError ? 'var(--red-bg)' : 'var(--surface)'
                  }}
                />
                {sktError && (
                  <div style={{ color: 'var(--red)', fontSize: 13, marginTop: 4, fontWeight: 600 }}>
                    {sktError}
                  </div>
                )}
              </div>

              {/* Add Button */}
              <div style={{ alignSelf: 'flex-end' }}>
                <Button
                  variant="green"
                  onClick={handleAddActiveRow}
                  style={{ minHeight: 48, height: 48, padding: '0 24px', fontSize: 16 }}
                >
                  Satıra Ekle
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Pending Items Table */}
      <div style={{ flex: 1, padding: 24, overflowY: 'auto' }}>
        {pendingItems.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--muted)', fontSize: 18 }}>
            Giriş yapılacak ürünler burada listelenecektir. Barkod okutarak başlayın.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--line)', color: 'var(--muted)', fontSize: 15 }}>
                <th style={{ padding: '12px' }}>Ürün Adı</th>
                <th style={{ padding: '12px' }}>Barkod</th>
                <th style={{ padding: '12px', textAlign: 'right' }}>Miktar</th>
                <th style={{ padding: '12px', textAlign: 'right' }}>Alış Fiyatı</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>SKT</th>
                <th style={{ padding: '12px', textAlign: 'right' }}>Satır Tutarı</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {pendingItems.map((item) => {
                const lineTotal = Math.round((item.unitCostKurus * item.qtyMilli) / 1000)
                const qtyText =
                  item.unit === 'KG'
                    ? `${(item.qtyMilli / 1000).toFixed(3).replace('.', ',')} kg`
                    : `${Math.round(item.qtyMilli / 1000)} adet`

                return (
                  <tr key={item.id} style={{ borderBottom: '1px solid var(--line)', fontSize: 16 }}>
                    <td style={{ padding: '14px 12px', fontWeight: 600 }}>{item.name}</td>
                    <td style={{ padding: '14px 12px', color: 'var(--muted)' }}>{item.barcode || '-'}</td>
                    <td style={{ padding: '14px 12px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      {qtyText}
                    </td>
                    <td style={{ padding: '14px 12px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      {formatTL(item.unitCostKurus)}
                    </td>
                    <td style={{ padding: '14px 12px', textAlign: 'center' }}>
                      {item.expiryDate ? formatDateTR(item.expiryDate) : '-'}
                    </td>
                    <td
                      style={{
                        padding: '14px 12px',
                        textAlign: 'right',
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums'
                      }}
                    >
                      {formatTL(lineTotal)}
                    </td>
                    <td style={{ padding: '14px 12px', textAlign: 'center' }}>
                      <Button
                        variant="red"
                        onClick={() => handleRemoveItem(item.id)}
                        style={{ minHeight: 36, height: 36, padding: '0 12px', fontSize: 14 }}
                      >
                        Sil
                      </Button>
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
            <span style={{ fontSize: 14, color: 'var(--muted)', display: 'block' }}>ÜRÜN SAYISI</span>
            <span style={{ fontSize: 24, fontWeight: 700 }}>{pendingItems.length} çeşit</span>
          </div>
          <div>
            <span style={{ fontSize: 14, color: 'var(--muted)', display: 'block' }}>TOPLAM ALIŞ TUTARI</span>
            <span
              style={{
                fontSize: 32,
                fontWeight: 700,
                color: 'var(--green)',
                fontVariantNumeric: 'tabular-nums'
              }}
            >
              {formatTL(totalCost)}
            </span>
          </div>
        </div>

        <Button
          variant="green"
          onClick={handleSaveIntake}
          disabled={pendingItems.length === 0 || isSubmitting}
          style={{ minHeight: 56, height: 56, padding: '0 36px', fontSize: 22, fontWeight: 700 }}
        >
          {isSubmitting ? 'Kaydediliyor...' : 'Girişi Kaydet'}
        </Button>
      </div>

      {/* Yeni Tedarikçi Dialog */}
      <Dialog
        isOpen={isNewSupplierOpen}
        onClose={() => setIsNewSupplierOpen(false)}
        onConfirm={handleCreateSupplier}
        title="Yeni Tedarikçi"
        maxWidth={460}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 15, color: 'var(--muted)' }}>
              Tedarikçi Adı / Firma *
            </label>
            <input
              autoFocus
              type="text"
              placeholder="Örn: Özgıda Ltd."
              value={newSupplierName}
              onChange={(e) => setNewSupplierName(e.target.value)}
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
              placeholder="05XX XXX XX XX"
              value={newSupplierPhone}
              onChange={(e) => setNewSupplierPhone(e.target.value)}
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
            <Button variant="plain" onClick={() => setIsNewSupplierOpen(false)}>
              Vazgeç
            </Button>
            <Button variant="green" onClick={handleCreateSupplier} disabled={!newSupplierName.trim()}>
              Kaydet
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Yeni Ürün Dialog (bilinmeyen barkod okutulduğunda) */}
      <NewProductDialog
        isOpen={isNewProductOpen}
        barcode={pendingBarcode}
        onClose={() => {
          setIsNewProductOpen(false)
          setPendingBarcode('')
          scanInputRef.current?.focus()
        }}
        onSaved={(product) => {
          setIsNewProductOpen(false)
          setPendingBarcode('')
          selectProductForRow(product)
        }}
      />

      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}
    </div>
  )
}
