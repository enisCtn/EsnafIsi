import React from 'react'
import {
  IconCart,
  IconLedger,
  IconTruck,
  IconBoxes,
  IconWallet,
  IconChart,
  IconSettings,
  IconAlertTriangle
} from './icons'

export type TabKey =
  | 'SATIS'
  | 'VERESIYE'
  | 'MAL_GIRISI'
  | 'STOK'
  | 'GIDER'
  | 'GUN_SONU'
  | 'AYARLAR'

export interface TabBarProps {
  activeTab: TabKey
  onSelectTab: (tab: TabKey) => void
  stockAlerts?: {
    expiredCount?: number
    outOfStockCount?: number
    warningCount?: number
  }
}

export const TabBar: React.FC<TabBarProps> = ({
  activeTab,
  onSelectTab,
  stockAlerts
}) => {
  const tabs: {
    key: TabKey
    label: string
    icon: React.ReactNode
    isSettings?: boolean
  }[] = [
    { key: 'SATIS', label: 'SATIŞ', icon: <IconCart size={20} /> },
    { key: 'VERESIYE', label: 'VERESİYE', icon: <IconLedger size={20} /> },
    { key: 'MAL_GIRISI', label: 'MAL GİRİŞİ', icon: <IconTruck size={20} /> },
    { key: 'STOK', label: 'STOK & SKT', icon: <IconBoxes size={20} /> },
    { key: 'GIDER', label: 'GİDER', icon: <IconWallet size={20} /> },
    { key: 'GUN_SONU', label: 'GÜN SONU', icon: <IconChart size={20} /> },
    {
      key: 'AYARLAR',
      label: 'Ayarlar',
      icon: <IconSettings size={20} />,
      isSettings: true
    }
  ]

  const redCount =
    (stockAlerts?.expiredCount ?? 0) + (stockAlerts?.outOfStockCount ?? 0)
  const amberCount = stockAlerts?.warningCount ?? 0

  return (
    <nav
      role="tablist"
      style={{
        display: 'flex',
        alignItems: 'center',
        backgroundColor: 'var(--surface)',
        borderBottom: '2px solid var(--line)',
        padding: '0 10px',
        boxShadow: 'var(--shadow-sm)',
        userSelect: 'none',
        overflowX: 'auto',
        flexShrink: 0
      }}
    >
      <div style={{ display: 'flex', gap: 4, flex: 1, minWidth: 'max-content' }}>
        {tabs
          .filter((t) => !t.isSettings)
          .map((tab) => {
            const isActive = activeTab === tab.key
            const isStock = tab.key === 'STOK'

            return (
              <button
                key={tab.key}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => onSelectTab(tab.key)}
                style={{
                  minHeight: 58,
                  padding: '0 16px',
                  fontSize: 18,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  border: 'none',
                  borderBottom: isActive
                    ? '4px solid var(--blue)'
                    : '4px solid transparent',
                  backgroundColor: isActive ? 'var(--blue)' : 'transparent',
                  color: isActive ? '#FFFFFF' : 'var(--ink)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  transition: 'background-color 0.1s, color 0.1s'
                }}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {isStock && (redCount > 0 || amberCount > 0) && (
                  <span
                    data-testid="tab-badge"
                    style={{
                      backgroundColor:
                        redCount > 0 ? 'var(--red)' : 'var(--amber-solid)',
                      color: '#FFFFFF',
                      fontSize: 13,
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: 12,
                      lineHeight: 1.2,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    <IconAlertTriangle size={13} />
                    <span>{redCount > 0 ? redCount : amberCount}</span>
                  </span>
                )}
              </button>
            )
          })}
      </div>

      <div style={{ flexShrink: 0 }}>
        {tabs
          .filter((t) => t.isSettings)
          .map((tab) => {
            const isActive = activeTab === tab.key
            return (
              <button
                key={tab.key}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => onSelectTab(tab.key)}
                style={{
                  minHeight: 58,
                  padding: '0 16px',
                  fontSize: 18,
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  border: 'none',
                  borderBottom: isActive
                    ? '4px solid var(--blue)'
                    : '4px solid transparent',
                  backgroundColor: isActive ? 'var(--blue)' : 'transparent',
                  color: isActive ? '#FFFFFF' : 'var(--muted)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8
                }}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            )
          })}
      </div>
    </nav>
  )
}
