import type { FastifyInstance } from 'fastify'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { getSetting, setSetting } from '../services/settings'
import { seedDemoData, deleteDemoData } from '../db/seed-demo'
import { SettingsUpdateSchema } from '../../shared/schemas'

const WHITELISTED_KEYS = [
  'shopName',
  'expiryWarnDays',
  'setupDone',
  'lastBackupAt',
  'lastUsbBackupAt',
  'usbVolumeSerial',
  'usbLabel',
  'demoDataSeeded',
  'askMorningFloat',
  'askEveningCashCount',
  'enableExpiryTracking',
  'showQuickKeys',
  'enableVeresiyeLimitWarning'
] as const

export function registerSettingsRoutes(
  server: FastifyInstance,
  orm: BetterSQLite3Database<Record<string, unknown>>
) {
  server.get('/api/settings', async () => {
    const result: Record<string, unknown> = {}
    for (const key of WHITELISTED_KEYS) {
      result[key] = getSetting(orm, key, null)
    }
    return result
  })

  server.put('/api/settings', async (request) => {
    const data = SettingsUpdateSchema.parse(request.body)
    for (const [key, value] of Object.entries(data)) {
      if ((WHITELISTED_KEYS as readonly string[]).includes(key)) {
        setSetting(orm, key, value)
      }
    }
    const result: Record<string, unknown> = {}
    for (const key of WHITELISTED_KEYS) {
      result[key] = getSetting(orm, key, null)
    }
    return result
  })

  server.post('/api/settings/seed-demo', async () => {
    seedDemoData(orm)
    return { ok: true }
  })

  server.post('/api/settings/delete-demo', async () => {
    deleteDemoData(orm)
    return { ok: true }
  })
}
