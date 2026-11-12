// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { StokScreen } from '../../src/renderer/screens/Stok'
import { GiderScreen } from '../../src/renderer/screens/Gider'
import * as apiModule from '../../src/renderer/api'

vi.mock('../../src/renderer/api', () => ({
  api: vi.fn(),
  queryClient: {
    invalidateQueries: vi.fn()
  }
}))

describe('Task 10: Stok & SKT and Gider screens', () => {
  const mockApi = apiModule.api as unknown as ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()
    ;(window as any).esnaf = {
      apiPort: 49152,
      apiToken: 'test-token',
      isDev: true
    }
  })

  it('a filter box click lists only expired batches', async () => {
    const mockAlerts = {
      expired: [
        {
          batchId: 101,
          productId: 1,
          productName: 'Tarihi Geçmiş Yoğurt',
          barcode: '8690009999',
          unit: 'ADET' as const,
          qtyLeftMilli: 4000,
          expiryDate: '2026-11-01'
        }
      ],
      expiringSoon: [],
      outOfStock: [],
      lowStock: []
    }

    const mockProducts = [
      {
        id: 1,
        name: 'Tarihi Geçmiş Yoğurt',
        barcode: '8690009999',
        unit: 'ADET' as const,
        salePriceKurus: 2500,
        lastCostKurus: 1800,
        minStockMilli: 2000,
        stockMilli: 4000,
        isQuickKey: false,
        quickKeyOrder: null,
        quickKeyColor: null,
        isActive: true,
        uncoveredMilli: 0,
        searchName: 'tarihi gecmis yogurt',
        createdAt: '2026-11-12T10:00:00.000Z'
      },
      {
        id: 2,
        name: 'Taze Ekmek',
        barcode: '8690001111',
        unit: 'ADET' as const,
        salePriceKurus: 1000,
        lastCostKurus: 750,
        minStockMilli: 10000,
        stockMilli: 50000,
        isQuickKey: true,
        quickKeyOrder: 1,
        quickKeyColor: '#1F5FBF',
        isActive: true,
        uncoveredMilli: 0,
        searchName: 'taze ekmek',
        createdAt: '2026-11-12T10:00:00.000Z'
      }
    ]

    mockApi.mockImplementation((method: string, path: string) => {
      if (path === '/api/alerts') {
        return Promise.resolve(mockAlerts)
      }
      if (path.startsWith('/api/products?')) {
        return Promise.resolve(mockProducts)
      }
      return Promise.resolve({})
    })

    render(<StokScreen />)

    // Initially all products are shown
    await waitFor(() => {
      expect(screen.getByText('Taze Ekmek')).toBeDefined()
      expect(screen.getByText('Tarihi Geçmiş Yoğurt')).toBeDefined()
    })

    // Click "TARİHİ GEÇMİŞ" filter card
    const expiredCard = screen.getByText('TARİHİ GEÇMİŞ')
    fireEvent.click(expiredCard)

    // Now only the expired batch is shown in table
    await waitFor(() => {
      expect(screen.getByText('Tarihi Geçmiş Partiler')).toBeDefined()
      expect(screen.getByText('Tarihi Geçmiş Yoğurt')).toBeDefined()
      expect(screen.queryByText('Taze Ekmek')).toBeNull()
    })
  })

  it('a Fire action posts to the right batch', async () => {
    const mockAlerts = {
      expired: [
        {
          batchId: 205,
          productId: 5,
          productName: 'Bozuk Peynir',
          barcode: '8690005555',
          unit: 'ADET' as const,
          qtyLeftMilli: 2000,
          expiryDate: '2026-11-05'
        }
      ],
      expiringSoon: [],
      outOfStock: [],
      lowStock: []
    }

    mockApi.mockImplementation((method: string, path: string) => {
      if (path === '/api/alerts') {
        return Promise.resolve(mockAlerts)
      }
      if (path.startsWith('/api/products?')) {
        return Promise.resolve([])
      }
      if (method === 'POST' && path === '/api/stock/batch/205/consume') {
        return Promise.resolve({ ok: true })
      }
      if (path === '/api/stock/batches?productId=5') {
        return Promise.resolve([])
      }
      return Promise.resolve({})
    })

    render(<StokScreen />)

    // Click "TARİHİ GEÇMİŞ"
    await waitFor(() => {
      expect(screen.getByText('TARİHİ GEÇMİŞ')).toBeDefined()
    })
    fireEvent.click(screen.getByText('TARİHİ GEÇMİŞ'))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Fire / Zayi Yaz' })).toBeDefined()
    })

    // Click "Fire / Zayi Yaz"
    fireEvent.click(screen.getByRole('button', { name: 'Fire / Zayi Yaz' }))

    // Modal opens, confirm fire
    await waitFor(() => {
      expect(screen.getByText('Fire / Zayi Kaydı - Bozuk Peynir')).toBeDefined()
    })

    const saveFireBtn = screen.getByRole('button', { name: 'Fireyi Kaydet' })
    fireEvent.click(saveFireBtn)

    await waitFor(() => {
      expect(mockApi).toHaveBeenCalledWith(
        'POST',
        '/api/stock/batch/205/consume',
        expect.objectContaining({
          type: 'FIRE'
        })
      )
    })
  })

  it('ikram posts productId + qtyMilli', async () => {
    const mockProduct = {
      id: 7,
      name: 'Çay 1kg',
      barcode: '8690007777',
      unit: 'ADET' as const,
      salePriceKurus: 12000,
      lastCostKurus: 8000,
      minStockMilli: 5000,
      stockMilli: 15000,
      isQuickKey: false,
      quickKeyOrder: null,
      quickKeyColor: null,
      isActive: true,
      uncoveredMilli: 0,
      searchName: 'cay 1kg',
      createdAt: '2026-11-12T10:00:00.000Z'
    }

    mockApi.mockImplementation((method: string, path: string) => {
      if (path.startsWith('/api/expenses?')) {
        return Promise.resolve([])
      }
      if (path.startsWith('/api/products?')) {
        return Promise.resolve([mockProduct])
      }
      if (method === 'POST' && path === '/api/expenses/ikram') {
        return Promise.resolve({
          id: 1,
          category: 'IKRAM',
          amountKurus: 8000,
          source: 'KASA',
          createdAt: '2026-11-12T12:00:00.000Z'
        })
      }
      return Promise.resolve({})
    })

    render(<GiderScreen />)

    // Click "İkram Kaydet"
    const ikramBtn = screen.getByRole('button', { name: /İkram Kaydet/i })
    fireEvent.click(ikramBtn)

    // Modal opens
    await waitFor(() => {
      expect(screen.getByText('İkram Kaydı (Stoktan Düşüş)')).toBeDefined()
    })

    // Search product "Çay"
    const searchInput = screen.getByPlaceholderText('Ürün adı veya barkod...')
    fireEvent.change(searchInput, { target: { value: 'Çay' } })

    // Select product from list
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Seç' })).toBeDefined()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Seç' }))

    // Miktar 1 adet prefilled, click "İkramı Onayla"
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'İkramı Onayla' })).toBeDefined()
    })
    fireEvent.click(screen.getByRole('button', { name: 'İkramı Onayla' }))

    await waitFor(() => {
      expect(mockApi).toHaveBeenCalledWith(
        'POST',
        '/api/expenses/ikram',
        expect.objectContaining({
          productId: 7,
          qtyMilli: 1000
        })
      )
    })
  })
})
