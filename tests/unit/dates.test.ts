import { describe, it, expect } from 'vitest'
import {
  todayLocal,
  localDayRange,
  addDays,
  parseDateTR,
  formatDateTR
} from '../../src/shared/dates'

describe('dates helpers', () => {
  it('parses Turkish dates and rejects invalid dates', () => {
    expect(parseDateTR('12.11.26')).toBe('2026-11-12')
    expect(parseDateTR('12.11.2026')).toBe('2026-11-12')
    expect(parseDateTR('12/11/2026')).toBe('2026-11-12')
    expect(parseDateTR('31.02.2026')).toBeNull()
    expect(parseDateTR('32.01.2026')).toBeNull()
    expect(parseDateTR('')).toBeNull()
    expect(parseDateTR('abc')).toBeNull()
  })

  it('formats YYYY-MM-DD to Turkish display format', () => {
    expect(formatDateTR('2026-11-12')).toBe('12.11.2026')
  })

  it('computes addDays', () => {
    expect(addDays('2026-11-12', 1)).toBe('2026-11-13')
    expect(addDays('2026-11-12', -1)).toBe('2026-11-11')
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
  })

  it('computes localDayRange and todayLocal', () => {
    const today = todayLocal()
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/)

    const range = localDayRange('2026-11-12')
    expect(range.fromIso).toBeDefined()
    expect(range.toIso).toBeDefined()
    expect(new Date(range.fromIso).getTime()).toBeLessThan(new Date(range.toIso).getTime())
  })
})
