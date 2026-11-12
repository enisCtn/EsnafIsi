export function todayLocal(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = (now.getMonth() + 1).toString().padStart(2, '0')
  const day = now.getDate().toString().padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function localDayRange(day: string): { fromIso: string; toIso: string } {
  const [yearStr, monthStr, dayStr] = day.split('-')
  const year = parseInt(yearStr, 10)
  const month = parseInt(monthStr, 10)
  const date = parseInt(dayStr, 10)

  const start = new Date(year, month - 1, date, 0, 0, 0, 0)
  const end = new Date(year, month - 1, date, 23, 59, 59, 999)

  return {
    fromIso: start.toISOString(),
    toIso: end.toISOString()
  }
}

export function addDays(day: string, n: number): string {
  const [yearStr, monthStr, dayStr] = day.split('-')
  const year = parseInt(yearStr, 10)
  const month = parseInt(monthStr, 10)
  const date = parseInt(dayStr, 10)

  const d = new Date(year, month - 1, date)
  d.setDate(d.getDate() + n)

  const y = d.getFullYear()
  const m = (d.getMonth() + 1).toString().padStart(2, '0')
  const dt = d.getDate().toString().padStart(2, '0')
  return `${y}-${m}-${dt}`
}

export function parseDateTR(input: string): string | null {
  if (typeof input !== 'string') return null
  const s = input.trim()
  if (!s) return null

  // Accepts DD.MM.YYYY, DD.MM.YY, DD/MM/YYYY, DD/MM/YY
  const match = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{2,4})$/)
  if (!match) return null

  const day = parseInt(match[1], 10)
  const month = parseInt(match[2], 10)
  let year = parseInt(match[3], 10)

  if (year < 100) {
    year += 2000
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null
  }

  const d = new Date(year, month - 1, day)
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return null
  }

  const mStr = month.toString().padStart(2, '0')
  const dStr = day.toString().padStart(2, '0')
  return `${year}-${mStr}-${dStr}`
}

export function formatDateTR(day: string): string {
  if (!day) return ''
  // If YYYY-MM-DD
  const match = day.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (match) {
    return `${match[3]}.${match[2]}.${match[1]}`
  }
  // Try Date parse
  const d = new Date(day)
  if (isNaN(d.getTime())) return day
  const dt = d.getDate().toString().padStart(2, '0')
  const m = (d.getMonth() + 1).toString().padStart(2, '0')
  const y = d.getFullYear()
  return `${dt}.${m}.${y}`
}
