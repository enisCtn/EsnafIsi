import { describe, it, expect } from 'vitest'
import { parseQty, formatQty } from '../../src/shared/qty'

describe('qty helpers', () => {
  it('parses quantity correctly by unit', () => {
    expect(parseQty('0,450', 'KG')).toBe(450)
    expect(parseQty('0.45', 'KG')).toBe(450)
    expect(parseQty('2', 'ADET')).toBe(2000)
    expect(parseQty('1,5', 'ADET')).toBeNull()
    expect(parseQty('-1', 'ADET')).toBeNull()
    expect(parseQty('0', 'ADET')).toBeNull()
    expect(parseQty('0.4505', 'KG')).toBeNull()
  })

  it('formats milli units correctly', () => {
    expect(formatQty(2000, 'ADET')).toBe('2 adet')
    expect(formatQty(450, 'KG')).toBe('0,450 kg')
  })
})
