import React, { useState, useEffect } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient, api } from './api'
import { TabBar, type TabKey } from './ui/TabBar'
import { Banner } from './ui/Banner'
import { SatisScreen } from './screens/Satis'
import type { AlertsResult } from '../shared/api-types'
import './ui/base.css'

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('SATIS')
  const [alerts, setAlerts] = useState<AlertsResult | null>(null)
  const [setupDone, setSetupDone] = useState<boolean>(true) // true by default until Task 12

  useEffect(() => {
    // Load settings and alerts
    api<Record<string, any>>('GET', '/api/settings')
      .then((settings) => {
        if (settings.setupDone === false) {
          setSetupDone(false)
        }
      })
      .catch(() => {})

    api<AlertsResult>('GET', '/api/alerts')
      .then((res) => setAlerts(res))
      .catch(() => {})
  }, [activeTab])

  if (!setupDone) {
    return (
      <QueryClientProvider client={queryClient}>
        <div style={{ padding: 40, textAlign: 'center' }}>
          <h1>Kurulum Sihirbazı</h1>
          <p style={{ marginTop: 20 }}>İlk kurulum adımları Task 12 kapsamında yüklenecektir.</p>
          <button
            onClick={() => setSetupDone(true)}
            style={{ marginTop: 20, padding: '12px 24px', fontSize: 18 }}
          >
            Kurulumu Tamamla
          </button>
        </div>
      </QueryClientProvider>
    )
  }

  const stockAlerts = alerts
    ? {
        expiredCount: alerts.expired.length,
        outOfStockCount: alerts.outOfStock.length,
        warningCount: alerts.expiringSoon.length + alerts.lowStock.length
      }
    : undefined

  return (
    <QueryClientProvider client={queryClient}>
      <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
        <TabBar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          stockAlerts={stockAlerts}
        />

        <main style={{ flex: 1, overflow: 'hidden' }}>
          {activeTab === 'SATIS' && <SatisScreen />}
          {activeTab === 'VERESIYE' && (
            <div style={{ padding: 40 }}><h2>Veresiye Defteri (Task 9)</h2></div>
          )}
          {activeTab === 'MAL_GIRISI' && (
            <div style={{ padding: 40 }}><h2>Mal Girişi (Task 9)</h2></div>
          )}
          {activeTab === 'STOK' && (
            <div style={{ padding: 40 }}><h2>Stok & SKT Takibi (Task 10)</h2></div>
          )}
          {activeTab === 'GIDER' && (
            <div style={{ padding: 40 }}><h2>Gider & İkram (Task 10)</h2></div>
          )}
          {activeTab === 'GUN_SONU' && (
            <div style={{ padding: 40 }}><h2>Gün Sonu & Z Raporu (Task 11)</h2></div>
          )}
          {activeTab === 'AYARLAR' && (
            <div style={{ padding: 40 }}><h2>Ayarlar & Yedekleme (Task 12)</h2></div>
          )}
        </main>
      </div>
    </QueryClientProvider>
  )
}
