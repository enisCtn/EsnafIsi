// @vitest-environment jsdom
import React, { useState } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MoneyInput } from '../../src/renderer/ui/MoneyInput'
import { Dialog } from '../../src/renderer/ui/Dialog'
import { TabBar } from '../../src/renderer/ui/TabBar'
import { resolvePreferences, PREFERENCE_DEFINITIONS } from '../../src/shared/preferences'

describe('UI component suite', () => {
  it('MoneyInput accepts "12,50" and calls onChange(1250)', () => {
    const handleChange = vi.fn()
    render(<MoneyInput onChange={handleChange} placeholder="Tutar" />)

    const input = screen.getByPlaceholderText('Tutar') as HTMLInputElement
    fireEvent.change(input, { target: { value: '12,50' } })

    expect(handleChange).toHaveBeenCalledWith(1250)
  })

  it('Dialog returns focus to the opener on Esc', () => {
    const TestComponent = () => {
      const [isOpen, setIsOpen] = useState(false)
      return (
        <div>
          <button id="opener-btn" onClick={() => setIsOpen(true)}>
            Diyaloğu Aç
          </button>
          <Dialog
            isOpen={isOpen}
            onClose={() => setIsOpen(false)}
            title="Test Diyalog"
          >
            <p>Diyalog İçeriği</p>
          </Dialog>
        </div>
      )
    }

    render(<TestComponent />)

    const openerBtn = screen.getByRole('button', { name: 'Diyaloğu Aç' })
    openerBtn.focus()
    expect(document.activeElement).toBe(openerBtn)

    // Open dialog
    fireEvent.click(openerBtn)
    expect(screen.getByRole('dialog')).toBeDefined()

    // Press Esc
    fireEvent.keyDown(window, { key: 'Escape' })

    // Dialog should close and focus returns to opener
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(openerBtn)
  })

  it('TabBar shows the badge count for alerts', () => {
    const handleSelect = vi.fn()
    const { rerender } = render(
      <TabBar
        activeTab="SATIS"
        onSelectTab={handleSelect}
        stockAlerts={{ expiredCount: 2, outOfStockCount: 1, warningCount: 5 }}
      />
    )

    // Red count is 2 + 1 = 3
    const badge = screen.getByTestId('tab-badge')
    expect(badge).toBeDefined()
    expect(badge.textContent).toContain('3')

    // Warning only: expired 0, outOfStock 0, warning 4 -> amber badge
    rerender(
      <TabBar
        activeTab="SATIS"
        onSelectTab={handleSelect}
        stockAlerts={{ expiredCount: 0, outOfStockCount: 0, warningCount: 4 }}
      />
    )
    const amberBadge = screen.getByTestId('tab-badge')
    expect(amberBadge.textContent).toContain('4')
  })

  it('resolvePreferences returns defaults and overrides configured toggles', () => {
    const defaults = resolvePreferences({})
    expect(defaults.askMorningFloat).toBe(true)
    expect(defaults.askEveningCashCount).toBe(true)
    expect(defaults.enableExpiryTracking).toBe(true)
    expect(defaults.showQuickKeys).toBe(true)
    expect(defaults.enableVeresiyeLimitWarning).toBe(true)
    expect(PREFERENCE_DEFINITIONS.length).toBeGreaterThanOrEqual(5)

    const custom = resolvePreferences({
      askMorningFloat: false,
      showQuickKeys: false
    })
    expect(custom.askMorningFloat).toBe(false)
    expect(custom.showQuickKeys).toBe(false)
    expect(custom.enableExpiryTracking).toBe(true)
  })
})
