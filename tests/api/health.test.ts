import { describe, it, expect } from 'vitest'
import { buildServer } from '../../src/server/app'
import { createTestDb } from '../helpers/testDb'

describe('GET /api/health', () => {
  it('returns 200 {ok:true} with token', async () => {
    const { db } = createTestDb()
    const server = buildServer(db, 'secret-token-123')

    const response = await server.inject({
      method: 'GET',
      url: '/api/health',
      headers: {
        'x-esnaf-token': 'secret-token-123'
      }
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ ok: true })
    db.close()
  })

  it('returns 401 without token', async () => {
    const { db } = createTestDb()
    const server = buildServer(db, 'secret-token-123')

    const response = await server.inject({
      method: 'GET',
      url: '/api/health'
    })

    expect(response.statusCode).toBe(401)
    db.close()
  })

  it('OPTIONS preflight with Origin null returns 204 with CORS headers', async () => {
    const { db } = createTestDb()
    const server = buildServer(db, 'secret-token-123')

    const response = await server.inject({
      method: 'OPTIONS',
      url: '/api/health',
      headers: {
        origin: 'null',
        'access-control-request-method': 'GET',
        'access-control-request-headers': 'x-esnaf-token'
      }
    })

    expect(response.statusCode).toBe(204)
    expect(response.headers['access-control-allow-origin']).toBe('null')
    db.close()
  })
})
