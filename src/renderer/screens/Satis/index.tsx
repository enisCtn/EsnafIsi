import React, { useState, useEffect, useRef } from 'react'
import { Button } from '../../ui/Button'
import { Toast } from '../../ui/Toast'
import { Dialog } from '../../ui/Dialog'
import {
  IconBarcode,
  IconHistory,
  IconTrash,
  IconCash,
  IconCard,
  IconUserClock,
  IconSplit
} from '../../ui/icons'
import { formatTL, lineTotal } from '../../../shared/money'
import { formatQty } from '../../../shared/qty'
import { resolvePreferences, DEFAULT_PREFERENCES, type PreferenceKeyMap } from '../../../shared/preferences'
import { api } from '../../api'
import type { Product, ProductWithStock, SaleResult } from '../../../shared/api-types'
import type { BasketItem } from './types'
import { KgQtyDialog } from './KgQtyDialog'
import { NewProductDialog } from './NewProductDialog'
import { CashPaymentDialog } from './CashPaymentDialog'
import { CardPaymentDialog } from './CardPaymentDialog'
import { VeresiyePaymentDialog } from './VeresiyePaymentDialog'
import { SplitPaymentDialog } from './SplitPaymentDialog'
import { StartDayDialog } from './StartDayDialog'
import { RecentSalesDialog } from './RecentSalesDialog'

export const SatisScreen: React.FC<{ onGlobalDataChange?: () => void }> = ({
  onGlobalDataChange
}) => {
  const [basket, setBasket] = useState<BasketItem[]>([])
  const [selectedIndex, setSelectedIndex] = useState<number>(0)
  const [scanText, setScanText] = useState('')
  const [searchResults, setSearchResults] = useState<ProductWithStock[]>([])
  const [searchSelectedIndex, setSearchSelectedIndex] = useState<number>(0)
  const [quickKeys, setQuickKeys] = useState<Product[]>([])
  const [prefs, setPrefs] = useState<PreferenceKeyMap>(DEFAULT_PREFERENCES)

  // Dialog States
  const [kgDialogProduct, setKgDialogProduct] = useState<Product | null>(null)
  const [newProductBarcode, setNewProductBarcode] = useState<string | null>(null)
  const [isCashOpen, setIsCashOpen] = useState(false)
  const [isCardOpen, setIsCardOpen] = useState(false)
  const [isVeresiyeOpen, setIsVeresiyeOpen] = useState(false)
  const [isSplitOpen, setIsSplitOpen] = useState(false)
  const [isStartDayOpen, setIsStartDayOpen] = useState(false)
  const [isRecentSalesOpen, setIsRecentSalesOpen] = useState(false)
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false)

  // Toast State
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [toastType, setToastType] = useState<'success' | 'error'>('success')

  const scanInputRef = useRef<HTMLInputElement>(null)

  const isAnyDialogOpen =
    kgDialogProduct !== null ||
    newProductBarcode !== null ||
    isCashOpen ||
    isCardOpen ||
    isVeresiyeOpen ||
    isSplitOpen ||
    isStartDayOpen ||
    isRecentSalesOpen ||
    isClearConfirmOpen

  // Check open session, settings preferences & load quick keys
  useEffect(() => {
    Promise.all([
      api<any>('GET', '/api/cash/session').catch(() => null),
      api<Record<string, any>>('GET', '/api/settings').catch(() => ({}))
    ]).then(async ([session, rawSettings]) => {
      const resolved = resolvePreferences(rawSettings)
      setPrefs(resolved)

      if (!session) {
        if (!resolved.askMorningFloat) {
          // Auto-open day with 0 float without showing popup
          try {
            await api('POST', '/api/cash/open', { openingFloatKurus: 0 })
          } catch {
            // ignore if already opened
          }
        } else {
          setIsStartDayOpen(true)
        }
      }
    })

    api<Product[]>('GET', '/api/products/quick-keys')
      .then((keys) => setQuickKeys(keys))
      .catch(() => {})
  }, [])

  // Auto-focus scan input on mount and when dialogs close
  useEffect(() => {
    if (!isAnyDialogOpen) {
      scanInputRef.current?.focus()
    }
  }, [isAnyDialogOpen])

  // Focus guard: printable char or Enter when no dialog open and not in an input
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (isAnyDialogOpen) return

      const activeEl = document.activeElement
      const isInput =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        activeEl instanceof HTMLSelectElement

      // Hotkeys F1 - F4
      if (e.key === 'F1') {
        e.preventDefault()
        if (basket.length > 0) setIsCashOpen(true)
        return
      }
      if (e.key === 'F2') {
        e.preventDefault()
        if (basket.length > 0) setIsCardOpen(true)
        return
      }
      if (e.key === 'F3') {
        e.preventDefault()
        if (basket.length > 0) setIsVeresiyeOpen(true)
        return
      }
      if (e.key === 'F4') {
        e.preventDefault()
        if (basket.length > 0) setIsSplitOpen(true)
        return
      }

      // Basket navigation
      if (!isInput && basket.length > 0) {
        if (e.key === 'ArrowUp') {
          e.preventDefault()
          setSelectedIndex((idx) => Math.max(0, idx - 1))
          return
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          setSelectedIndex((idx) => Math.min(basket.length - 1, idx + 1))
          return
        }
        if (e.key === '+' || e.key === '=') {
          e.preventDefault()
          changeSelectedQty(1)
          return
        }
        if (e.key === '-' || e.key === '_') {
          e.preventDefault()
          changeSelectedQty(-1)
          return
        }
        if (e.key === 'Delete') {
          e.preventDefault()
          removeSelectedItem()
          return
        }
      }

      // Focus guard forwarding printable characters
      if (!isInput && e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (scanInputRef.current) {
          scanInputRef.current.focus()
          setScanText((prev) => prev + e.key)
          e.preventDefault()
        }
      }
    }

    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [isAnyDialogOpen, basket, selectedIndex])

  // Live text search dropdown
  useEffect(() => {
    const trimmed = scanText.trim()
    if (!trimmed || /^\d{8,}$/.test(trimmed)) {
      setSearchResults([])
      return
    }

    const timer = setTimeout(() => {
      api<ProductWithStock[]>('GET', `/api/products?q=${encodeURIComponent(trimmed)}`)
        .then((res) => {
          setSearchResults(res.slice(0, 8))
          setSearchSelectedIndex(0)
        })
        .catch(() => setSearchResults([]))
    }, 150)

    return () => clearTimeout(timer)
  }, [scanText])

  const addProductToBasket = (product: Product, qtyMilli?: number) => {
    if (product.unit === 'KG' && qtyMilli === undefined) {
      setKgDialogProduct(product)
      return
    }

    const finalQty = qtyMilli ?? 1000

    setBasket((prev) => {
      const existingIdx = prev.findIndex((item) => item.product.id === product.id)
      if (existingIdx >= 0) {
        const next = [...prev]
        next[existingIdx] = {
          ...next[existingIdx],
          qtyMilli: next[existingIdx].qtyMilli + finalQty
        }
        setSelectedIndex(existingIdx)
        return next
      } else {
        const next = [
          ...prev,
          {
            product,
            qtyMilli: finalQty,
            unitPriceKurus: product.salePriceKurus
          }
        ]
        setSelectedIndex(next.length - 1)
        return next
      }
    })

    setScanText('')
    setSearchResults([])
    scanInputRef.current?.focus()
  }

  const handleScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = scanText.trim()
    if (!trimmed) return

    if (searchResults.length > 0 && searchSelectedIndex < searchResults.length) {
      const selected = searchResults[searchSelectedIndex]
      addProductToBasket(selected)
      return
    }

    if (/^\d{8,}$/.test(trimmed)) {
      try {
        const found = await api<Product>('GET', `/api/products/barcode/${trimmed}`)
        addProductToBasket(found)
      } catch (err: any) {
        if (err.code === 'URUN_BULUNAMADI') {
          setNewProductBarcode(trimmed)
        }
      }
    } else {
      try {
        const found = await api<Product>('GET', `/api/products/barcode/${trimmed}`)
        addProductToBasket(found)
      } catch {
        const results = await api<ProductWithStock[]>(
          'GET',
          `/api/products?q=${encodeURIComponent(trimmed)}`
        )
        if (results.length > 0) {
          addProductToBasket(results[0])
        } else {
          setNewProductBarcode(trimmed)
        }
      }
    }
  }

  const changeItemQtyAt = (index: number, deltaAdet: number) => {
    if (index < 0 || index >= basket.length) return
    const item = basket[index]
    if (item.product.unit === 'KG') {
      setKgDialogProduct(item.product)
      return
    }

    const nextQty = item.qtyMilli + deltaAdet * 1000
    if (nextQty <= 0) {
      removeItemAt(index)
    } else {
      setBasket((prev) => {
        const next = [...prev]
        next[index] = { ...item, qtyMilli: nextQty }
        return next
      })
    }
  }

  const removeItemAt = (index: number) => {
    setBasket((prev) => {
      const next = prev.filter((_, idx) => idx !== index)
      setSelectedIndex((old) => Math.min(old, Math.max(0, next.length - 1)))
      return next
    })
  }

  const changeSelectedQty = (deltaAdet: number) => {
    changeItemQtyAt(selectedIndex, deltaAdet)
  }

  const removeSelectedItem = () => {
    removeItemAt(selectedIndex)
  }

  const basketTotalKurus = basket.reduce(
    (acc, item) => acc + lineTotal(item.qtyMilli, item.unitPriceKurus),
    0
  )

  const handleCompleteSale = async (
    payments: { method: any; amountKurus: number }[],
    customerId?: number | null,
    changeKurus?: number
  ) => {
    try {
      const payload = {
        customerId: customerId ?? null,
        items: basket.map((item) => ({
          productId: item.product.id,
          qtyMilli: item.qtyMilli,
          unitPriceKurus: item.unitPriceKurus
        })),
        payments
      }

      await api<SaleResult>('POST', '/api/sales', payload)

      const changeText =
        changeKurus && changeKurus > 0
          ? ` — Para Üstü: ${formatTL(changeKurus)}`
          : ''
      setToastMessage(`Satış tamamlandı${changeText}`)
      setToastType('success')

      // Clear basket
      setBasket([])
      setIsCashOpen(false)
      setIsCardOpen(false)
      setIsVeresiyeOpen(false)
      setIsSplitOpen(false)
      onGlobalDataChange?.()

      setTimeout(() => {
        scanInputRef.current?.focus()
      }, 50)
    } catch (err: any) {
      setToastMessage(err.message || 'Satış tamamlanamadı.')
      setToastType('error')
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        boxSizing: 'border-box',
        padding: 14,
        gap: 12,
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      {/* Top Scan & Search Bar */}
      <div style={{ display: 'flex', gap: 12, position: 'relative' }}>
        <form onSubmit={handleScanSubmit} style={{ flex: 1, position: 'relative' }}>
          <span
            style={{
              position: 'absolute',
              left: 16,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--muted)',
              pointerEvents: 'none',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <IconBarcode size={26} />
          </span>
          <input
            ref={scanInputRef}
            type="text"
            value={scanText}
            onChange={(e) => setScanText(e.target.value)}
            onKeyDown={(e) => {
              if (searchResults.length > 0) {
                if (e.key === 'ArrowDown') {
                  e.preventDefault()
                  setSearchSelectedIndex((i) => Math.min(searchResults.length - 1, i + 1))
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault()
                  setSearchSelectedIndex((i) => Math.max(0, i - 1))
                }
              }
            }}
            placeholder="Barkod okutun veya ürün adı yazın..."
            style={{
              width: '100%',
              height: 60,
              padding: '0 20px 0 54px',
              fontSize: 22,
              fontWeight: 600,
              borderRadius: 'var(--radius)',
              border: '2px solid var(--line-strong)',
              backgroundColor: 'var(--surface)',
              boxShadow: 'var(--shadow-sm)',
              outline: 'none'
            }}
          />

          {/* Search Dropdown */}
          {searchResults.length > 0 && (
            <div
              style={{
                position: 'absolute',
                top: 66,
                left: 0,
                right: 0,
                backgroundColor: 'var(--surface)',
                border: '2px solid var(--line-strong)',
                borderRadius: 'var(--radius)',
                boxShadow: '0 8px 24px rgba(0,0,0,.18)',
                zIndex: 500,
                maxHeight: 320,
                overflowY: 'auto'
              }}
            >
              {searchResults.map((p, idx) => (
                <div
                  key={p.id}
                  onClick={() => addProductToBasket(p)}
                  style={{
                    padding: '12px 20px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    backgroundColor:
                      idx === searchSelectedIndex ? 'var(--focus)' : 'transparent',
                    color: idx === searchSelectedIndex ? '#FFFFFF' : 'var(--ink)',
                    borderBottom: '1px solid var(--line)'
                  }}
                >
                  <div>
                    <span style={{ fontWeight: 600 }}>{p.name}</span>
                    <span style={{ fontSize: 14, opacity: 0.8, marginLeft: 10 }}>
                      Stok: {formatQty(p.stockMilli, p.unit)}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700 }} className="tabular-nums">
                    {formatTL(p.salePriceKurus)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </form>

        <Button
          type="button"
          variant="plain"
          icon={<IconHistory size={20} />}
          onClick={() => setIsRecentSalesOpen(true)}
          style={{ minHeight: 60 }}
        >
          Son Satışlar
        </Button>
      </div>

      {/* Main Content: Basket (60%) & Right Panel (40%) */}
      <div style={{ display: 'flex', gap: 16, flex: 1, minHeight: 0 }}>
        {/* Left: Basket (60%) */}
        <div
          style={{
            flex: '0 0 60%',
            backgroundColor: 'var(--surface)',
            border: '2px solid var(--line)',
            borderRadius: 'var(--radius)',
            boxShadow: 'var(--shadow-sm)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}
        >
          {/* Basket Table Header */}
          <div
            style={{
              display: 'flex',
              padding: '12px 16px',
              backgroundColor: 'var(--bg)',
              borderBottom: '2px solid var(--line)',
              fontWeight: 700,
              fontSize: 18,
              color: 'var(--muted)'
            }}
          >
            <div style={{ flex: 1 }}>Ürün Adı</div>
            <div style={{ width: 170, textAlign: 'center' }}>Miktar</div>
            <div style={{ width: 110, textAlign: 'right' }}>Birim Fiyat</div>
            <div style={{ width: 120, textAlign: 'right' }}>Tutar</div>
            <div style={{ width: 40 }} />
          </div>

          {/* Basket Items List */}
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {basket.map((item, idx) => {
              const isSelected = idx === selectedIndex
              const itemTotal = lineTotal(item.qtyMilli, item.unitPriceKurus)

              return (
                <div
                  key={`${item.product.id}-${idx}`}
                  onClick={() => setSelectedIndex(idx)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '10px 16px',
                    borderBottom: '1px solid var(--line)',
                    backgroundColor: isSelected ? 'var(--focus)' : 'transparent',
                    color: isSelected ? '#FFFFFF' : 'var(--ink)',
                    cursor: 'pointer',
                    fontSize: 19
                  }}
                >
                  <div style={{ flex: 1, fontWeight: 600 }}>{item.product.name}</div>
                  <div
                    style={{
                      width: 170,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      fontWeight: 600
                    }}
                    className="tabular-nums"
                  >
                    {item.product.unit === 'ADET' && (
                      <button
                        type="button"
                        aria-label={`${item.product.name} azalt`}
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedIndex(idx)
                          changeItemQtyAt(idx, -1)
                        }}
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 6,
                          border: `1px solid ${isSelected ? 'rgba(255,255,255,0.5)' : 'var(--line-strong)'}`,
                          background: isSelected ? 'rgba(255,255,255,0.18)' : 'var(--bg)',
                          color: isSelected ? '#FFFFFF' : 'var(--ink)',
                          fontWeight: 700,
                          fontSize: 18,
                          cursor: 'pointer',
                          lineHeight: 1
                        }}
                      >
                        -
                      </button>
                    )}
                    <span style={{ minWidth: 74, textAlign: 'center' }}>
                      {formatQty(item.qtyMilli, item.product.unit)}
                    </span>
                    {item.product.unit === 'ADET' && (
                      <button
                        type="button"
                        aria-label={`${item.product.name} artır`}
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedIndex(idx)
                          changeItemQtyAt(idx, 1)
                        }}
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 6,
                          border: `1px solid ${isSelected ? 'rgba(255,255,255,0.5)' : 'var(--line-strong)'}`,
                          background: isSelected ? 'rgba(255,255,255,0.18)' : 'var(--bg)',
                          color: isSelected ? '#FFFFFF' : 'var(--ink)',
                          fontWeight: 700,
                          fontSize: 18,
                          cursor: 'pointer',
                          lineHeight: 1
                        }}
                      >
                        +
                      </button>
                    )}
                  </div>
                  <div style={{ width: 110, textAlign: 'right' }} className="tabular-nums">
                    {formatTL(item.unitPriceKurus)}
                  </div>
                  <div style={{ width: 120, textAlign: 'right', fontWeight: 700 }} className="tabular-nums">
                    {formatTL(itemTotal)}
                  </div>
                  <div style={{ width: 40, textAlign: 'right' }}>
                    <button
                      type="button"
                      aria-label={`${item.product.name} sil`}
                      onClick={(e) => {
                        e.stopPropagation()
                        removeItemAt(idx)
                      }}
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 6,
                        border: 'none',
                        background: 'transparent',
                        color: isSelected ? '#FFFFFF' : 'var(--red)',
                        fontWeight: 700,
                        fontSize: 16,
                        cursor: 'pointer'
                      }}
                      title="Satırı Sil"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )
            })}

            {basket.length === 0 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  color: 'var(--muted)',
                  fontSize: 22
                }}
              >
                Sepet Boş. Barkod okutun veya ürün seçin.
              </div>
            )}
          </div>

          {/* Basket Footer: Controls & Total */}
          <div
            style={{
              padding: '16px 20px',
              borderTop: '2px solid var(--line)',
              backgroundColor: 'var(--bg)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <Button
              type="button"
              variant="red"
              icon={<IconTrash size={18} />}
              onClick={() => setIsClearConfirmOpen(true)}
              disabled={basket.length === 0}
              style={{ minHeight: 48, fontSize: 16 }}
            >
              Sepeti Boşalt
            </Button>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
              <span style={{ fontSize: 24, fontWeight: 700, color: 'var(--muted)' }}>
                TOPLAM:
              </span>
              <span className="total-display">{formatTL(basketTotalKurus)}</span>
            </div>
          </div>
        </div>

        {/* Right: Quick Keys & Payment Actions (40%) */}
        <div style={{ flex: '0 0 calc(40% - 16px)', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Quick Keys Grid (shown if showQuickKeys preference is enabled) */}
          {prefs.showQuickKeys && (
            <div
              style={{
                flex: 1,
                backgroundColor: 'var(--surface)',
                border: '2px solid var(--line)',
                borderRadius: 'var(--radius)',
                boxShadow: 'var(--shadow-sm)',
                padding: 12,
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gridAutoRows: '76px',
                gap: 10,
                overflowY: 'auto'
              }}
            >
              {quickKeys.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="esnaf-btn"
                  onClick={() => addProductToBasket(p)}
                  style={{
                    backgroundColor: p.quickKeyColor || 'var(--surface-subtle)',
                    border: `2px solid ${p.quickKeyColor || 'var(--line-strong)'}`,
                    borderRadius: 'var(--radius)',
                    color: p.quickKeyColor ? '#FFFFFF' : 'var(--ink)',
                    fontSize: 18,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 6,
                    textAlign: 'center',
                    lineHeight: 1.2
                  }}
                >
                  <span>{p.name}</span>
                  <span
                    style={{
                      fontSize: 14,
                      color: p.quickKeyColor ? 'rgba(255,255,255,0.92)' : 'var(--green)',
                      fontWeight: 700,
                      marginTop: 3
                    }}
                  >
                    {formatTL(p.salePriceKurus)}
                  </span>
                </button>
              ))}
              {quickKeys.length === 0 && (
                <div style={{ gridColumn: 'span 3', textAlign: 'center', color: 'var(--muted)', alignSelf: 'center' }}>
                  Hızlı tuş tanımlanmamış
                </div>
              )}
            </div>
          )}

          {/* Payment Action Buttons (Distinct Semantic Colors: Green, Blue, Amber, Indigo) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
              marginTop: prefs.showQuickKeys ? 0 : 'auto'
            }}
          >
            <Button
              type="button"
              variant="green"
              hotkey="F1"
              icon={<IconCash size={24} />}
              disabled={basket.length === 0}
              onClick={() => setIsCashOpen(true)}
              style={{ minHeight: 68, fontSize: 22 }}
            >
              Nakit
            </Button>
            <Button
              type="button"
              variant="primary"
              hotkey="F2"
              icon={<IconCard size={24} />}
              disabled={basket.length === 0}
              onClick={() => setIsCardOpen(true)}
              style={{ minHeight: 68, fontSize: 22 }}
            >
              Kart
            </Button>
            <Button
              type="button"
              variant="amber"
              hotkey="F3"
              icon={<IconUserClock size={24} />}
              disabled={basket.length === 0}
              onClick={() => setIsVeresiyeOpen(true)}
              style={{ minHeight: 68, fontSize: 22 }}
            >
              Veresiye
            </Button>
            <Button
              type="button"
              variant="indigo"
              hotkey="F4"
              icon={<IconSplit size={24} />}
              disabled={basket.length === 0}
              onClick={() => setIsSplitOpen(true)}
              style={{ minHeight: 68, fontSize: 22 }}
            >
              Parçalı
            </Button>
          </div>
        </div>
      </div>

      {/* Dialogs */}
      <KgQtyDialog
        isOpen={kgDialogProduct !== null}
        product={kgDialogProduct}
        onConfirm={(qty) => {
          if (kgDialogProduct) {
            addProductToBasket(kgDialogProduct, qty)
            setKgDialogProduct(null)
          }
        }}
        onClose={() => setKgDialogProduct(null)}
      />

      <NewProductDialog
        isOpen={newProductBarcode !== null}
        barcode={newProductBarcode || ''}
        onSaved={(product) => {
          addProductToBasket(product)
          setNewProductBarcode(null)
        }}
        onClose={() => setNewProductBarcode(null)}
      />

      <CashPaymentDialog
        isOpen={isCashOpen}
        totalKurus={basketTotalKurus}
        onConfirm={(change) => {
          handleCompleteSale([{ method: 'NAKIT', amountKurus: basketTotalKurus }], null, change)
        }}
        onClose={() => setIsCashOpen(false)}
      />

      <CardPaymentDialog
        isOpen={isCardOpen}
        totalKurus={basketTotalKurus}
        onConfirm={() => {
          handleCompleteSale([{ method: 'KART', amountKurus: basketTotalKurus }])
        }}
        onClose={() => setIsCardOpen(false)}
      />

      <VeresiyePaymentDialog
        isOpen={isVeresiyeOpen}
        totalKurus={basketTotalKurus}
        enableLimitWarning={prefs.enableVeresiyeLimitWarning}
        onConfirm={(customerId) => {
          handleCompleteSale([{ method: 'VERESIYE', amountKurus: basketTotalKurus }], customerId)
        }}
        onClose={() => setIsVeresiyeOpen(false)}
      />

      <SplitPaymentDialog
        isOpen={isSplitOpen}
        totalKurus={basketTotalKurus}
        onConfirm={(payments, customerId) => {
          handleCompleteSale(payments, customerId)
        }}
        onClose={() => setIsSplitOpen(false)}
      />

      <StartDayDialog
        isOpen={isStartDayOpen}
        onStarted={() => {
          setIsStartDayOpen(false)
          onGlobalDataChange?.()
        }}
      />

      <RecentSalesDialog
        isOpen={isRecentSalesOpen}
        onClose={() => setIsRecentSalesOpen(false)}
        onRefundSuccess={() => {
          setToastMessage('İade işlemi tamamlandı')
          setToastType('success')
          onGlobalDataChange?.()
        }}
      />

      {/* Confirm Basket Clear Dialog */}
      <Dialog
        isOpen={isClearConfirmOpen}
        onClose={() => setIsClearConfirmOpen(false)}
        onConfirm={() => {
          setBasket([])
          setIsClearConfirmOpen(false)
        }}
        title="Sepeti Boşalt"
        maxWidth={400}
      >
        <p style={{ fontSize: 18, marginBottom: 20 }}>
          Sepetteki tüm ürünler silinecek. Emin misiniz?
        </p>
        <div style={{ display: 'flex', gap: 12 }}>
          <Button
            type="button"
            variant="plain"
            onClick={() => setIsClearConfirmOpen(false)}
            style={{ flex: 1 }}
          >
            Vazgeç
          </Button>
          <Button
            type="button"
            variant="red"
            icon={<IconTrash size={18} />}
            onClick={() => {
              setBasket([])
              setIsClearConfirmOpen(false)
            }}
            style={{ flex: 1 }}
          >
            Sepeti Boşalt
          </Button>
        </div>
      </Dialog>

      {/* Toast Notification */}
      <Toast
        isOpen={toastMessage !== null}
        message={toastMessage || ''}
        type={toastType}
        onClose={() => setToastMessage(null)}
      />
    </div>
  )
}
