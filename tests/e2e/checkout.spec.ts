import { test, expect, _electron } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

test.describe('E2E Checkout & Operations Lifecycle', () => {
  let tempUserData: string
  let tempBackupDir: string

  test.beforeEach(() => {
    tempUserData = fs.mkdtempSync(path.join(os.tmpdir(), 'esnaf-e2e-user-'))
    tempBackupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'esnaf-e2e-backup-'))
    fs.mkdirSync('docs/screenshots', { recursive: true })
  })

  test.afterEach(() => {
    try {
      if (fs.existsSync(tempUserData)) fs.rmSync(tempUserData, { recursive: true, force: true })
      if (fs.existsSync(tempBackupDir)) fs.rmSync(tempBackupDir, { recursive: true, force: true })
    } catch {}
  })

  test('complete supermarket flow: setup, open day, cash sale, veresiye debt, and gun sonu backup', async () => {
    const electronApp = await _electron.launch({
      args: ['.'],
      env: {
        ...process.env,
        ESNAF_USER_DATA: tempUserData,
        ESNAF_BACKUP_DIR: tempBackupDir
      }
    })

    const window = await electronApp.firstWindow()
    await window.waitForLoadState('domcontentloaded')

    // 1. Kurulum Sihirbazı
    await expect(window.locator('text=Esnaf İşi Kurulumu')).toBeVisible()
    await window.screenshot({ path: 'docs/screenshots/01-kurulum.png' })

    // Step 1: Dükkan Adı -> İleri
    await window.click('button:has-text("İleri")')

    // Step 2: Şifre Belirleme
    const pwInputs = window.locator('input[type="password"]')
    await pwInputs.nth(0).fill('123456')
    await pwInputs.nth(1).fill('123456')
    await window.click('button:has-text("Kurtarma Kodunu Üret")')

    // Check saved checkbox -> İleri
    await window.check('#confirmSaved')
    await window.click('button:has-text("İleri")')

    // Step 3: Kurulumu Tamamla (with demo data)
    await window.click('button:has-text("Esnaf İşi\'ni Başlat")')

    // 2. Güne Başla Dialog
    await expect(window.locator('text=Güne Başla').first()).toBeVisible({ timeout: 15000 })
    const floatInput = window.locator('input[placeholder="₺0,00"]')
    await floatInput.fill('100')
    await window.click('button:has-text("Günü Aç ve Satışa Başla")')

    // 3. Satış Ekranı - Barkod ile Nakit Satış
    await expect(window.locator('[role="tab"]:has-text("SATIŞ")')).toBeVisible()
    const scanInput = window.locator('input[placeholder*="Barkod"]')
    await scanInput.fill('869000000001') // Ekmek
    await scanInput.press('Enter')

    await expect(window.locator('text=Ekmek').first()).toBeVisible()
    await window.screenshot({ path: 'docs/screenshots/02-satis.png' })

    // F1 Nakit Ödeme
    await window.click('button:has-text("F1")')
    await expect(window.locator('text=Nakit Ödeme')).toBeVisible()

    // Verilen 100 TL (hızlı banknot)
    await window.click('button:has-text("₺100")')
    await expect(window.locator('text=₺90,00').first()).toBeVisible() // 100 - 10 = 90 para üstü
    await window.click('button:has-text("Satışı Tamamla")')

    // 4. Veresiye Satışı & Ödeme Alma
    await scanInput.fill('869000000001')
    await scanInput.press('Enter')
    await expect(window.locator('text=Ekmek').first()).toBeVisible()

    await window.click('button:has-text("F3")')
    await expect(window.locator('text=Veresiye ile Satış')).toBeVisible()
    await window.click('text=Ahmet Yılmaz')
    await window.click('button:has-text("Veresiye Satışı Onayla")')

    // Veresiye sekmesine git
    await window.click('[role="tab"]:has-text("VERESİYE")')
    await expect(window.locator('text=Ahmet Yılmaz').first()).toBeVisible()
    await window.locator('text=Ahmet Yılmaz').first().click()
    await window.screenshot({ path: 'docs/screenshots/03-veresiye.png' })

    // Ödeme Al
    await window.click('button:has-text("Ödeme Al")')
    const payInput = window.locator('input[placeholder="₺0,00"]')
    await payInput.fill('5')
    await window.click('button:has-text("Ödemeyi Kaydet")')

    // 5. Gün Sonu & Otomatik Yedek
    await window.click('[role="tab"]:has-text("GÜN SONU")')
    await expect(window.locator('text=1. Kasa Durumu')).toBeVisible()
    await window.screenshot({ path: 'docs/screenshots/04-gunsonu.png' })

    // Günü Kapat
    await window.click('button:has-text("Günü Kapat")')
    await window.click('button:has-text("Evet, Günü Kapat")')

    await expect(window.locator('text=Gün kapatıldı. Yedek alındı.').first()).toBeVisible()

    // Verify backup file exists in tempBackupDir
    const backupFolder = path.join(tempBackupDir, 'EsnafIsi Yedekler')
    expect(fs.existsSync(backupFolder)).toBe(true)
    const backupFiles = fs.readdirSync(backupFolder)
    expect(backupFiles.length).toBeGreaterThanOrEqual(1)
    expect(backupFiles[0]).toMatch(/^EsnafIsi_.*\.esnafyedek$/)

    await electronApp.close()
  })
})
