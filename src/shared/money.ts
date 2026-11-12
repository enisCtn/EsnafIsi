export function formatTL(kurus: number): string {
  const isNegative = kurus < 0
  const absKurus = Math.abs(kurus)
  const lira = Math.floor(absKurus / 100)
  const kurusRemainder = absKurus % 100
  const liraStr = lira.toLocaleString('tr-TR')
  const kurusStr = kurusRemainder.toString().padStart(2, '0')
  const formatted = `₺${liraStr},${kurusStr}`
  return isNegative ? `-${formatted}` : formatted
}

export function parseTL(input: string): number | null {
  if (typeof input !== 'string') return null
  let s = input.trim()
  if (!s || s.includes('-')) return null

  // Strip currency symbol if present
  s = s.replace(/^₺\s*/, '').replace(/\s*TL$/i, '').trim()
  if (!s) return null

  // Check if comma is used
  if (s.includes(',')) {
    const parts = s.split(',')
    if (parts.length !== 2) return null
    const intStr = parts[0].replace(/\./g, '')
    const decStr = parts[1]

    if (!/^\d+$/.test(intStr) || !/^\d+$/.test(decStr)) return null
    if (decStr.length > 2) return null

    const lira = parseInt(intStr, 10)
    const kurus = parseInt(decStr.padEnd(2, '0'), 10)
    return lira * 100 + kurus
  }

  // No comma. Check if dot is used
  if (s.includes('.')) {
    const parts = s.split('.')
    // If multiple dots, e.g. 1.250.000
    if (parts.length > 2) {
      const intStr = parts.join('')
      if (!/^\d+$/.test(intStr)) return null
      return parseInt(intStr, 10) * 100
    }

    // Single dot: e.g. "12.50" or "1.250"
    const [p0, p1] = parts
    if (!/^\d+$/.test(p0) || !/^\d+$/.test(p1)) return null

    // If 3 digits after dot and p0 is 1-3 digits: thousands, e.g. "1.250"
    if (p1.length === 3 && p0.length >= 1 && p0.length <= 3) {
      return parseInt(p0 + p1, 10) * 100
    }

    // Otherwise if p1.length <= 2, it's decimal
    if (p1.length <= 2) {
      const lira = parseInt(p0, 10)
      const kurus = parseInt(p1.padEnd(2, '0'), 10)
      return lira * 100 + kurus
    }

    // More than 2 decimals (e.g. 12.505)
    return null
  }

  // Plain integer
  if (!/^\d+$/.test(s)) return null
  return parseInt(s, 10) * 100
}

export function lineTotal(qtyMilli: number, unitPriceKurus: number): number {
  return Math.round((qtyMilli * unitPriceKurus) / 1000)
}
