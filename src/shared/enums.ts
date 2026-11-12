export const Unit = ['ADET', 'KG'] as const
export type Unit = typeof Unit[number]

export const PaymentMethod = ['NAKIT', 'KART', 'VERESIYE'] as const
export type PaymentMethod = typeof PaymentMethod[number]

export const MovementType = [
  'SATIS',
  'MAL_GIRISI',
  'IKRAM',
  'TEDARIKCI_IADE',
  'FIRE',
  'DUZELTME',
  'MUSTERI_IADE'
] as const
export type MovementType = typeof MovementType[number]

export const LedgerType = ['BORC', 'ODEME', 'IADE'] as const
export type LedgerType = typeof LedgerType[number]

export const ExpenseCategory = [
  'ELEKTRIK',
  'SU',
  'DOGALGAZ',
  'KIRA',
  'INTERNET',
  'MUHASEBE',
  'IKRAM',
  'KASADAN_CIKIS',
  'DIGER'
] as const
export type ExpenseCategory = typeof ExpenseCategory[number]

export const MoneySource = ['KASA', 'BANKA'] as const
export type MoneySource = typeof MoneySource[number]
