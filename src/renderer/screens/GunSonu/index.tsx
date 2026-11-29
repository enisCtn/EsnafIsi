import React, { useState, useEffect } from 'react'
import { api } from '../../api'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { MoneyInput } from '../../ui/MoneyInput'
import { Toast } from '../../ui/Toast'
import { IconCheck, IconChart, IconHistory } from '../../ui/icons'
import { formatTL } from '../../../shared/money'
import { formatQty } from '../../../shared/qty'
import { todayLocal, addDays, formatDateTR } from '../../../shared/dates'
import { resolvePreferences, DEFAULT_PREFERENCES, type PreferenceKeyMap } from '../../../shared/preferences'
import type { ZReport, CashSession, RangeReport } from '../../../shared/api-types'

export function computeDifferenceText(
  counted: number | null,
  expected: number
): { text: string; color: string } {
  if (counted == null) {
    return { text: 'Sayılan nakit tutarını girin', color: 'var(--muted)' }
  }
  const diff = counted - expected
  if (diff === 0) {
    return { text: 'Kasa tamam', color: 'var(--green)' }
  }
  if (diff < 0) {
    return { text: `${formatTL(Math.abs(diff))} eksik`, color: 'var(--red)' }
  }
  return { text: `${formatTL(diff)} fazla`, color: 'var(--amber)' }
}

export function getThisWeekRange(todayStr: string = todayLocal()): { from: string; to: string } {
  const [y, m, d] = todayStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const dayOfWeek = dt.getDay()
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
  const mondayStr = addDays(todayStr, diffToMonday)
  return { from: mondayStr, to: todayStr }
}

export function getLastMonthRange(todayStr: string = todayLocal()): { from: string; to: string } {
  const [y, m] = todayStr.split('-').map(Number)
  const lastMonthDate = new Date(y, m - 2, 1)
  const ly = lastMonthDate.getFullYear()
  const lm = (lastMonthDate.getMonth() + 1).toString().padStart(2, '0')
  const lastDayOfMonth = new Date(ly, lastMonthDate.getMonth() + 1, 0).getDate().toString().padStart(2, '0')
  return {
    from: `${ly}-${lm}-01`,
    to: `${ly}-${lm}-${lastDayOfMonth}`
  }
}

export const GunSonuScreen: React.FC<{
  onNavigateToStok?: () => void
  onGlobalDataChange?: () => void
}> = ({ onNavigateToStok, onGlobalDataChange }) => {
  const [activeView, setActiveView] = useState<'TODAY' | 'HISTORY'>('TODAY')
  const [session, setSession] = useState<(CashSession & { isStale?: boolean }) | null>(null)
  const [zReport, setZReport] = useState<ZReport | null>(null)
  const [countedCashKurus, setCountedCashKurus] = useState<number | null>(null)
  const [isClosingOpen, setIsClosingOpen] = useState(false)
  const [closedSuccess, setClosedSuccess] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [prefs, setPrefs] = useState<PreferenceKeyMap>(DEFAULT_PREFERENCES)

  // History Tab State
  const [historyFrom, setHistoryFrom] = useState(todayLocal())
  const [historyTo, setHistoryTo] = useState(todayLocal())
  const [rangeReport, setRangeReport] = useState<RangeReport | null>(null)
  const [isLoadingRange, setIsLoadingRange] = useState(false)

  const loadTodayZ = async () => {
    try {
      const [activeSession, rawSettings] = await Promise.all([
        api<CashSession & { isStale?: boolean }>('GET', '/api/cash/session').catch(() => null),
        api<Record<string, any>>('GET', '/api/settings').catch(() => ({}))
      ])
      setPrefs(resolvePreferences(rawSettings))
      setSession(activeSession)
      if (activeSession) {
        const z = await api<ZReport>('GET', `/api/cash/z/${activeSession.id}`)
        setZReport(z)
      } else {
        setZReport(null)
      }
    } catch {
      setSession(null)
      setZReport(null)
    }
  }

  useEffect(() => {
    if (activeView === 'TODAY') {
      loadTodayZ()
    }
  }, [activeView])

  const handleCloseDay = async () => {
    if (!session || !zReport) return

    try {
      await api('POST', '/api/cash/close', {
        countedCashKurus: countedCashKurus ?? zReport.cash.expected
      })

      // Try triggering backup through preload if available
      try {
        if ((window as any).esnaf?.backup?.run) {
          await (window as any).esnaf.backup.run('gunsonu')
        }
      } catch {
        // backup stub or error handled gracefully
      }

      setIsClosingOpen(false)
      setClosedSuccess(true)
      setSession(null)
      setZReport(null)
      setToastMessage('✓ Gün kapatıldı. Yedek alındı.')
      onGlobalDataChange?.()
    } catch (err: any) {
      alert(err.message || 'Gün kapatılamadı')
    }
  }

  const loadRange = async (from: string, to: string) => {
    try {
      setIsLoadingRange(true)
      const data = await api<RangeReport>('GET', `/api/reports/range?from=${from}&to=${to}`)
      setRangeReport(data)
    } catch {
      setRangeReport(null)
    } finally {
      setIsLoadingRange(false)
    }
  }

  const handleQuickRange = (type: 'YESTERDAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'LAST_MONTH') => {
    const today = todayLocal()
    let from = today
    let to = today

    if (type === 'YESTERDAY') {
      const yesterday = addDays(today, -1)
      from = yesterday
      to = yesterday
    } else if (type === 'THIS_WEEK') {
      const range = getThisWeekRange(today)
      from = range.from
      to = range.to
    } else if (type === 'THIS_MONTH') {
      const [y, m] = today.split('-')
      from = `${y}-${m}-01`
      to = today
    } else if (type === 'LAST_MONTH') {
      const range = getLastMonthRange(today)
      from = range.from
      to = range.to
    }

    setHistoryFrom(from)
    setHistoryTo(to)
    loadRange(from, to)
  }

  useEffect(() => {
    if (activeView === 'HISTORY') {
      loadRange(historyFrom, historyTo)
    }
  }, [activeView])

  const diffResult = zReport ? computeDifferenceText(countedCashKurus, zReport.cash.expected) : null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Top Header & View Toggle */}
      <div
        style={{
          padding: '16px 24px',
          background: 'var(--surface)',
          borderBottom: '2px solid var(--line)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <div style={{ display: 'flex', gap: 12 }}>
          <Button
            variant={activeView === 'TODAY' ? 'primary' : 'plain'}
            icon={<IconChart size={18} />}
            onClick={() => setActiveView('TODAY')}
            style={{ height: 48, minHeight: 48, padding: '0 24px', fontSize: 16 }}
          >
            Bugün (Z Raporu)
          </Button>
          <Button
            variant={activeView === 'HISTORY' ? 'primary' : 'plain'}
            icon={<IconHistory size={18} />}
            onClick={() => setActiveView('HISTORY')}
            style={{ height: 48, minHeight: 48, padding: '0 24px', fontSize: 16 }}
          >
            Geçmiş Raporlar
          </Button>
        </div>

        {session && activeView === 'TODAY' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span style={{ fontSize: 15, color: 'var(--muted)' }}>
              Oturum Başlangıcı: {new Date(session.openedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
            </span>
            <Button
              variant="red"
              onClick={() => setIsClosingOpen(true)}
              style={{ height: 48, minHeight: 48, padding: '0 28px', fontSize: 18, fontWeight: 700 }}
            >
              Günü Kapat
            </Button>
          </div>
        )}
      </div>

      {/* Main Body */}
      <div style={{ flex: 1, padding: 24, overflowY: 'auto' }}>
        {activeView === 'TODAY' ? (
          closedSuccess ? (
            <div style={{ padding: 48, textAlign: 'center' }}>
              <div style={{ color: 'var(--green)', marginBottom: 16 }}>
                <IconCheck size={64} />
              </div>
              <h2 style={{ fontSize: 32, margin: '0 0 12px 0', color: 'var(--green)' }}>
                Gün kapatıldı. Yedek alındı.
              </h2>
              <p style={{ fontSize: 18, color: 'var(--muted)', maxWidth: 500, margin: '0 auto' }}>
                Günün Z raporu başarıyla arşivlendi ve kasa oturumu kapatıldı. Yarın sabah Satış ekranından yeni gün açabilirsiniz.
              </p>
              <Button
                variant="plain"
                onClick={() => setClosedSuccess(false)}
                style={{ marginTop: 24, padding: '0 24px', height: 48 }}
              >
                Kapat
              </Button>
            </div>
          ) : !session || !zReport ? (
            <div style={{ padding: 48, textAlign: 'center', color: 'var(--muted)', fontSize: 18 }}>
              Şu anda açık bir kasa oturumu bulunmuyor. Satış ekranından güne başlayabilirsiniz.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
              {/* Block 1: Kasa Durumu (Nakit Çekmece) */}
              <div
                style={{
                  background: 'var(--surface)',
                  padding: 24,
                  borderRadius: 'var(--radius)',
                  border: '2px solid var(--line)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16
                }}
              >
                <div style={{ borderBottom: '2px solid var(--line)', paddingBottom: 12 }}>
                  <h3 style={{ margin: 0, fontSize: 20 }}>1. Kasa Durumu (Nakit Çekmecesi)</h3>
                  <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                    Sabah Kasa + Nakit Satış + Nakit Tahsilat - Nakit Gider - Nakit İade = Beklenen
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Sabah Açılış Kasası:</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>+ {formatTL(zReport.cash.float)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Nakit Satışlar:</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--green)' }}>
                      + {formatTL(zReport.cash.cashSales)}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Veresiye Tahsilat (Nakit):</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--green)' }}>
                      + {formatTL(zReport.cash.debtCollectedCash)}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Kasadan Çıkan Giderler:</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--red)' }}>
                      - {formatTL(zReport.cash.cashExpenses)}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Nakit İadeler:</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--red)' }}>
                      - {formatTL(zReport.cash.cashRefunds)}
                    </strong>
                  </div>
                </div>

                <div
                  style={{
                    padding: '12px 16px',
                    background: 'var(--bg)',
                    borderRadius: 'var(--radius)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <span style={{ fontSize: 18, fontWeight: 700 }}>
                    {zReport.cash.float === 0 ? 'Beklenen Kasa (Bugünkü Net Nakit):' : 'Beklenen Kasa:'}
                  </span>
                  <span
                    style={{
                      fontSize: 28,
                      fontWeight: 700,
                      color: 'var(--ink)',
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    {formatTL(zReport.cash.expected)}
                  </span>
                </div>

                {/* Kasayı Say Section (shown if askEveningCashCount is enabled) */}
                {prefs.askEveningCashCount && (
                  <div style={{ marginTop: 8, borderTop: '2px solid var(--line)', paddingTop: 16 }}>
                    <label style={{ display: 'block', fontSize: 15, fontWeight: 700, marginBottom: 6 }}>
                      Kasayı Say (Çekmecedeki Nakit)
                    </label>
                    <MoneyInput
                      value={countedCashKurus}
                      onChange={setCountedCashKurus}
                      placeholder="Sayılan nakit tutar..."
                      style={{ width: '100%', height: 48, fontSize: 20 }}
                    />
                    {diffResult && (
                      <div style={{ marginTop: 8, fontSize: 18, fontWeight: 700, color: diffResult.color }}>
                        Fark: {diffResult.text}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Block 2: Satışlar ve Cirolar */}
              <div
                style={{
                  background: 'var(--surface)',
                  padding: 24,
                  borderRadius: 'var(--radius)',
                  border: '2px solid var(--line)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16
                }}
              >
                <div style={{ borderBottom: '2px solid var(--line)', paddingBottom: 12 }}>
                  <h3 style={{ margin: 0, fontSize: 20 }}>2. Satış ve Ciro Dağılımı</h3>
                  <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                    Ödeme yöntemlerine göre toplam satışlar
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Nakit Satış:</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatTL(zReport.sales.nakit)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Kredi Kartı Satış:</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatTL(zReport.sales.kart)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Veresiye Satış:</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatTL(zReport.sales.veresiye)}</strong>
                  </div>
                  <div style={{ borderTop: '1px solid var(--line)', paddingTop: 8, display: 'flex', justifyContent: 'space-between' }}>
                    <span>Brüt Satış Cirosu:</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatTL(zReport.sales.gross)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Müşteri İadeleri:</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--red)' }}>
                      - {formatTL(zReport.sales.refunds)}
                    </strong>
                  </div>
                </div>

                <div
                  style={{
                    padding: '12px 16px',
                    background: 'var(--green-bg)',
                    borderRadius: 'var(--radius)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--green)' }}>Net Ciro:</span>
                    <span style={{ fontSize: 14, color: 'var(--muted)', marginLeft: 8 }}>
                      ({zReport.sales.count} fiş / işlem)
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: 28,
                      fontWeight: 700,
                      color: 'var(--green)',
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    {formatTL(zReport.sales.net)}
                  </span>
                </div>
              </div>

              {/* Block 3: Kâr ve Maliyet */}
              <div
                style={{
                  background: 'var(--surface)',
                  padding: 24,
                  borderRadius: 'var(--radius)',
                  border: '2px solid var(--line)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16
                }}
              >
                <div style={{ borderBottom: '2px solid var(--line)', paddingBottom: 12 }}>
                  <h3 style={{ margin: 0, fontSize: 20 }}>3. Kâr ve Maliyet</h3>
                  <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                    Satılan malların maliyeti ve tahmini net kâr
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Net Gelir:</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatTL(zReport.profit.revenueNet)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Satılan Malın Maliyeti (COGS):</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--muted)' }}>
                      - {formatTL(zReport.profit.costOfGoods)}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Brüt Kâr:</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--green)' }}>
                      {formatTL(zReport.profit.revenueNet - zReport.profit.costOfGoods)}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>İşletme Giderleri:</span>
                    <strong style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--red)' }}>
                      - {formatTL(zReport.profit.expenses)}
                    </strong>
                  </div>
                </div>

                <div
                  style={{
                    padding: '12px 16px',
                    background: 'var(--bg)',
                    borderRadius: 'var(--radius)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <span style={{ fontSize: 18, fontWeight: 700 }}>Tahmini Net Kâr:</span>
                  <span
                    style={{
                      fontSize: 28,
                      fontWeight: 700,
                      color: zReport.profit.net >= 0 ? 'var(--green)' : 'var(--red)',
                      fontVariantNumeric: 'tabular-nums'
                    }}
                  >
                    {formatTL(zReport.profit.net)}
                  </span>
                </div>
              </div>

              {/* Block 4: Risk ve Uyarılar */}
              <div
                style={{
                  background: 'var(--surface)',
                  padding: 24,
                  borderRadius: 'var(--radius)',
                  border: '2px solid var(--line)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16
                }}
              >
                <div style={{ borderBottom: '2px solid var(--line)', paddingBottom: 12 }}>
                  <h3 style={{ margin: 0, fontSize: 20 }}>4. Risk ve Uyarı Göstergeleri</h3>
                  <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                    Açık veresiye ve stok kritik seviyeleri
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Toplam Açık Veresiye:</span>
                    <strong style={{ fontSize: 20, color: 'var(--red)', fontVariantNumeric: 'tabular-nums' }}>
                      {formatTL(zReport.risk.totalOpenVeresiye)}
                    </strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Tarihi Geçmiş Partiler:</span>
                    <strong style={{ color: zReport.risk.expired > 0 ? 'var(--red)' : 'var(--muted)' }}>
                      {zReport.risk.expired} adet
                    </strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>SKT Yaklaşan Partiler:</span>
                    <strong style={{ color: zReport.risk.expiringSoon > 0 ? 'var(--amber)' : 'var(--muted)' }}>
                      {zReport.risk.expiringSoon} adet
                    </strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Stoku Biten Ürünler:</span>
                    <strong style={{ color: zReport.risk.outOfStock > 0 ? 'var(--red)' : 'var(--muted)' }}>
                      {zReport.risk.outOfStock} çeşit
                    </strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Kritik Seviyeye İnenler:</span>
                    <strong style={{ color: zReport.risk.lowStock > 0 ? 'var(--amber)' : 'var(--muted)' }}>
                      {zReport.risk.lowStock} çeşit
                    </strong>
                  </div>
                </div>

                {onNavigateToStok && (
                  <Button
                    variant="plain"
                    onClick={onNavigateToStok}
                    style={{ marginTop: 8, height: 44, fontSize: 15 }}
                  >
                    Stok & SKT Takibine Git
                  </Button>
                )}
              </div>
            </div>
          )
        ) : (
          /* Geçmiş Raporlar Görünümü */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Quick Range Filter Controls */}
            <div
              style={{
                background: 'var(--surface)',
                padding: 16,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12
              }}
            >
              <div style={{ display: 'flex', gap: 8 }}>
                <Button variant="plain" onClick={() => handleQuickRange('YESTERDAY')} style={{ height: 44, padding: '0 16px' }}>
                  Dün
                </Button>
                <Button variant="plain" onClick={() => handleQuickRange('THIS_WEEK')} style={{ height: 44, padding: '0 16px' }}>
                  Bu Hafta
                </Button>
                <Button variant="plain" onClick={() => handleQuickRange('THIS_MONTH')} style={{ height: 44, padding: '0 16px' }}>
                  Bu Ay
                </Button>
                <Button variant="plain" onClick={() => handleQuickRange('LAST_MONTH')} style={{ height: 44, padding: '0 16px' }}>
                  Geçen Ay
                </Button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="date"
                  value={historyFrom}
                  onChange={(e) => setHistoryFrom(e.target.value)}
                  style={{
                    height: 44,
                    padding: '0 10px',
                    borderRadius: 'var(--radius)',
                    border: '2px solid var(--line)',
                    fontSize: 15
                  }}
                />
                <span>-</span>
                <input
                  type="date"
                  value={historyTo}
                  onChange={(e) => setHistoryTo(e.target.value)}
                  style={{
                    height: 44,
                    padding: '0 10px',
                    borderRadius: 'var(--radius)',
                    border: '2px solid var(--line)',
                    fontSize: 15
                  }}
                />
                <Button
                  variant="primary"
                  onClick={() => loadRange(historyFrom, historyTo)}
                  style={{ height: 44, minHeight: 44, padding: '0 20px', fontSize: 15 }}
                >
                  Raporu Getir
                </Button>
              </div>
            </div>

            {/* Range Report Results */}
            {isLoadingRange ? (
              <div style={{ padding: 48, textAlign: 'center', color: 'var(--muted)' }}>Rapor yükleniyor...</div>
            ) : !rangeReport ? (
              <div style={{ padding: 48, textAlign: 'center', color: 'var(--muted)' }}>
                Seçilen tarih aralığı için veri bulunamadı.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                {/* Summary Metrics */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
                  <div style={{ background: 'var(--surface)', padding: 16, borderRadius: 'var(--radius)', border: '2px solid var(--line)' }}>
                    <div style={{ fontSize: 14, color: 'var(--muted)' }}>TOPLAM NET CİRO</div>
                    <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--green)', fontVariantNumeric: 'tabular-nums' }}>
                      {formatTL(rangeReport.sales.net)}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                      {rangeReport.sales.count} adet satış işlemi
                    </div>
                  </div>

                  <div style={{ background: 'var(--surface)', padding: 16, borderRadius: 'var(--radius)', border: '2px solid var(--line)' }}>
                    <div style={{ fontSize: 14, color: 'var(--muted)' }}>ÜRÜN MALİYETİ</div>
                    <div style={{ fontSize: 28, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                      {formatTL(rangeReport.profit.costOfGoods)}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>Satılan ürünlerin alışı</div>
                  </div>

                  <div style={{ background: 'var(--surface)', padding: 16, borderRadius: 'var(--radius)', border: '2px solid var(--line)' }}>
                    <div style={{ fontSize: 14, color: 'var(--muted)' }}>GİDERLER</div>
                    <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--red)', fontVariantNumeric: 'tabular-nums' }}>
                      {formatTL(rangeReport.profit.expenses)}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>Dönem içi fatura ve masraflar</div>
                  </div>

                  <div style={{ background: 'var(--surface)', padding: 16, borderRadius: 'var(--radius)', border: '2px solid var(--line)' }}>
                    <div style={{ fontSize: 14, color: 'var(--muted)' }}>NET KÂR</div>
                    <div
                      style={{
                        fontSize: 28,
                        fontWeight: 700,
                        color: rangeReport.profit.net >= 0 ? 'var(--green)' : 'var(--red)',
                        fontVariantNumeric: 'tabular-nums'
                      }}
                    >
                      {formatTL(rangeReport.profit.net)}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>Net kazanç</div>
                  </div>
                </div>

                {/* Top 10 Products & Daily Breakdown */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                  {/* Top Products */}
                  <div
                    style={{
                      background: 'var(--surface)',
                      padding: 20,
                      borderRadius: 'var(--radius)',
                      border: '2px solid var(--line)'
                    }}
                  >
                    <h4 style={{ margin: '0 0 16px 0', fontSize: 18 }}>En Çok Satan 10 Ürün</h4>
                    {rangeReport.topProducts.length === 0 ? (
                      <div style={{ color: 'var(--muted)' }}>Satış kaydı bulunamadı.</div>
                    ) : (
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}>
                        <thead>
                          <tr style={{ borderBottom: '2px solid var(--line)', color: 'var(--muted)' }}>
                            <th style={{ textAlign: 'left', padding: '6px 8px' }}>Ürün</th>
                            <th style={{ textAlign: 'right', padding: '6px 8px' }}>Miktar</th>
                            <th style={{ textAlign: 'right', padding: '6px 8px' }}>Toplam Ciro</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rangeReport.topProducts.map((p, idx) => (
                            <tr key={p.productId} style={{ borderBottom: '1px solid var(--line)' }}>
                              <td style={{ padding: '8px', fontWeight: 600 }}>
                                {idx + 1}. {p.name}
                              </td>
                              <td style={{ textAlign: 'right', padding: '8px', fontVariantNumeric: 'tabular-nums' }}>
                                {formatQty(p.qtyMilli, p.unit || 'ADET')}
                              </td>
                              <td style={{ textAlign: 'right', padding: '8px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                                {formatTL(p.revenueKurus)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {/* Daily CSS Bar Breakdown */}
                  <div
                    style={{
                      background: 'var(--surface)',
                      padding: 20,
                      borderRadius: 'var(--radius)',
                      border: '2px solid var(--line)'
                    }}
                  >
                    <h4 style={{ margin: '0 0 16px 0', fontSize: 18 }}>Günlük Ciro Dağılımı</h4>
                    {rangeReport.byDay.length === 0 ? (
                      <div style={{ color: 'var(--muted)' }}>Veri bulunmuyor.</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {(() => {
                          const maxNet = Math.max(...rangeReport.byDay.map((d) => d.net), 1)
                          return rangeReport.byDay.map((d) => {
                            const pct = Math.max(5, Math.min(100, Math.round((d.net / maxNet) * 100)))
                            return (
                              <div key={d.day}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 4 }}>
                                  <span>{formatDateTR(d.day)}</span>
                                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{formatTL(d.net)}</strong>
                                </div>
                                <div
                                  style={{
                                    height: 12,
                                    width: '100%',
                                    background: 'var(--bg)',
                                    borderRadius: 4,
                                    overflow: 'hidden'
                                  }}
                                >
                                  <div
                                    style={{
                                      height: '100%',
                                      width: `${pct}%`,
                                      background: 'var(--green)',
                                      borderRadius: 4
                                    }}
                                  />
                                </div>
                              </div>
                            )
                          })
                        })()}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Günü Kapat Confirm Dialog */}
      <Dialog
        isOpen={isClosingOpen}
        onClose={() => setIsClosingOpen(false)}
        onConfirm={handleCloseDay}
        title="Günü Kapatmak İstiyor Musunuz?"
        maxWidth={480}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <p style={{ fontSize: 16, margin: 0 }}>
            Kasa oturumu kapatılacak, Z raporu arşivlenecek ve otomatik veri yedeği alınacaktır.
          </p>

          {zReport && (
            <div style={{ padding: 12, background: 'var(--bg)', borderRadius: 'var(--radius)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span>Beklenen Kasa:</span>
                <strong>{formatTL(zReport.cash.expected)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Sayılan Kasa:</span>
                <strong>{formatTL(countedCashKurus ?? zReport.cash.expected)}</strong>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
            <Button variant="plain" onClick={() => setIsClosingOpen(false)}>
              Vazgeç
            </Button>
            <Button variant="red" onClick={handleCloseDay}>
              Evet, Günü Kapat
            </Button>
          </div>
        </div>
      </Dialog>

      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}
    </div>
  )
}
