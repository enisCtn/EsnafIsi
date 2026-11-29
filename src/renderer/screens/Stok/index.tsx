import React, { useState, useEffect } from 'react'
import { api } from '../../api'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { MoneyInput } from '../../ui/MoneyInput'
import { Toast } from '../../ui/Toast'
import { NewProductDialog } from '../Satis/NewProductDialog'
import { formatTL } from '../../../shared/money'
import { formatQty } from '../../../shared/qty'
import { formatDateTR } from '../../../shared/dates'
import { resolvePreferences, DEFAULT_PREFERENCES, type PreferenceKeyMap } from '../../../shared/preferences'
import type { AlertsResult, ProductWithStock, Product } from '../../../shared/api-types'
import type { Unit } from '../../../shared/enums'

export type StokFilterKey = 'ALL' | 'EXPIRED' | 'EXPIRING' | 'OUT_OF_STOCK' | 'LOW_STOCK'

interface BatchItem {
  id: number
  productId: number
  supplierId?: number | null
  qtyReceivedMilli: number
  qtyLeftMilli: number
  unitCostKurus: number
  expiryDate?: string | null
  receivedAt: string
}

const QUICK_COLORS = [
  { label: 'Mavi', value: '#1F5FBF' },
  { label: 'Yeşil', value: '#1E7B45' },
  { label: 'Turuncu', value: '#8A5A00' },
  { label: 'Kırmızı', value: '#B42318' },
  { label: 'Mor', value: '#6E3CBC' },
  { label: 'Gri', value: '#5B6168' }
]

export const StokScreen: React.FC<{
  requestedFilter?: { filter: StokFilterKey; nonce: number } | null
  onGlobalDataChange?: () => void
}> = ({ requestedFilter, onGlobalDataChange }) => {
  const [alerts, setAlerts] = useState<AlertsResult | null>(null)
  const [products, setProducts] = useState<ProductWithStock[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<StokFilterKey>('ALL')
  const [prefs, setPrefs] = useState<PreferenceKeyMap>(DEFAULT_PREFERENCES)

  // Selected product detail modal
  const [selectedProduct, setSelectedProduct] = useState<ProductWithStock | null>(null)
  const [batches, setBatches] = useState<BatchItem[]>([])
  const [isDetailOpen, setIsDetailOpen] = useState(false)

  // Edit fields in detail modal
  const [editName, setEditName] = useState('')
  const [editBarcode, setEditBarcode] = useState('')
  const [editUnit, setEditUnit] = useState<Unit>('ADET')
  const [editSalePrice, setEditSalePrice] = useState<number | null>(0)
  const [editMinStock, setEditMinStock] = useState<string>('0')
  const [editIsQuickKey, setEditIsQuickKey] = useState(false)
  const [editQuickOrder, setEditQuickOrder] = useState<string>('1')
  const [editQuickColor, setEditQuickColor] = useState<string>('#1F5FBF')

  // Action Dialogs: Fire, Tedarikçi İade, Sayım Düzelt, Yeni Ürün
  const [activeBatch, setActiveBatch] = useState<BatchItem | null>(null)
  const [isFireOpen, setIsFireOpen] = useState(false)
  const [fireQty, setFireQty] = useState('1')

  const [isReturnOpen, setIsReturnOpen] = useState(false)
  const [returnQty, setReturnQty] = useState('1')

  const [isAdjustOpen, setIsAdjustOpen] = useState(false)
  const [adjustQty, setAdjustQty] = useState('0')

  const [isNewProductOpen, setIsNewProductOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const loadAlerts = async () => {
    try {
      const data = await api<AlertsResult>('GET', '/api/alerts')
      setAlerts(data)
    } catch {
      // ignore
    }
  }

  const loadProducts = async (): Promise<ProductWithStock[]> => {
    try {
      const q = searchQuery.trim()
      const data = await api<ProductWithStock[]>('GET', `/api/products?q=${encodeURIComponent(q)}`)
      setProducts(data)
      return data
    } catch {
      return []
    }
  }

  useEffect(() => {
    loadAlerts()
    api<Record<string, any>>('GET', '/api/settings')
      .then((s) => setPrefs(resolvePreferences(s)))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (requestedFilter) {
      setActiveFilter(requestedFilter.filter)
    }
  }, [requestedFilter])

  useEffect(() => {
    if (!prefs.enableExpiryTracking && (activeFilter === 'EXPIRED' || activeFilter === 'EXPIRING')) {
      setActiveFilter('ALL')
    }
  }, [prefs.enableExpiryTracking, activeFilter])

  useEffect(() => {
    loadProducts()
  }, [searchQuery])

  const getNextAvailableQuickOrder = (excludeProductId?: number): number => {
    const used = new Set(
      products
        .filter((p) => p.isQuickKey && p.id !== excludeProductId && p.quickKeyOrder != null)
        .map((p) => p.quickKeyOrder!)
    )
    for (let slot = 1; slot <= 20; slot++) {
      if (!used.has(slot)) return slot
    }
    return 1
  }

  const openProductDetail = async (prod: ProductWithStock) => {
    setSelectedProduct(prod)
    setEditName(prod.name)
    setEditBarcode(prod.barcode || '')
    setEditUnit(prod.unit)
    setEditSalePrice(prod.salePriceKurus)
    setEditMinStock(
      prod.unit === 'KG'
        ? (prod.minStockMilli / 1000).toFixed(3).replace('.', ',')
        : String(Math.round(prod.minStockMilli / 1000))
    )
    setEditIsQuickKey(prod.isQuickKey || false)
    setEditQuickOrder(
      prod.isQuickKey && prod.quickKeyOrder
        ? String(prod.quickKeyOrder)
        : String(getNextAvailableQuickOrder(prod.id))
    )
    setEditQuickColor(prod.quickKeyColor || '#1F5FBF')

    try {
      const batchList = await api<BatchItem[]>('GET', `/api/stock/batches?productId=${prod.id}`)
      setBatches(batchList)
    } catch {
      setBatches([])
    }
    setIsDetailOpen(true)
  }

  const parsedEditQuickOrder = parseInt(editQuickOrder, 10)
  const quickKeyConflict =
    editIsQuickKey && selectedProduct && !isNaN(parsedEditQuickOrder)
      ? products.find(
          (p) =>
            p.id !== selectedProduct.id &&
            p.isQuickKey &&
            p.quickKeyOrder === parsedEditQuickOrder
        ) || null
      : null

  const refreshSelectedProduct = async (productId: number) => {
    const refreshed = await loadProducts()
    const match = refreshed.find((p) => p.id === productId)
    if (match) {
      setSelectedProduct(match)
    }
    await loadAlerts()
    onGlobalDataChange?.()
  }

  const handleSaveProduct = async () => {
    if (!selectedProduct || !editName.trim()) return
    if (quickKeyConflict) {
      alert(
        `Sıra #${parsedEditQuickOrder} zaten "${quickKeyConflict.name}" ürününde kullanılıyor. Lütfen farklı bir sıra numarası seçin.`
      )
      return
    }

    const minStockNum =
      editUnit === 'KG'
        ? Math.round(parseFloat(editMinStock.replace(',', '.')) * 1000) || 0
        : (parseInt(editMinStock, 10) || 0) * 1000

    try {
      await api('PATCH', `/api/products/${selectedProduct.id}`, {
        name: editName.trim(),
        barcode: editBarcode.trim() || null,
        unit: editUnit,
        salePriceKurus: editSalePrice ?? 0,
        minStockMilli: minStockNum,
        isQuickKey: editIsQuickKey,
        quickKeyOrder: editIsQuickKey ? parseInt(editQuickOrder, 10) || 1 : null,
        quickKeyColor: editIsQuickKey ? editQuickColor : null
      })

      setToastMessage('✓ Ürün güncellendi')
      setIsDetailOpen(false)
      await loadProducts()
      await loadAlerts()
      onGlobalDataChange?.()
    } catch (err: any) {
      alert(err.message || 'Ürün güncellenemedi')
    }
  }

  const handleFireSubmit = async () => {
    if (!activeBatch || !selectedProduct) return
    const num =
      selectedProduct.unit === 'KG'
        ? Math.round(parseFloat(fireQty.replace(',', '.')) * 1000)
        : parseInt(fireQty, 10) * 1000

    if (isNaN(num) || num <= 0) {
      alert('Lütfen geçerli bir miktar girin')
      return
    }

    try {
      await api('POST', `/api/stock/batch/${activeBatch.id}/consume`, {
        qtyMilli: num,
        type: 'FIRE'
      })
      setIsFireOpen(false)
      setActiveBatch(null)
      setToastMessage('✓ Fire/Zayi kaydedildi')
      const updatedBatches = await api<BatchItem[]>('GET', `/api/stock/batches?productId=${selectedProduct.id}`)
      setBatches(updatedBatches)
      await refreshSelectedProduct(selectedProduct.id)
    } catch (err: any) {
      alert(err.message || 'İşlem başarısız')
    }
  }

  const handleReturnSubmit = async () => {
    if (!activeBatch || !selectedProduct) return
    const num =
      selectedProduct.unit === 'KG'
        ? Math.round(parseFloat(returnQty.replace(',', '.')) * 1000)
        : parseInt(returnQty, 10) * 1000

    if (isNaN(num) || num <= 0) {
      alert('Lütfen geçerli bir miktar girin')
      return
    }

    try {
      await api('POST', `/api/stock/batch/${activeBatch.id}/consume`, {
        qtyMilli: num,
        type: 'TEDARIKCI_IADE'
      })
      setIsReturnOpen(false)
      setActiveBatch(null)
      setToastMessage('✓ Tedarikçiye iade kaydedildi')
      const updatedBatches = await api<BatchItem[]>('GET', `/api/stock/batches?productId=${selectedProduct.id}`)
      setBatches(updatedBatches)
      await refreshSelectedProduct(selectedProduct.id)
    } catch (err: any) {
      alert(err.message || 'İşlem başarısız')
    }
  }

  const handleAdjustSubmit = async () => {
    if (!selectedProduct) return
    const num =
      selectedProduct.unit === 'KG'
        ? Math.round(parseFloat(adjustQty.replace(',', '.')) * 1000)
        : parseInt(adjustQty, 10) * 1000

    if (isNaN(num) || num < 0) {
      alert('Lütfen geçerli bir sayım miktarı girin')
      return
    }

    try {
      await api('POST', '/api/stock/adjust', {
        productId: selectedProduct.id,
        countedMilli: num
      })
      setIsAdjustOpen(false)
      setToastMessage('✓ Sayım düzeltildi')
      const updatedBatches = await api<BatchItem[]>('GET', `/api/stock/batches?productId=${selectedProduct.id}`)
      setBatches(updatedBatches)
      await refreshSelectedProduct(selectedProduct.id)
    } catch (err: any) {
      alert(err.message || 'İşlem başarısız')
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Top Alert Filter Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: prefs.enableExpiryTracking ? 'repeat(4, 1fr)' : 'repeat(2, 1fr)',
          gap: 16,
          padding: 16,
          background: 'var(--surface)',
          borderBottom: '2px solid var(--line)'
        }}
      >
        {/* Tarihi Geçmiş */}
        {prefs.enableExpiryTracking && (
          <div
            onClick={() => setActiveFilter(activeFilter === 'EXPIRED' ? 'ALL' : 'EXPIRED')}
            style={{
              padding: 16,
              borderRadius: 'var(--radius)',
              cursor: 'pointer',
              border: `2px solid ${activeFilter === 'EXPIRED' ? 'var(--red)' : 'var(--line)'}`,
              background: activeFilter === 'EXPIRED' ? 'var(--red-bg)' : 'var(--surface)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--red)' }}>TARİHİ GEÇMİŞ</div>
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>Satışı durdurulmalı</div>
            </div>
            <div style={{ fontSize: 36, fontWeight: 700, color: 'var(--red)', fontVariantNumeric: 'tabular-nums' }}>
              {alerts?.expired.length ?? 0}
            </div>
          </div>
        )}

        {/* SKT Yaklaşan */}
        {prefs.enableExpiryTracking && (
          <div
            onClick={() => setActiveFilter(activeFilter === 'EXPIRING' ? 'ALL' : 'EXPIRING')}
            style={{
              padding: 16,
              borderRadius: 'var(--radius)',
              cursor: 'pointer',
              border: `2px solid ${activeFilter === 'EXPIRING' ? 'var(--amber)' : 'var(--line)'}`,
              background: activeFilter === 'EXPIRING' ? 'var(--amber-bg)' : 'var(--surface)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--amber)' }}>SKT YAKLAŞAN</div>
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>Öne çıkarılmalı</div>
            </div>
            <div style={{ fontSize: 36, fontWeight: 700, color: 'var(--amber)', fontVariantNumeric: 'tabular-nums' }}>
              {alerts?.expiringSoon.length ?? 0}
            </div>
          </div>
        )}

        {/* Biten */}
        <div
          onClick={() => setActiveFilter(activeFilter === 'OUT_OF_STOCK' ? 'ALL' : 'OUT_OF_STOCK')}
          style={{
            padding: 16,
            borderRadius: 'var(--radius)',
            cursor: 'pointer',
            border: `2px solid ${activeFilter === 'OUT_OF_STOCK' ? 'var(--red)' : 'var(--line)'}`,
            background: activeFilter === 'OUT_OF_STOCK' ? 'var(--red-bg)' : 'var(--surface)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--red)' }}>BİTEN ÜRÜNLER</div>
            <div style={{ fontSize: 13, color: 'var(--muted)' }}>Stokta kalmadı</div>
          </div>
          <div style={{ fontSize: 36, fontWeight: 700, color: 'var(--red)', fontVariantNumeric: 'tabular-nums' }}>
            {alerts?.outOfStock.length ?? 0}
          </div>
        </div>

        {/* Azalan */}
        <div
          onClick={() => setActiveFilter(activeFilter === 'LOW_STOCK' ? 'ALL' : 'LOW_STOCK')}
          style={{
            padding: 16,
            borderRadius: 'var(--radius)',
            cursor: 'pointer',
            border: `2px solid ${activeFilter === 'LOW_STOCK' ? 'var(--amber)' : 'var(--line)'}`,
            background: activeFilter === 'LOW_STOCK' ? 'var(--amber-bg)' : 'var(--surface)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--amber)' }}>AZALANLAR</div>
            <div style={{ fontSize: 13, color: 'var(--muted)' }}>Kritik stok altı</div>
          </div>
          <div style={{ fontSize: 36, fontWeight: 700, color: 'var(--amber)', fontVariantNumeric: 'tabular-nums' }}>
            {alerts?.lowStock.length ?? 0}
          </div>
        </div>
      </div>

      {/* Search and Action Bar */}
      <div
        style={{
          padding: 16,
          background: 'var(--surface)',
          borderBottom: '2px solid var(--line)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1 }}>
          <input
            type="text"
            placeholder="Ürün adı veya barkod ile filtrele..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              flex: 1,
              maxWidth: 400,
              height: 48,
              padding: '0 12px',
              fontSize: 16,
              borderRadius: 'var(--radius)',
              border: '2px solid var(--line)',
              outline: 'none'
            }}
          />
          {activeFilter !== 'ALL' && (
            <Button
              variant="plain"
              onClick={() => setActiveFilter('ALL')}
              style={{ height: 48, minHeight: 48, padding: '0 16px', fontSize: 15 }}
            >
              Filtreyi Temizle (Tüm Ürünler)
            </Button>
          )}
        </div>

        <Button
          variant="green"
          onClick={() => setIsNewProductOpen(true)}
          style={{ height: 48, minHeight: 48, padding: '0 24px', fontSize: 16 }}
        >
          + Yeni Ürün Ekle
        </Button>
      </div>

      {/* Main Content Area */}
      <div style={{ flex: 1, padding: 24, overflowY: 'auto' }}>
        {/* Render based on active filter */}
        {activeFilter === 'EXPIRED' && (
          <div>
            <h3 style={{ margin: '0 0 16px 0', color: 'var(--red)' }}>Tarihi Geçmiş Partiler</h3>
            {alerts?.expired.length === 0 ? (
              <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
                Tarihi geçmiş ürün bulunmuyor.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--line)', color: 'var(--muted)', fontSize: 14 }}>
                    <th style={{ padding: 12 }}>Ürün Adı</th>
                    <th style={{ padding: 12 }}>Barkod</th>
                    <th style={{ padding: 12, textAlign: 'right' }}>Kalan Miktar</th>
                    <th style={{ padding: 12, textAlign: 'center' }}>SKT</th>
                    <th style={{ padding: 12, textAlign: 'center' }}>İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts?.expired.map((b) => (
                    <tr key={b.batchId} style={{ borderBottom: '1px solid var(--line)', fontSize: 16 }}>
                      <td style={{ padding: 12, fontWeight: 600 }}>{b.productName}</td>
                      <td style={{ padding: 12, color: 'var(--muted)' }}>{b.barcode || '-'}</td>
                      <td style={{ padding: 12, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {b.unit === 'KG'
                          ? `${(b.qtyLeftMilli / 1000).toFixed(3).replace('.', ',')} kg`
                          : `${Math.round(b.qtyLeftMilli / 1000)} adet`}
                      </td>
                      <td style={{ padding: 12, textAlign: 'center', color: 'var(--red)', fontWeight: 600 }}>
                        {formatDateTR(b.expiryDate)}
                      </td>
                      <td style={{ padding: 12, textAlign: 'center' }}>
                        <Button
                          variant="red"
                          onClick={() => {
                            setActiveBatch({
                              id: b.batchId,
                              productId: b.productId,
                              qtyReceivedMilli: b.qtyLeftMilli,
                              qtyLeftMilli: b.qtyLeftMilli,
                              unitCostKurus: 0,
                              expiryDate: b.expiryDate,
                              receivedAt: ''
                            })
                            setSelectedProduct({
                              id: b.productId,
                              name: b.productName,
                              barcode: b.barcode,
                              unit: b.unit,
                              salePriceKurus: 0,
                              lastCostKurus: 0,
                              minStockMilli: 0,
                              stockMilli: b.qtyLeftMilli,
                              uncoveredMilli: 0,
                              searchName: '',
                              isActive: true,
                              createdAt: ''
                            })
                            setFireQty(
                              b.unit === 'KG'
                                ? (b.qtyLeftMilli / 1000).toFixed(3).replace('.', ',')
                                : String(Math.round(b.qtyLeftMilli / 1000))
                            )
                            setIsFireOpen(true)
                          }}
                          style={{ minHeight: 36, height: 36, padding: '0 12px', fontSize: 14 }}
                        >
                          Fire / Zayi Yaz
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeFilter === 'EXPIRING' && (
          <div>
            <h3 style={{ margin: '0 0 16px 0', color: 'var(--amber)' }}>SKT Yaklaşan Partiler</h3>
            {alerts?.expiringSoon.length === 0 ? (
              <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
                SKT yaklaşan ürün bulunmuyor.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--line)', color: 'var(--muted)', fontSize: 14 }}>
                    <th style={{ padding: 12 }}>Ürün Adı</th>
                    <th style={{ padding: 12 }}>Barkod</th>
                    <th style={{ padding: 12, textAlign: 'right' }}>Kalan Miktar</th>
                    <th style={{ padding: 12, textAlign: 'center' }}>SKT</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts?.expiringSoon.map((b) => (
                    <tr key={b.batchId} style={{ borderBottom: '1px solid var(--line)', fontSize: 16 }}>
                      <td style={{ padding: 12, fontWeight: 600 }}>{b.productName}</td>
                      <td style={{ padding: 12, color: 'var(--muted)' }}>{b.barcode || '-'}</td>
                      <td style={{ padding: 12, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {b.unit === 'KG'
                          ? `${(b.qtyLeftMilli / 1000).toFixed(3).replace('.', ',')} kg`
                          : `${Math.round(b.qtyLeftMilli / 1000)} adet`}
                      </td>
                      <td style={{ padding: 12, textAlign: 'center', color: 'var(--amber)', fontWeight: 600 }}>
                        {formatDateTR(b.expiryDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeFilter === 'OUT_OF_STOCK' && (
          <div>
            <h3 style={{ margin: '0 0 16px 0', color: 'var(--red)' }}>Biten Ürünler</h3>
            {alerts?.outOfStock.length === 0 ? (
              <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
                Stoku biten ürün bulunmuyor.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--line)', color: 'var(--muted)', fontSize: 14 }}>
                    <th style={{ padding: 12 }}>Ürün Adı</th>
                    <th style={{ padding: 12 }}>Barkod</th>
                    <th style={{ padding: 12, textAlign: 'right' }}>Mevcut Stok</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts?.outOfStock.map((p) => (
                    <tr key={p.productId} style={{ borderBottom: '1px solid var(--line)', fontSize: 16 }}>
                      <td style={{ padding: 12, fontWeight: 600 }}>{p.productName}</td>
                      <td style={{ padding: 12, color: 'var(--muted)' }}>{p.barcode || '-'}</td>
                      <td style={{ padding: 12, textAlign: 'right', color: 'var(--red)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                        {formatQty(p.stockMilli, p.unit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeFilter === 'LOW_STOCK' && (
          <div>
            <h3 style={{ margin: '0 0 16px 0', color: 'var(--amber)' }}>Azalan Ürünler (Kritik Stok)</h3>
            {alerts?.lowStock.length === 0 ? (
              <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
                Azalan ürün bulunmuyor.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--line)', color: 'var(--muted)', fontSize: 14 }}>
                    <th style={{ padding: 12 }}>Ürün Adı</th>
                    <th style={{ padding: 12 }}>Barkod</th>
                    <th style={{ padding: 12, textAlign: 'right' }}>Mevcut Stok</th>
                    <th style={{ padding: 12, textAlign: 'right' }}>Kritik Seviye</th>
                  </tr>
                </thead>
                <tbody>
                  {alerts?.lowStock.map((p) => (
                    <tr key={p.productId} style={{ borderBottom: '1px solid var(--line)', fontSize: 16 }}>
                      <td style={{ padding: 12, fontWeight: 600 }}>{p.productName}</td>
                      <td style={{ padding: 12, color: 'var(--muted)' }}>{p.barcode || '-'}</td>
                      <td style={{ padding: 12, textAlign: 'right', color: 'var(--amber)', fontWeight: 700 }}>
                        {p.unit === 'KG'
                          ? `${(p.stockMilli / 1000).toFixed(3).replace('.', ',')} kg`
                          : `${Math.round(p.stockMilli / 1000)} adet`}
                      </td>
                      <td style={{ padding: 12, textAlign: 'right', color: 'var(--muted)' }}>
                        {p.unit === 'KG'
                          ? `${(p.minStockMilli / 1000).toFixed(3).replace('.', ',')} kg`
                          : `${Math.round(p.minStockMilli / 1000)} adet`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeFilter === 'ALL' && (
          <div>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--line)', color: 'var(--muted)', fontSize: 15 }}>
                  <th style={{ padding: 12 }}>Ürün Adı</th>
                  <th style={{ padding: 12 }}>Barkod</th>
                  <th style={{ padding: 12, textAlign: 'right' }}>Mevcut Stok</th>
                  <th style={{ padding: 12, textAlign: 'right' }}>Satış Fiyatı</th>
                  <th style={{ padding: 12, textAlign: 'center' }}>Hızlı Tuş</th>
                  <th style={{ padding: 12, textAlign: 'center' }}>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const stockDisplay =
                    p.unit === 'KG'
                      ? `${(p.stockMilli / 1000).toFixed(3).replace('.', ',')} kg`
                      : `${Math.round(p.stockMilli / 1000)} adet`

                  return (
                    <tr
                      key={p.id}
                      onClick={() => openProductDetail(p)}
                      style={{
                        borderBottom: '1px solid var(--line)',
                        fontSize: 16,
                        cursor: 'pointer'
                      }}
                    >
                      <td style={{ padding: 14, fontWeight: 600 }}>{p.name}</td>
                      <td style={{ padding: 14, color: 'var(--muted)' }}>{p.barcode || '-'}</td>
                      <td
                        style={{
                          padding: 14,
                          textAlign: 'right',
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          color: p.stockMilli <= 0 ? 'var(--red)' : 'var(--ink)'
                        }}
                      >
                        {stockDisplay}
                      </td>
                      <td
                        style={{
                          padding: 14,
                          textAlign: 'right',
                          fontWeight: 600,
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        {formatTL(p.salePriceKurus)}
                      </td>
                      <td style={{ padding: 14, textAlign: 'center' }}>
                        {p.isQuickKey ? (
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: 4,
                              background: p.quickKeyColor || 'var(--focus)',
                              color: '#fff',
                              fontSize: 12,
                              fontWeight: 700
                            }}
                          >
                            #{p.quickKeyOrder}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td style={{ padding: 14, textAlign: 'center' }}>
                        <Button
                          variant="plain"
                          onClick={(e) => {
                            e.stopPropagation()
                            openProductDetail(p)
                          }}
                          style={{ minHeight: 32, height: 32, padding: '0 12px', fontSize: 14 }}
                        >
                          Düzenle / Partiler
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <Dialog
          isOpen={isDetailOpen}
          onClose={() => setIsDetailOpen(false)}
          onConfirm={handleSaveProduct}
          title={`Ürün Detayı: ${selectedProduct.name}`}
          maxWidth={700}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Form Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 14, color: 'var(--muted)', marginBottom: 4 }}>
                  Ürün Adı *
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  style={{
                    height: 44,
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
                <label style={{ display: 'block', fontSize: 14, color: 'var(--muted)', marginBottom: 4 }}>
                  Barkod
                </label>
                <input
                  type="text"
                  value={editBarcode}
                  onChange={(e) => setEditBarcode(e.target.value)}
                  style={{
                    height: 44,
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
                <label style={{ display: 'block', fontSize: 14, color: 'var(--muted)', marginBottom: 4 }}>
                  Birim
                </label>
                <select
                  value={editUnit}
                  onChange={(e) => setEditUnit(e.target.value as Unit)}
                  style={{
                    height: 44,
                    padding: '0 12px',
                    fontSize: 16,
                    borderRadius: 'var(--radius)',
                    border: '2px solid var(--line)',
                    width: '100%',
                    outline: 'none'
                  }}
                >
                  <option value="ADET">ADET (Adet / Tane)</option>
                  <option value="KG">KG (Kilogram - Tartılı)</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 14, color: 'var(--muted)', marginBottom: 4 }}>
                  Satış Fiyatı (TL) *
                </label>
                <MoneyInput
                  value={editSalePrice}
                  onChange={setEditSalePrice}
                  style={{ width: '100%', height: 44 }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 14, color: 'var(--muted)', marginBottom: 4 }}>
                  Minimum Kritik Stok ({editUnit})
                </label>
                <input
                  type="text"
                  value={editMinStock}
                  onChange={(e) => setEditMinStock(e.target.value)}
                  style={{
                    height: 44,
                    padding: '0 12px',
                    fontSize: 16,
                    borderRadius: 'var(--radius)',
                    border: '2px solid var(--line)',
                    width: '100%',
                    outline: 'none'
                  }}
                />
              </div>

              {/* Quick key settings */}
              <div>
                <label style={{ display: 'block', fontSize: 14, color: 'var(--muted)', marginBottom: 4 }}>
                  Hızlı Satış Tuşu
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, height: 44 }}>
                  <input
                    type="checkbox"
                    id="quickKeyCheck"
                    checked={editIsQuickKey}
                    onChange={(e) => setEditIsQuickKey(e.target.checked)}
                    style={{ width: 20, height: 20 }}
                  />
                  <label htmlFor="quickKeyCheck" style={{ fontSize: 15 }}>Hızlı Tuşlara Ekle</label>
                </div>
              </div>

              {editIsQuickKey && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: 14, color: 'var(--muted)', marginBottom: 4 }}>
                      Sıra No (1-12)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={editQuickOrder}
                      onChange={(e) => setEditQuickOrder(e.target.value)}
                      style={{
                        height: 44,
                        padding: '0 12px',
                        fontSize: 16,
                        borderRadius: 'var(--radius)',
                        border: `2px solid ${quickKeyConflict ? 'var(--amber-solid)' : 'var(--line)'}`,
                        width: '100%',
                        outline: 'none'
                      }}
                    />
                    {quickKeyConflict && (
                      <div style={{ fontSize: 13, color: 'var(--amber)', fontWeight: 600, marginTop: 4 }}>
                        Sıra #{parsedEditQuickOrder} zaten &ldquo;{quickKeyConflict.name}&rdquo; ürününde kullanılıyor.
                      </div>
                    )}
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 14, color: 'var(--muted)', marginBottom: 4 }}>
                      Tuş Rengi
                    </label>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', height: 44 }}>
                      {QUICK_COLORS.map((c) => (
                        <div
                          key={c.value}
                          onClick={() => setEditQuickColor(c.value)}
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: '50%',
                            background: c.value,
                            cursor: 'pointer',
                            border: editQuickColor === c.value ? '3px solid var(--ink)' : '2px solid transparent'
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Sayım Düzelt Button (Product Level) */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
              <Button
                variant="plain"
                onClick={() => {
                  setAdjustQty(
                    selectedProduct.unit === 'KG'
                      ? (selectedProduct.stockMilli / 1000).toFixed(3).replace('.', ',')
                      : String(Math.round(selectedProduct.stockMilli / 1000))
                  )
                  setIsAdjustOpen(true)
                }}
                style={{ height: 44, minHeight: 44, padding: '0 16px', fontSize: 15 }}
              >
                ⚖️ Sayım Düzelt (Mevcut: {formatQty(selectedProduct.stockMilli, selectedProduct.unit)})
              </Button>

              <Button
                variant="primary"
                onClick={handleSaveProduct}
                disabled={quickKeyConflict !== null}
                style={{ height: 44, minHeight: 44, padding: '0 24px', fontSize: 16 }}
              >
                Bilgileri Güncelle
              </Button>
            </div>

            {/* Batches Table */}
            <div style={{ marginTop: 16 }}>
              <h4 style={{ margin: '0 0 12px 0', fontSize: 16 }}>Stoktaki Partiler</h4>
              {batches.length === 0 ? (
                <div style={{ color: 'var(--muted)', fontSize: 14 }}>Bu ürüne ait parti bulunmuyor.</div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 14 }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--line)', color: 'var(--muted)' }}>
                      <th style={{ padding: 8 }}>Giriş Tarihi</th>
                      <th style={{ padding: 8, textAlign: 'right' }}>Kalan</th>
                      <th style={{ padding: 8, textAlign: 'right' }}>Maliyet</th>
                      <th style={{ padding: 8, textAlign: 'center' }}>SKT</th>
                      <th style={{ padding: 8, textAlign: 'center' }}>İşlemler</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches.map((b) => (
                      <tr key={b.id} style={{ borderBottom: '1px solid var(--line)' }}>
                        <td style={{ padding: 8 }}>{formatDateTR(b.receivedAt)}</td>
                        <td style={{ padding: 8, textAlign: 'right', fontWeight: 600 }}>
                          {selectedProduct.unit === 'KG'
                            ? `${(b.qtyLeftMilli / 1000).toFixed(3).replace('.', ',')} kg`
                            : `${Math.round(b.qtyLeftMilli / 1000)} adet`}
                        </td>
                        <td style={{ padding: 8, textAlign: 'right' }}>{formatTL(b.unitCostKurus)}</td>
                        <td style={{ padding: 8, textAlign: 'center' }}>
                          {b.expiryDate ? formatDateTR(b.expiryDate) : '-'}
                        </td>
                        <td style={{ padding: 8, textAlign: 'center' }}>
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                            <Button
                              variant="red"
                              onClick={() => {
                                setActiveBatch(b)
                                setFireQty(
                                  selectedProduct.unit === 'KG'
                                    ? (b.qtyLeftMilli / 1000).toFixed(3).replace('.', ',')
                                    : String(Math.round(b.qtyLeftMilli / 1000))
                                )
                                setIsFireOpen(true)
                              }}
                              style={{ minHeight: 30, height: 30, padding: '0 8px', fontSize: 13 }}
                            >
                              Fire
                            </Button>
                            <Button
                              variant="plain"
                              onClick={() => {
                                setActiveBatch(b)
                                setReturnQty(
                                  selectedProduct.unit === 'KG'
                                    ? (b.qtyLeftMilli / 1000).toFixed(3).replace('.', ',')
                                    : String(Math.round(b.qtyLeftMilli / 1000))
                                )
                                setIsReturnOpen(true)
                              }}
                              style={{ minHeight: 30, height: 30, padding: '0 8px', fontSize: 13 }}
                            >
                              İade
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </Dialog>
      )}

      {/* Fire / Zayi Modal */}
      {activeBatch && selectedProduct && (
        <Dialog
          isOpen={isFireOpen}
          onClose={() => setIsFireOpen(false)}
          onConfirm={handleFireSubmit}
          title={`Fire / Zayi Kaydı - ${selectedProduct.name}`}
          maxWidth={420}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: 15, color: 'var(--muted)', marginBottom: 6 }}>
                Fire Miktarı ({selectedProduct.unit})
              </label>
              <input
                autoFocus
                type="text"
                value={fireQty}
                onChange={(e) => setFireQty(e.target.value)}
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
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="plain" onClick={() => setIsFireOpen(false)}>
                Vazgeç
              </Button>
              <Button variant="red" onClick={handleFireSubmit}>
                Fireyi Kaydet
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Tedarikçiye İade Modal */}
      {activeBatch && selectedProduct && (
        <Dialog
          isOpen={isReturnOpen}
          onClose={() => setIsReturnOpen(false)}
          onConfirm={handleReturnSubmit}
          title={`Tedarikçiye İade - ${selectedProduct.name}`}
          maxWidth={420}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: 15, color: 'var(--muted)', marginBottom: 6 }}>
                İade Miktarı ({selectedProduct.unit})
              </label>
              <input
                autoFocus
                type="text"
                value={returnQty}
                onChange={(e) => setReturnQty(e.target.value)}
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
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="plain" onClick={() => setIsReturnOpen(false)}>
                Vazgeç
              </Button>
              <Button variant="primary" onClick={handleReturnSubmit}>
                İadeyi Kaydet
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Sayım Düzelt Modal */}
      {selectedProduct && (
        <Dialog
          isOpen={isAdjustOpen}
          onClose={() => setIsAdjustOpen(false)}
          onConfirm={handleAdjustSubmit}
          title={`Sayım Düzeltme - ${selectedProduct.name}`}
          maxWidth={420}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: 15, color: 'var(--muted)', marginBottom: 6 }}>
                Rafta Sayılan Gerçek Miktar ({selectedProduct.unit})
              </label>
              <input
                autoFocus
                type="text"
                value={adjustQty}
                onChange={(e) => setAdjustQty(e.target.value)}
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
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="plain" onClick={() => setIsAdjustOpen(false)}>
                Vazgeç
              </Button>
              <Button variant="green" onClick={handleAdjustSubmit}>
                Sayımı Onayla
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Yeni Ürün Dialog */}
      <NewProductDialog
        isOpen={isNewProductOpen}
        barcode=""
        mode="STOCK"
        onClose={() => setIsNewProductOpen(false)}
        onSaved={async () => {
          setIsNewProductOpen(false)
          setToastMessage('✓ Yeni ürün eklendi')
          await loadProducts()
          await loadAlerts()
          onGlobalDataChange?.()
        }}
      />

      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}
    </div>
  )
}
