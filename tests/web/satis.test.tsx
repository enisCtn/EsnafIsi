// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { SatisScreen } from '../../src/renderer/screens/Satis'
import * as apiModule from '../../src/renderer/api'

// Mock the API module
vi.mock('../../src/renderer/api', () => ({
  api: vi.fn(),
  queryClient: {
    defaultOptions: {}
  }
}))

describe('Satis Screen web tests', () => {
  const mockApi = vi.mocked(apiModule.api)

  const sampleBread = {
    id: 1,
    name: 'Ekmek',
    searchName: 'ekmek',
    barcode: '8690001111',
    unit: 'ADET' as const,
    salePriceKurus: 1000,
    lastCostKurus: 600,
    minStockMilli: 0,
    isQuickKey: true,
    quickKeyOrder: 1,
    quickKeyColor: null,
    isActive: true,
    uncoveredMilli: 0,
    createdAt: new Date().toISOString()
  }

  const sampleMilk = {
    id: 2,
    name: 'Süt 1L',
    searchName: 'sut 1l',
    barcode: '8690002222',
    unit: 'ADET' as const,
    salePriceKurus: 3000,
    lastCostKurus: 2000,
    minStockMilli: 0,
    isQuickKey: false,
    quickKeyOrder: null,
    quickKeyColor: null,
    isActive: true,
    uncoveredMilli: 0,
    createdAt: new Date().toISOString()
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockApi.mockImplementation((method: string, path: string) => {
      if (path === '/api/cash/session') {
        return Promise.resolve({ id: 1, openedAt: new Date().toISOString() }) as any
      }
      if (path === '/api/products/quick-keys') {
        return Promise.resolve([sampleBread]) as any
      }
      if (path === '/api/products/barcode/8690001111') {
        return Promise.resolve(sampleBread) as any
      }
      if (path === '/api/products/barcode/8690002222') {
        return Promise.resolve(sampleMilk) as any
      }
      if (path === '/api/products/barcode/999999999') {
        const err: any = new Error('Ürün bulunamadı')
        err.code = 'URUN_BULUNAMADI'
        return Promise.reject(err)
      }
      if (path === '/api/customers') {
        return Promise.resolve([]) as any
      }
      return Promise.resolve({}) as any
    })
  })

  it('scanning the same barcode twice gives qty 2', async () => {
    render(<SatisScreen />)

    const input = screen.getByPlaceholderText('Barkod okutun veya ürün adı yazın...')

    // Scan first time
    fireEvent.change(input, { target: { value: '8690001111' } })
    fireEvent.submit(input)

    await waitFor(() => {
      expect(screen.getAllByText('Ekmek').length).toBeGreaterThanOrEqual(2)
      expect(screen.getByText('1 adet')).toBeDefined()
    })

    // Scan second time
    fireEvent.change(input, { target: { value: '8690001111' } })
    fireEvent.submit(input)

    await waitFor(() => {
      expect(screen.getByText('2 adet')).toBeDefined()
    })
  })

  it('unknown barcode opens the new-product dialog', async () => {
    render(<SatisScreen />)

    const input = screen.getByPlaceholderText('Barkod okutun veya ürün adı yazın...')
    fireEvent.change(input, { target: { value: '999999999' } })
    fireEvent.submit(input)

    await waitFor(() => {
      expect(screen.getByText('Bu barkod kayıtlı değil')).toBeDefined()
    })
  })

  it('the cash dialog shows change 10,00 for total 90 and given 100', async () => {
    render(<SatisScreen />)

    // Add milk (30 TL) x 3 = 90 TL
    const input = screen.getByPlaceholderText('Barkod okutun veya ürün adı yazın...')
    for (let i = 0; i < 3; i++) {
      fireEvent.change(input, { target: { value: '8690002222' } })
      fireEvent.submit(input)
    }

    await waitFor(() => {
      expect(screen.getByText('3 adet')).toBeDefined()
      expect(screen.getAllByText('₺90,00').length).toBeGreaterThanOrEqual(1)
    })

    // Open Nakit dialog
    const nakitBtn = screen.getByRole('button', { name: /Nakit/i })
    fireEvent.click(nakitBtn)

    expect(screen.getByText('Nakit Ödeme')).toBeDefined()

    // Type 100 in Alınan Tutar
    const receivedInput = screen.getByPlaceholderText('₺0,00')
    fireEvent.change(receivedInput, { target: { value: '100' } })

    // Para üstü should show ₺10,00
    await waitFor(() => {
      expect(screen.getAllByText('₺10,00').length).toBeGreaterThanOrEqual(2)
    })
  })

  it('split confirm is disabled until the remainder is 0', async () => {
    render(<SatisScreen />)

    // Add bread (10 TL = 1000 kuruş)
    const input = screen.getByPlaceholderText('Barkod okutun veya ürün adı yazın...')
    fireEvent.change(input, { target: { value: '8690001111' } })
    fireEvent.submit(input)

    await waitFor(() => {
      expect(screen.getAllByText('Ekmek').length).toBeGreaterThanOrEqual(2)
    })

    // Open Parçalı dialog
    const splitBtn = screen.getByRole('button', { name: /Parçalı/i })
    fireEvent.click(splitBtn)

    expect(screen.getByText('Parçalı Ödeme')).toBeDefined()

    const confirmBtn = screen.getByRole('button', { name: 'Satışı Tamamla' })
    expect((confirmBtn as HTMLButtonElement).disabled).toBe(true)

    // Enter partial 5 TL
    const inputs = screen.getAllByPlaceholderText('₺0,00')
    fireEvent.change(inputs[0], { target: { value: '5' } })

    // Still disabled because 5 TL remaining
    expect((confirmBtn as HTMLButtonElement).disabled).toBe(true)

    // Enter remaining 5 TL in second row
    fireEvent.change(inputs[1], { target: { value: '5' } })

    // Remainder is 0, so confirm button becomes enabled
    await waitFor(() => {
      expect((confirmBtn as HTMLButtonElement).disabled).toBe(false)
    })
  })

  it('the keydown focus guard forwards digits to the scan field', () => {
    render(<SatisScreen />)

    const scanInput = screen.getByPlaceholderText('Barkod okutun veya ürün adı yazın...') as HTMLInputElement

    // Ensure focus is outside input (e.g. on body)
    scanInput.blur()
    expect(document.activeElement).not.toBe(scanInput)

    // Type '8' globally
    fireEvent.keyDown(window, { key: '8' })

    // Scan input should receive focus and have the digit
    expect(document.activeElement).toBe(scanInput)
    expect(scanInput.value).toContain('8')
  })
})
