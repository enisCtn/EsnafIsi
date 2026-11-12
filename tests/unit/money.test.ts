import { describe, it, expect } from 'vitest'
import { formatTL, parseTL, lineTotal } from '../../src/shared/money'

describe('money helpers', () => {
  it('formats kuruş to TL string', () => {
    expect(formatTL(125050)).toBe('₺1.250,50')
    expect(formatTL(0)).toBe('₺0,00')
    expect(formatTL(-500)).toBe('-₺5,00')
  })

  it('parses TL string to kuruş', () => {
    expect(parseTL('1.250,50')).toBe(125050)
    expect(parseTL('12.50')).toBe(1250)
    expect(parseTL('12')).toBe(1200)
    expect(parseTL(' 12 ')).toBe(1200)
    expect(parseTL('12,505')).toBeNull()
    expect(parseTL('-5')).toBeNull()
    expect(parseTL('abc')).toBeNull()
    expect(parseTL('')).toBeNull()
  })

  it('calculates line total rounded to integer kuruş', () => {
    expect(lineTotal(450, 48000)).toBe(21600)
    expect(lineTotal(333, 100)).toBe(33)
  })
})
