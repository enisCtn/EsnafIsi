import React, { useState, useEffect, useCallback } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient, api } from './api'
import { TabBar, type TabKey } from './ui/TabBar'
import { Banner } from './ui/Banner'
import { SatisScreen } from './screens/Satis'
import { VeresiyeScreen } from './screens/Veresiye'
import { MalGirisiScreen } from './screens/MalGirisi'
import { StokScreen, type StokFilterKey } from './screens/Stok'
import { GiderScreen } from './screens/Gider'
import { GunSonuScreen } from './screens/GunSonu'
import { AyarlarScreen } from './screens/Ayarlar'
import { KurulumScreen } from './screens/Kurulum'
import { resolvePreferences } from '../shared/preferences'
import type { AlertsResult, CashSession } from '../shared/api-types'
import './ui/base.css'

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('SATIS')
  const [alerts, setAlerts] = useState<AlertsResult | null>(null)
  const [session, setSession] = useState<(CashSession & { isStale?: boolean }) | null>(null)
  const [setupDone, setSetupDone] = useState<boolean>(true) // true by default until loaded
  const [settings, setSettings] = useState<Record<string, any>>({})
  const [stokFilterRequest, setStokFilterRequest] = useState<{
    filter: StokFilterKey
    nonce: number
  } | null>(null)

  const refreshGlobalState = useCallback(() => {
    api<Record<string, any>>('GET', '/api/settings')
      .then((s) => {
        setSettings(s)
        if (!s.setupDone) {
          setSetupDone(false)
        }
      })
      .catch(() => {})

    api<AlertsResult>('GET', '/api/alerts')
      .then((res) => setAlerts(res))
      .catch(() => {})

    api<(CashSession & { isStale?: boolean }) | null>('GET', '/api/cash/session')
      .then((res) => setSession(res))
      .catch(() => {})
  }, [])

  useEffect(() => {
    refreshGlobalState()
  }, [activeTab, refreshGlobalState])

  if (!setupDone) {
    return (
      <QueryClientProvider client={queryClient}>
        <KurulumScreen onComplete={() => setSetupDone(true)} />
      </QueryClientProvider>
    )
  }

  const prefs = resolvePreferences(settings)

  const stockAlerts = alerts
    ? {
        expiredCount: prefs.enableExpiryTracking ? alerts.expired.length : 0,
        outOfStockCount: alerts.outOfStock.length,
        warningCount:
          (prefs.enableExpiryTracking ? alerts.expiringSoon.length : 0) +
          alerts.lowStock.length
      }
    : undefined

  // USB old backup check (> 7 days)
  const isUsbOld = (() => {
    if (!settings.usbVolumeSerial) return false
    if (!settings.lastUsbBackupAt) return true
    const diffDays = Math.floor(
      (Date.now() - new Date(settings.lastUsbBackupAt).getTime()) / (1000 * 60 * 60 * 24)
    )
    return diffDays >= 7 ? diffDays : false
  })()

  return (
    <QueryClientProvider client={queryClient}>
      <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
        <TabBar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          stockAlerts={stockAlerts}
        />

        {/* Global Banners */}
        {session?.isStale && (
          <Banner
            variant="red"
            message="Dünkü gün kapatılmadı. Satışa devam etmeden önce günü kapatın."
            actionText="Günü Kapat"
            onAction={() => setActiveTab('GUN_SONU')}
          />
        )}

        {isUsbOld !== false && !session?.isStale && (
          <Banner
            variant="amber"
            message={`USB yedeği ${isUsbOld === true ? '7+' : isUsbOld} gündür alınmadı`}
            actionText="Ayarlar"
            onAction={() => setActiveTab('AYARLAR')}
          />
        )}

        {prefs.enableExpiryTracking &&
          alerts &&
          alerts.expiringSoon.length > 0 &&
          !session?.isStale &&
          isUsbOld === false && (
            <Banner
              variant="amber"
              message={`${alerts.expiringSoon.length} ürünün son kullanma tarihi yaklaşıyor`}
              actionText="Göster"
              onAction={() => {
                setStokFilterRequest({ filter: 'EXPIRING', nonce: Date.now() })
                setActiveTab('STOK')
              }}
            />
          )}

        <main style={{ flex: 1, overflow: 'hidden', minHeight: 0 }}>
          {activeTab === 'SATIS' && <SatisScreen onGlobalDataChange={refreshGlobalState} />}
          {activeTab === 'VERESIYE' && <VeresiyeScreen />}
          {activeTab === 'MAL_GIRISI' && <MalGirisiScreen onGlobalDataChange={refreshGlobalState} />}
          {activeTab === 'STOK' && (
            <StokScreen
              requestedFilter={stokFilterRequest}
              onGlobalDataChange={refreshGlobalState}
            />
          )}
          {activeTab === 'GIDER' && <GiderScreen />}
          {activeTab === 'GUN_SONU' && (
            <GunSonuScreen
              onNavigateToStok={() => setActiveTab('STOK')}
              onGlobalDataChange={refreshGlobalState}
            />
          )}
          {activeTab === 'AYARLAR' && <AyarlarScreen onGlobalDataChange={refreshGlobalState} />}
        </main>
      </div>
    </QueryClientProvider>
  )
}
