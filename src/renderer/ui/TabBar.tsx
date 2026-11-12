import React from 'react'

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
  const tabs: { key: TabKey; label: string; isSettings?: boolean }[] = [
    { key: 'SATIS', label: 'SATIŞ' },
    { key: 'VERESIYE', label: 'VERESİYE' },
    { key: 'MAL_GIRISI', label: 'MAL GİRİŞİ' },
    { key: 'STOK', label: 'STOK & SKT' },
    { key: 'GIDER', label: 'GİDER' },
    { key: 'GUN_SONU', label: 'GÜN SONU' },
    { key: 'AYARLAR', label: '⚙ Ayarlar', isSettings: true }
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
        padding: '0 8px',
        userSelect: 'none'
      }}
    >
      <div style={{ display: 'flex', gap: 6, flex: 1 }}>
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
                  minHeight: 56,
                  padding: '0 24px',
                  fontSize: 20,
                  fontWeight: 700,
                  border: 'none',
                  borderBottom: isActive ? '4px solid var(--ink)' : '4px solid transparent',
                  backgroundColor: isActive ? 'var(--ink)' : 'transparent',
                  color: isActive ? '#FFFFFF' : 'var(--ink)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  transition: 'background-color 0.1s, color 0.1s'
                }}
              >
                <span>{tab.label}</span>
                {isStock && (redCount > 0 || amberCount > 0) && (
                  <span
                    data-testid="tab-badge"
                    style={{
                      backgroundColor:
                        redCount > 0 ? 'var(--red)' : 'var(--amber)',
                      color: '#FFFFFF',
                      fontSize: 14,
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: 12,
                      lineHeight: 1.2
                    }}
                  >
                    {redCount > 0 ? `⚠ ${redCount}` : `! ${amberCount}`}
                  </span>
                )}
              </button>
            )
          })}
      </div>

      <div>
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
                  minHeight: 56,
                  padding: '0 20px',
                  fontSize: 18,
                  fontWeight: 600,
                  border: 'none',
                  borderBottom: isActive ? '4px solid var(--ink)' : '4px solid transparent',
                  backgroundColor: isActive ? 'var(--ink)' : 'transparent',
                  color: isActive ? '#FFFFFF' : 'var(--muted)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8
                }}
              >
                {tab.label}
              </button>
            )
          })}
      </div>
    </nav>
  )
}
