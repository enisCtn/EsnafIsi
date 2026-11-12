import { describe, it, expect } from 'vitest'
import { normalizeSearch } from '../../src/shared/search'

describe('search helpers', () => {
  it('normalizes Turkish characters, folds and collapses whitespace', () => {
    expect(normalizeSearch('GÜNLÜK Şişe Süt')).toBe('gunluk sise sut')
    expect(normalizeSearch('IŞIK')).toBe('isik')
    expect(normalizeSearch('   Çikolata    Gofret   ')).toBe('cikolata gofret')
    expect(normalizeSearch('Örnek Ürün')).toBe('ornek urun')
    expect(normalizeSearch('Ağaç Dalı')).toBe('agac dali')
  })
})
