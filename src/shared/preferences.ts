export interface PreferenceKeyMap {
  askMorningFloat: boolean
  askEveningCashCount: boolean
  enableExpiryTracking: boolean
  showQuickKeys: boolean
  enableVeresiyeLimitWarning: boolean
}

export type PreferenceCategory = 'KASA' | 'SATIS' | 'STOK'

export interface PreferenceDefinition<
  K extends keyof PreferenceKeyMap = keyof PreferenceKeyMap
> {
  key: K
  category: PreferenceCategory
  categoryLabel: string
  title: string
  description: string
  defaultValue: PreferenceKeyMap[K]
}

export const DEFAULT_PREFERENCES: PreferenceKeyMap = {
  askMorningFloat: true,
  askEveningCashCount: true,
  enableExpiryTracking: true,
  showQuickKeys: true,
  enableVeresiyeLimitWarning: true
}

export const PREFERENCE_DEFINITIONS: PreferenceDefinition[] = [
  {
    key: 'askMorningFloat',
    category: 'KASA',
    categoryLabel: 'Kasa & Gün İşlemleri',
    title: 'Sabah Kasa Devri Sor (Güne Başla Ekranı)',
    description:
      'Kapatılırsa sabah kasadaki bozuk para sorulmaz; gün otomatik olarak ₺0 devir ile açılır ve doğrudan satışa başlanır.',
    defaultValue: true
  },
  {
    key: 'askEveningCashCount',
    category: 'KASA',
    categoryLabel: 'Kasa & Gün İşlemleri',
    title: 'Akşam Kasayı Sayma Kutusu',
    description:
      'Kapatılırsa Gün Sonu ekranında çekmecedeki nakiti sayma kutusu gizlenir; tek tıkla gün kapatılıp yedek alınır.',
    defaultValue: true
  },
  {
    key: 'showQuickKeys',
    category: 'SATIS',
    categoryLabel: 'Satış & Veresiye',
    title: 'Satış Ekranında Hızlı Tuşlar Paneli',
    description:
      'Ekmek, poşet, açık peynir gibi barkodsuz ürünler için sağ taraftaki hızlı tuş ızgarasını gösterir.',
    defaultValue: true
  },
  {
    key: 'enableVeresiyeLimitWarning',
    category: 'SATIS',
    categoryLabel: 'Satış & Veresiye',
    title: 'Veresiye Kredi Limiti Aşımı Uyarısı',
    description:
      'Müşterinin toplam borcu belirlenen veresiye limitini aştığında sarı uyarı kutusu gösterir.',
    defaultValue: true
  },
  {
    key: 'enableExpiryTracking',
    category: 'STOK',
    categoryLabel: 'Stok & Ürün Takibi',
    title: 'Son Kullanma Tarihi (SKT) Uyarıları',
    description:
      'Üst menüde ve Stok ekranında tarihi yaklaşan veya geçen ürünler için uyarı rozetlerini ve afişlerini gösterir.',
    defaultValue: true
  }
]

export function resolvePreferences(
  rawSettings?: Record<string, any> | null
): PreferenceKeyMap {
  const s = rawSettings || {}
  return {
    askMorningFloat:
      typeof s.askMorningFloat === 'boolean'
        ? s.askMorningFloat
        : DEFAULT_PREFERENCES.askMorningFloat,
    askEveningCashCount:
      typeof s.askEveningCashCount === 'boolean'
        ? s.askEveningCashCount
        : DEFAULT_PREFERENCES.askEveningCashCount,
    enableExpiryTracking:
      typeof s.enableExpiryTracking === 'boolean'
        ? s.enableExpiryTracking
        : DEFAULT_PREFERENCES.enableExpiryTracking,
    showQuickKeys:
      typeof s.showQuickKeys === 'boolean'
        ? s.showQuickKeys
        : DEFAULT_PREFERENCES.showQuickKeys,
    enableVeresiyeLimitWarning:
      typeof s.enableVeresiyeLimitWarning === 'boolean'
        ? s.enableVeresiyeLimitWarning
        : DEFAULT_PREFERENCES.enableVeresiyeLimitWarning
  }
}
