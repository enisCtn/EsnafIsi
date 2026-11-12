import { describe, it, expect } from 'vitest'
import { createTestDb } from '../helpers/testDb'
import { getSetting, setSetting } from '../../src/server/services/settings'

describe('settings service', () => {
  it('returns default value when key does not exist', () => {
    const { db, orm } = createTestDb()
    try {
      const warnDays = getSetting<number>(orm, 'expiryWarnDays', 7)
      expect(warnDays).toBe(7)

      const shopName = getSetting<string>(orm, 'shopName', 'Esnaf İşi')
      expect(shopName).toBe('Esnaf İşi')
    } finally {
      db.close()
    }
  })

  it('sets and retrieves settings', () => {
    const { db, orm } = createTestDb()
    try {
      setSetting(orm, 'shopName', 'Bizim Bakkal')
      expect(getSetting(orm, 'shopName', '')).toBe('Bizim Bakkal')

      setSetting(orm, 'expiryWarnDays', 14)
      expect(getSetting(orm, 'expiryWarnDays', 7)).toBe(14)

      setSetting(orm, 'setupDone', true)
      expect(getSetting(orm, 'setupDone', false)).toBe(true)
    } finally {
      db.close()
    }
  })
})
