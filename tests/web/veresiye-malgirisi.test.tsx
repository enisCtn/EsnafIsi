// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { VeresiyeScreen } from '../../src/renderer/screens/Veresiye'
import { MalGirisiScreen } from '../../src/renderer/screens/MalGirisi'
import * as apiModule from '../../src/renderer/api'

vi.mock('../../src/renderer/api', () => ({
  api: vi.fn(),
  queryClient: {
    invalidateQueries: vi.fn()
  }
}))

describe('Task 9: Veresiye & Mal Girişi screens', () => {
  const mockApi = apiModule.api as unknown as ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()
    ;(window as any).esnaf = {
      apiPort: 49152,
      apiToken: 'test-token',
      isDev: true
    }
  })

  it('the payment dialog sends kuruş and shows the new balance', async () => {
    const mockCustomer = {
      id: 1,
      name: 'Ahmet Yılmaz',
      phone: '05551112233',
      note: 'Dükkan komşusu',
      creditLimitKurus: 10000,
      balanceKurus: 5000, // ₺50,00
      isActive: true,
      createdAt: '2026-11-12T10:00:00.000Z'
    }

    mockApi.mockImplementation((method: string, path: string) => {
      if (path.startsWith('/api/customers?')) {
        return Promise.resolve([mockCustomer])
      }
      if (path === '/api/customers/1/history') {
        return Promise.resolve([])
      }
      if (method === 'POST' && path === '/api/customers/1/payments') {
        return Promise.resolve({ balanceKurus: 3000 })
      }
      return Promise.resolve({})
    })

    render(<VeresiyeScreen />)

    // Wait for customer list to load and click customer
    await waitFor(() => {
      expect(screen.getByText('Ahmet Yılmaz')).toBeDefined()
    })
    fireEvent.click(screen.getByText('Ahmet Yılmaz'))

    // Customer detail opens, shows ₺50,00
    await waitFor(() => {
      expect(screen.getAllByText('₺50,00').length).toBeGreaterThanOrEqual(1)
    })

    // Click "Ödeme Al"
    const payBtn = screen.getByRole('button', { name: 'Ödeme Al' })
    fireEvent.click(payBtn)

    // In payment dialog: enter 20,00 TL
    const amountInput = screen.getByPlaceholderText('₺0,00')
    fireEvent.change(amountInput, { target: { value: '20' } })

    // Verify live remaining balance preview shows ₺30,00
    await waitFor(() => {
      expect(screen.getByText('₺30,00')).toBeDefined()
    })

    // Click "Ödemeyi Kaydet"
    const confirmBtn = screen.getByRole('button', { name: 'Ödemeyi Kaydet' })
    fireEvent.click(confirmBtn)

    await waitFor(() => {
      expect(mockApi).toHaveBeenCalledWith(
        'POST',
        '/api/customers/1/payments',
        expect.objectContaining({
          amountKurus: 2000,
          method: 'NAKIT'
        })
      )
    })
  })

  it('the intake row focus order is Miktar → Alış → SKT → added, and Enter on an empty SKT is allowed', async () => {
    const mockProduct = {
      id: 10,
      barcode: '8690001111',
      name: 'Ekmek',
      unit: 'ADET',
      salePriceKurus: 1000,
      lastCostKurus: 750,
      minStockMilli: 0,
      isQuickKey: true,
      quickKeyOrder: 1,
      quickKeyColor: 'blue',
      isActive: true
    }

    mockApi.mockImplementation((method: string, path: string) => {
      if (path === '/api/suppliers') {
        return Promise.resolve([])
      }
      if (path === '/api/products/barcode/8690001111') {
        return Promise.resolve(mockProduct)
      }
      return Promise.resolve({})
    })

    render(<MalGirisiScreen />)

    // Scan barcode
    const scanInput = screen.getByPlaceholderText(
      "Barkod okutun veya ürün adı yazıp Enter'a basın..."
    )
    fireEvent.change(scanInput, { target: { value: '8690001111' } })
    fireEvent.submit(scanInput)

    // Wait for active product row to appear
    await waitFor(() => {
      expect(screen.getByText('Miktar (ADET)')).toBeDefined()
    })

    const qtyInput = screen.getByDisplayValue('1')
    const costInput = screen.getByPlaceholderText('₺0,00')
    const sktInput = screen.getByPlaceholderText('GG.AA.YY (İsteğe bağlı)')

    // 1. Enter on Miktar moves to Alış Fiyatı
    fireEvent.keyDown(qtyInput, { key: 'Enter' })
    expect(document.activeElement).toBe(costInput)

    // 2. Enter on Alış Fiyatı moves to SKT
    fireEvent.keyDown(costInput, { key: 'Enter' })
    expect(document.activeElement).toBe(sktInput)

    // 3. Enter on empty SKT adds the row!
    fireEvent.keyDown(sktInput, { key: 'Enter' })

    // Verify row was added to pending items table
    await waitFor(() => {
      expect(screen.getByText('1 çeşit')).toBeDefined()
      expect(screen.getByRole('button', { name: 'Sil' })).toBeDefined()
    })
  })

  it('an invalid SKT like 31.02.26 shows a red field and blocks adding', async () => {
    const mockProduct = {
      id: 11,
      barcode: '8690002222',
      name: 'Süt 1L',
      unit: 'ADET',
      salePriceKurus: 3000,
      lastCostKurus: 2200,
      minStockMilli: 0,
      isQuickKey: false,
      quickKeyOrder: null,
      quickKeyColor: null,
      isActive: true
    }

    mockApi.mockImplementation((method: string, path: string) => {
      if (path === '/api/suppliers') {
        return Promise.resolve([])
      }
      if (path === '/api/products/barcode/8690002222') {
        return Promise.resolve(mockProduct)
      }
      return Promise.resolve({})
    })

    render(<MalGirisiScreen />)

    // Scan barcode
    const scanInput = screen.getByPlaceholderText(
      "Barkod okutun veya ürün adı yazıp Enter'a basın..."
    )
    fireEvent.change(scanInput, { target: { value: '8690002222' } })
    fireEvent.submit(scanInput)

    await waitFor(() => {
      expect(screen.getByPlaceholderText('GG.AA.YY (İsteğe bağlı)')).toBeDefined()
    })

    const sktInput = screen.getByPlaceholderText('GG.AA.YY (İsteğe bağlı)')

    // Type invalid SKT: 31.02.26 (February 31st does not exist)
    fireEvent.change(sktInput, { target: { value: '31.02.26' } })

    // Verify red field / invalid status
    expect(sktInput.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Geçersiz SKT (GG.AA.YY)')).toBeDefined()

    // Press Enter or click Satıra Ekle
    fireEvent.keyDown(sktInput, { key: 'Enter' })

    // Should NOT have added to delivery list: active product row is still open
    expect(screen.queryByText('1 çeşit')).toBeNull()
    expect(screen.getByText('Miktar (ADET)')).toBeDefined()
  })
})
