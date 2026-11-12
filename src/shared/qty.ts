import type { Unit } from './enums'

export function parseQty(input: string, unit: Unit): number | null {
  if (typeof input !== 'string') return null
  let s = input.trim()
  if (!s || s.includes('-')) return null

  // Remove optional unit suffix
  s = s.replace(/adet$/i, '').replace(/kg$/i, '').trim()
  if (!s) return null

  if (unit === 'ADET') {
    // Must be integer, no comma or dot
    if (s.includes(',') || s.includes('.')) return null
    if (!/^\d+$/.test(s)) return null
    const val = parseInt(s, 10)
    if (val <= 0) return null
    return val * 1000
  }

  if (unit === 'KG') {
    // Can have comma or dot as decimal separator
    const normalized = s.replace(',', '.')
    // Check if valid numeric
    if (!/^\d+(\.\d+)?$/.test(normalized)) return null
    const parts = normalized.split('.')
    if (parts.length === 2 && parts[1].length > 3) {
      // More than 3 decimals for kg is invalid
      return null
    }
    const val = parseFloat(normalized)
    if (val <= 0) return null
    return Math.round(val * 1000)
  }

  return null
}

export function formatQty(qtyMilli: number, unit: Unit): string {
  if (unit === 'ADET') {
    const count = Math.round(qtyMilli / 1000)
    return `${count} adet`
  }
  const kg = (qtyMilli / 1000).toLocaleString('tr-TR', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3
  })
  return `${kg} kg`
}
