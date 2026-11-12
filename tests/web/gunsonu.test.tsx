// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import App from '../../src/renderer/App'
import {
  GunSonuScreen,
  computeDifferenceText,
  getThisWeekRange,
  getLastMonthRange
} from '../../src/renderer/screens/GunSonu'
import * as apiModule from '../../src/renderer/api'

vi.mock('../../src/renderer/api', async () => {
  const { QueryClient } = await import('@tanstack/react-query')
  return {
    api: vi.fn(),
    queryClient: new QueryClient({
      defaultOptions: {
        queries: { retry: false }
      }
    })
  }
})

describe('Task 11: Gün Sonu screen and banners', () => {
  const mockApi = apiModule.api as unknown as ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()
    ;(window as any).esnaf = {
      apiPort: 49152,
      apiToken: 'test-token',
      isDev: true
    }
  })

  it('the difference text for counted vs. expected', () => {
    // Exact match: 0 difference
    const exact = computeDifferenceText(10000, 10000)
    expect(exact.text).toBe('Kasa tamam')
    expect(exact.color).toBe('var(--green)')

    // Shortage: 80 TL counted vs 100 TL expected -> 20 TL shortage
    const short = computeDifferenceText(8000, 10000)
    expect(short.text).toContain('eksik')
    expect(short.text).toContain('₺20,00')
    expect(short.color).toBe('var(--red)')

    // Surplus: 115 TL counted vs 100 TL expected -> 15 TL surplus
    const surplus = computeDifferenceText(11500, 10000)
    expect(surplus.text).toContain('fazla')
    expect(surplus.text).toContain('₺15,00')
    expect(surplus.color).toBe('var(--amber)')
  })

  it('the stale banner appearing for a stale session', async () => {
    mockApi.mockImplementation((method: string, path: string) => {
      if (path === '/api/settings') {
        return Promise.resolve({ setupDone: true })
      }
      if (path === '/api/alerts') {
        return Promise.resolve({
          expired: [],
          expiringSoon: [],
          outOfStock: [],
          lowStock: []
        })
      }
      if (path === '/api/cash/session') {
        return Promise.resolve({
          id: 1,
          openedAt: '2026-11-11T09:00:00.000Z',
          closedAt: null,
          openingFloatKurus: 10000,
          countedCashKurus: null,
          isStale: true
        })
      }
      if (path === '/api/products/quick-keys') {
        return Promise.resolve([])
      }
      return Promise.resolve({})
    })

    render(<App />)

    // Verify red stale banner appears
    await waitFor(() => {
      expect(
        screen.getByText('Dünkü gün kapatılmadı. Satışa devam etmeden önce günü kapatın.')
      ).toBeDefined()
      expect(screen.getByRole('button', { name: 'Günü Kapat' })).toBeDefined()
    })
  })

  it('range buttons computing the correct from/to days (Bu Hafta = Monday to today)', async () => {
    // 2026-11-12 was Thursday -> Monday was 2026-11-09
    const weekRange = getThisWeekRange('2026-11-12')
    expect(weekRange.from).toBe('2026-11-09')
    expect(weekRange.to).toBe('2026-11-12')

    // Test last month calculation
    const lastMonth = getLastMonthRange('2026-11-12')
    expect(lastMonth.from).toBe('2026-10-01')
    expect(lastMonth.to).toBe('2026-10-31')

    // Now test within GunSonuScreen
    mockApi.mockImplementation((method: string, path: string) => {
      if (path === '/api/cash/session') {
        return Promise.resolve(null)
      }
      if (path.startsWith('/api/reports/range?')) {
        return Promise.resolve({
          sales: {
            nakit: 50000,
            kart: 30000,
            veresiye: 20000,
            gross: 100000,
            refunds: 0,
            net: 100000,
            count: 40
          },
          profit: {
            revenueNet: 100000,
            costOfGoods: 70000,
            expenses: 10000,
            net: 20000
          },
          topProducts: [
            {
              productId: 1,
              name: 'Ekmek',
              qtyMilli: 25000,
              revenueKurus: 25000
            }
          ],
          byDay: [
            {
              day: '2026-11-12',
              gross: 100000,
              net: 100000
            }
          ]
        })
      }
      return Promise.resolve({})
    })

    render(<GunSonuScreen />)

    // Switch to "Geçmiş Raporlar"
    const historyTabBtn = screen.getByRole('button', { name: 'Geçmiş Raporlar' })
    fireEvent.click(historyTabBtn)

    // Click "Bu Hafta"
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Bu Hafta' })).toBeDefined()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Bu Hafta' }))

    // Expect API call with range
    await waitFor(() => {
      expect(mockApi).toHaveBeenCalledWith(
        'GET',
        expect.stringMatching(/\/api\/reports\/range\?from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}/)
      )
      expect(screen.getByText('TOPLAM NET CİRO')).toBeDefined()
      expect(screen.getAllByText('₺1.000,00').length).toBeGreaterThanOrEqual(1)
    })
  })
})
