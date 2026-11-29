import React, { useState, useEffect } from 'react'
import { api } from '../../api'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { Toast } from '../../ui/Toast'
import {
  IconSliders,
  IconSettings,
  IconUsb,
  IconShield,
  IconTrash,
  IconCheck
} from '../../ui/icons'
import { formatDateTR } from '../../../shared/dates'
import {
  PREFERENCE_DEFINITIONS,
  resolvePreferences,
  DEFAULT_PREFERENCES,
  type PreferenceKeyMap
} from '../../../shared/preferences'

interface Drive {
  letter: string
  label: string
  serial: string
}

interface BackupPreview {
  sales: number
  customers: number
  products: number
  lastSaleAt?: string
}

export const AyarlarScreen: React.FC<{ onGlobalDataChange?: () => void }> = ({
  onGlobalDataChange
}) => {
  const [shopName, setShopName] = useState('')
  const [expiryWarnDays, setExpiryWarnDays] = useState(7)
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null)
  const [lastUsbBackupAt, setLastUsbBackupAt] = useState<string | null>(null)
  const [usbVolumeSerial, setUsbVolumeSerial] = useState<string | null>(null)
  const [usbLabel, setUsbLabel] = useState<string | null>(null)
  const [demoDataSeeded, setDemoDataSeeded] = useState<boolean>(false)
  const [prefs, setPrefs] = useState<PreferenceKeyMap>(DEFAULT_PREFERENCES)

  // Dialogs
  const [isUsbPickerOpen, setIsUsbPickerOpen] = useState(false)
  const [availableDrives, setAvailableDrives] = useState<Drive[]>([])

  const [isRestoreOpen, setIsRestoreOpen] = useState(false)
  const [restoreFilePath, setRestoreFilePath] = useState<string | null>(null)
  const [restoreSecretType, setRestoreSecretType] = useState<'PASSWORD' | 'RECOVERY'>('PASSWORD')
  const [restoreSecretValue, setRestoreSecretValue] = useState('')
  const [restorePreview, setRestorePreview] = useState<BackupPreview | null>(null)
  const [restoreError, setRestoreError] = useState<string | null>(null)

  const [isPasswordChangeOpen, setIsPasswordChangeOpen] = useState(false)
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [pwChangeError, setPwChangeError] = useState<string | null>(null)

  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const loadSettings = async () => {
    try {
      const s = await api<Record<string, any>>('GET', '/api/settings')
      setShopName(s.shopName || '')
      setExpiryWarnDays(s.expiryWarnDays ?? 7)
      setLastBackupAt(s.lastBackupAt || null)
      setLastUsbBackupAt(s.lastUsbBackupAt || null)
      setUsbVolumeSerial(s.usbVolumeSerial || null)
      setUsbLabel(s.usbLabel || null)
      setDemoDataSeeded(!!s.demoDataSeeded)
      setPrefs(resolvePreferences(s))
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadSettings()
  }, [])

  const handleSaveGeneral = async () => {
    const cleanDays = Math.floor(Number(expiryWarnDays))
    if (!Number.isFinite(cleanDays) || cleanDays < 1 || cleanDays > 90) {
      setToastMessage('SKT uyarı eşiği 1 ile 90 gün arasında olmalıdır')
      return
    }
    try {
      setIsSaving(true)
      await api('PUT', '/api/settings', {
        shopName: shopName.trim(),
        expiryWarnDays: cleanDays
      })
      setToastMessage('Genel ayarlar kaydedildi')
      await loadSettings()
      onGlobalDataChange?.()
    } catch (err: any) {
      alert(err.message || 'Ayarlar kaydedilemedi')
    } finally {
      setIsSaving(false)
    }
  }

  const handleTogglePreference = async (key: keyof PreferenceKeyMap) => {
    const nextValue = !prefs[key]
    setPrefs((prev) => ({ ...prev, [key]: nextValue }))
    try {
      await api('PUT', '/api/settings', { [key]: nextValue })
      setToastMessage('Tercih güncellendi')
      onGlobalDataChange?.()
    } catch {
      // revert on error
      setPrefs((prev) => ({ ...prev, [key]: !nextValue }))
    }
  }

  const handleManualBackup = async () => {
    try {
      if ((window as any).esnaf?.backup?.run) {
        const res = await (window as any).esnaf.backup.run('manuel')
        setToastMessage(
          res.usbStatus === 'OK'
            ? 'Yedekleme tamamlandı (Yerel + USB)'
            : 'Yerel yedek alındı'
        )
      } else {
        setToastMessage('Yedekleme simüle edildi')
      }
      await loadSettings()
    } catch (err: any) {
      alert(err.message || 'Yedekleme başarısız')
    }
  }

  const openUsbPicker = async () => {
    try {
      if ((window as any).esnaf?.backup?.listDrives) {
        const list = await (window as any).esnaf.backup.listDrives()
        setAvailableDrives(list || [])
      } else {
        setAvailableDrives([])
      }
      setIsUsbPickerOpen(true)
    } catch {
      setAvailableDrives([])
      setIsUsbPickerOpen(true)
    }
  }

  const handleSelectUsb = async (drive: Drive) => {
    try {
      if ((window as any).esnaf?.backup?.chooseUsb) {
        await (window as any).esnaf.backup.chooseUsb(drive.serial, drive.label)
      } else {
        await api('PUT', '/api/settings', {
          usbVolumeSerial: drive.serial,
          usbLabel: drive.label
        })
      }
      setIsUsbPickerOpen(false)
      setToastMessage(`USB seçildi: ${drive.label || drive.letter}`)
      await loadSettings()
    } catch (err: any) {
      alert(err.message || 'USB seçilemedi')
    }
  }

  const handleStartRestorePick = async () => {
    if (!(window as any).esnaf?.backup?.restorePick) {
      setToastMessage('Yedekten geri yükleme yalnızca masaüstü (Electron) uygulamasında kullanılabilir.')
      return
    }
    try {
      const picked = await (window as any).esnaf.backup.restorePick()
      if (!picked) return
      setRestoreFilePath(picked)
      setRestoreSecretValue('')
      setRestorePreview(null)
      setRestoreError(null)
      setIsRestoreOpen(true)
    } catch (err: any) {
      alert(err.message || 'Dosya seçilemedi')
    }
  }

  const handlePreviewRestore = async () => {
    if (!restoreFilePath || !restoreSecretValue.trim()) return
    setRestoreError(null)

    try {
      const secret =
        restoreSecretType === 'PASSWORD'
          ? { password: restoreSecretValue.trim() }
          : { recoveryCode: restoreSecretValue.trim() }

      const res = await (window as any).esnaf.backup.restoreDecrypt(restoreFilePath, secret)
      setRestorePreview(res.preview)
    } catch (err: any) {
      setRestoreError(err.message || 'Yedek açılamadı. Şifre veya dosya hatalı.')
    }
  }

  const handleConfirmRestore = async () => {
    if (!restoreFilePath || !restoreSecretValue.trim()) return

    try {
      const secret =
        restoreSecretType === 'PASSWORD'
          ? { password: restoreSecretValue.trim() }
          : { recoveryCode: restoreSecretValue.trim() }

      await (window as any).esnaf.backup.restoreConfirm(restoreFilePath, secret)
      setIsRestoreOpen(false)
      setToastMessage('Veritabanı başarıyla geri yüklendi')
    } catch (err: any) {
      alert(err.message || 'Geri yükleme başarısız')
    }
  }

  const handleChangePassword = async () => {
    if (!(window as any).esnaf?.backup?.changePassword) {
      setPwChangeError('Yedek şifresi değiştirme yalnızca masaüstü (Electron) uygulamasında kullanılabilir.')
      return
    }
    if (newPassword.length < 6) {
      setPwChangeError('Yeni şifre en az 6 karakter olmalıdır.')
      return
    }
    if (newPassword !== confirmNewPassword) {
      setPwChangeError('Yeni şifreler eşleşmiyor.')
      return
    }

    try {
      await (window as any).esnaf.backup.changePassword(oldPassword, newPassword)
      setIsPasswordChangeOpen(false)
      setOldPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      setPwChangeError(null)
      setToastMessage('Yedek şifresi değiştirildi')
    } catch (err: any) {
      setPwChangeError(err.message || 'Şifre değiştirilemedi. Eski şifreyi kontrol edin.')
    }
  }

  const handleDeleteDemo = async () => {
    if (!confirm('Örnek ürünler ve müşteriler silinsin mi?')) return

    try {
      await api('POST', '/api/settings/delete-demo')
      setToastMessage('Örnek veriler başarıyla silindi')
      await loadSettings()
      onGlobalDataChange?.()
    } catch (err: any) {
      alert(err.message || 'Örnek veriler silinemedi.')
    }
  }

  // Days since last backups
  const isUsbOld = (() => {
    if (!lastUsbBackupAt) return true
    const diffDays = (Date.now() - new Date(lastUsbBackupAt).getTime()) / (1000 * 60 * 60 * 24)
    return diffDays > 7
  })()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto', padding: 32 }}>
      <h2 style={{ fontSize: 28, margin: '0 0 24px 0', display: 'flex', alignItems: 'center', gap: 10 }}>
        <IconSettings size={28} />
        <span>Sistem, Modül ve Yedekleme Ayarları</span>
      </h2>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, maxWidth: 1180 }}>
        {/* Full-Width Modular Config Panel: Özellik ve Çalışma Tercihleri */}
        <div
          style={{
            gridColumn: '1 / -1',
            background: 'var(--surface)',
            padding: 24,
            borderRadius: 'var(--radius)',
            border: '2px solid var(--line)',
            boxShadow: 'var(--shadow-sm)',
            display: 'flex',
            flexDirection: 'column',
            gap: 16
          }}
        >
          <div style={{ borderBottom: '2px solid var(--line)', paddingBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 21, display: 'flex', alignItems: 'center', gap: 10 }}>
              <IconSliders size={22} />
              <span>Özellik ve Çalışma Tercihleri (Modül Yapılandırması)</span>
            </h3>
            <div style={{ fontSize: 15, color: 'var(--muted)', marginTop: 4 }}>
              Dükkanınızın çalışma şekline göre istediğiniz özellikleri tek tıkla açıp kapatabilirsiniz.
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {PREFERENCE_DEFINITIONS.map((def) => {
              const isEnabled = prefs[def.key]
              return (
                <div
                  key={def.key}
                  onClick={() => handleTogglePreference(def.key)}
                  data-testid={`pref-toggle-${def.key}`}
                  style={{
                    padding: '14px 18px',
                    borderRadius: 'var(--radius)',
                    border: `2px solid ${isEnabled ? 'var(--green)' : 'var(--line)'}`,
                    backgroundColor: isEnabled ? 'var(--surface)' : 'var(--bg)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 16,
                    cursor: 'pointer',
                    transition: 'border-color 0.1s, background-color 0.1s'
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: 'var(--blue)',
                        textTransform: 'uppercase',
                        letterSpacing: 0.4,
                        marginBottom: 2
                      }}
                    >
                      {def.categoryLabel}
                    </div>
                    <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--ink)' }}>
                      {def.title}
                    </div>
                    <div style={{ fontSize: 14, color: 'var(--muted)', marginTop: 3, lineHeight: 1.35 }}>
                      {def.description}
                    </div>
                  </div>

                  {/* High-Contrast Pill Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isEnabled}
                    onClick={(e) => {
                      e.stopPropagation()
                      handleTogglePreference(def.key)
                    }}
                    style={{
                      minWidth: 92,
                      height: 40,
                      padding: '0 12px',
                      borderRadius: 20,
                      border: `2px solid ${isEnabled ? 'var(--green)' : 'var(--line-strong)'}`,
                      backgroundColor: isEnabled ? 'var(--green)' : '#E5E2DA',
                      color: isEnabled ? '#FFFFFF' : 'var(--muted)',
                      fontWeight: 700,
                      fontSize: 14,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      flexShrink: 0
                    }}
                  >
                    {isEnabled ? (
                      <>
                        <IconCheck size={16} />
                        <span>AÇIK</span>
                      </>
                    ) : (
                      <span>KAPALI</span>
                    )}
                  </button>
                </div>
              )
            })}
          </div>
        </div>

        {/* Card 1: Dükkan & Genel Ayarlar */}
        <div
          style={{
            background: 'var(--surface)',
            padding: 24,
            borderRadius: 'var(--radius)',
            border: '2px solid var(--line)',
            boxShadow: 'var(--shadow-sm)',
            display: 'flex',
            flexDirection: 'column',
            gap: 16
          }}
        >
          <h3 style={{ margin: 0, fontSize: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconSettings size={20} />
            <span>Dükkan & SKT Eşiği</span>
          </h3>

          <div>
            <label style={{ display: 'block', fontSize: 15, color: 'var(--muted)', marginBottom: 6 }}>
              Dükkan Adı
            </label>
            <input
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              style={{
                height: 48,
                padding: '0 12px',
                fontSize: 16,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                width: '100%',
                outline: 'none'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 15, color: 'var(--muted)', marginBottom: 6 }}>
              SKT Uyarı Eşiği (Gün)
            </label>
            <input
              type="number"
              min={1}
              max={90}
              value={expiryWarnDays}
              onChange={(e) => setExpiryWarnDays(Number(e.target.value))}
              style={{
                height: 48,
                padding: '0 12px',
                fontSize: 16,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                width: '100%',
                outline: 'none'
              }}
            />
            <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
              Son kullanma tarihine belirtilen gün kadar kalan ürünler için uyarı verilir.
            </div>
          </div>

          <Button
            variant="primary"
            icon={<IconCheck size={18} />}
            onClick={handleSaveGeneral}
            disabled={isSaving}
            style={{ height: 48, minHeight: 48, marginTop: 8 }}
          >
            {isSaving ? 'Kaydediliyor...' : 'Genel Ayarları Kaydet'}
          </Button>
        </div>

        {/* Card 2: Yedekleme ve Kurtarma */}
        <div
          style={{
            background: 'var(--surface)',
            padding: 24,
            borderRadius: 'var(--radius)',
            border: '2px solid var(--line)',
            boxShadow: 'var(--shadow-sm)',
            display: 'flex',
            flexDirection: 'column',
            gap: 16
          }}
        >
          <h3 style={{ margin: 0, fontSize: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconUsb size={20} />
            <span>Veri Yedekleme & USB</span>
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 15 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Son Yerel Yedek:</span>
              <strong>{lastBackupAt ? formatDateTR(lastBackupAt) : 'Henüz alınmadı'}</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Son USB Yedeği:</span>
              <strong style={{ color: isUsbOld ? 'var(--red)' : 'var(--green)' }}>
                {lastUsbBackupAt ? formatDateTR(lastUsbBackupAt) : 'Henüz alınmadı'}
              </strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Kayıtlı USB Bellek:</span>
              <strong>{usbLabel ? `${usbLabel} (${usbVolumeSerial})` : 'Seçilmedi'}</strong>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            <Button
              variant="green"
              icon={<IconShield size={18} />}
              onClick={handleManualBackup}
              style={{ flex: 1, height: 44, minHeight: 44, fontSize: 15 }}
            >
              Şimdi Yedekle
            </Button>
            <Button
              variant="plain"
              icon={<IconUsb size={18} />}
              onClick={openUsbPicker}
              style={{ flex: 1, height: 44, minHeight: 44, fontSize: 15 }}
            >
              USB Seç
            </Button>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <Button
              variant="plain"
              onClick={handleStartRestorePick}
              style={{ flex: 1, minHeight: 44, height: 'auto', padding: '8px 12px', fontSize: 15, lineHeight: 1.25 }}
            >
              Yedekten Geri Yükle
            </Button>
            <Button
              variant="plain"
              onClick={() => {
                setPwChangeError(null)
                setIsPasswordChangeOpen(true)
              }}
              style={{ flex: 1, minHeight: 44, height: 'auto', padding: '8px 12px', fontSize: 15, lineHeight: 1.25 }}
            >
              Yedek Şifresini Değiştir
            </Button>
          </div>
        </div>

        {/* Card 3: Örnek Veri Yönetimi */}
        {demoDataSeeded && (
          <div
            style={{
              background: 'var(--surface)',
              padding: 24,
              borderRadius: 'var(--radius)',
              border: '2px solid var(--amber-solid)',
              boxShadow: 'var(--shadow-sm)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}
          >
            <h3 style={{ margin: 0, fontSize: 20, color: 'var(--amber)' }}>Örnek Veri Yönetimi</h3>
            <p style={{ fontSize: 15, margin: 0, color: 'var(--muted)' }}>
              Kurulum sırasında yüklenen örnek ürün ve müşterileri dilediğiniz zaman tek tıkla silebilirsiniz. (Gerçek satış yapılmışsa sistem silmeyi engeller).
            </p>
            <Button
              variant="red"
              icon={<IconTrash size={18} />}
              onClick={handleDeleteDemo}
              style={{ height: 48, minHeight: 48, fontSize: 16, marginTop: 8 }}
            >
              Örnek Verileri Sil
            </Button>
          </div>
        )}

        {/* Full-Width Legal Disclaimer & Copyright Card */}
        <div
          style={{
            gridColumn: '1 / -1',
            background: 'var(--bg)',
            padding: '18px 24px',
            borderRadius: 'var(--radius)',
            border: '2px solid var(--line)',
            color: 'var(--muted)',
            fontSize: 13,
            lineHeight: 1.5
          }}
        >
          <div style={{ fontWeight: 700, color: 'var(--ink)', fontSize: 14, marginBottom: 4 }}>
            Yasal Uyarı, Telif Hakkı ve Sorumluluk Reddi Beyanı (Portföy & Teknik Gösterim Sürümü)
          </div>
          <div>
            Bu yazılım yalnızca yazılım mimarisi gösterimi ve portföy sunumu amacıyla geliştirilmiş bir prototiptir; ticari kullanım için lisanslanmamıştır ve GİB onaylı resmi bir Ödeme Kaydedici Cihaz (ÖKC / Yazar Kasa) veya resmi muhasebe sistemi <strong>değildir</strong>. Yazılım hiçbir garanti verilmeksizin <strong>&ldquo;OLDUĞU GİBİ&rdquo; (AS-IS)</strong> sunulmaktadır; geliştirici kasa, veresiye, stok hesaplamaları veya veri kaybı dahil hiçbir maddi/ticari zarardan sorumlu tutulamaz. Arayüzdeki tüm SVG ikonlar özgün olarak tasarlanmış olup örnek veriler tamamen kurgusaldır. © 2026 Tüm Hakları Saklıdır.
          </div>
        </div>
      </div>

      {/* USB Seçim Modal */}
      <Dialog
        isOpen={isUsbPickerOpen}
        onClose={() => setIsUsbPickerOpen(false)}
        title="Yedekleme İçin USB Bellek Seçin"
        maxWidth={480}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {availableDrives.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', color: 'var(--muted)' }}>
              Bilgisayara takılı USB bellek bulunamadı. Lütfen bir USB bellek takıp tekrar deneyin.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {availableDrives.map((d) => (
                <div
                  key={d.serial}
                  onClick={() => handleSelectUsb(d)}
                  style={{
                    padding: '12px 16px',
                    border: '2px solid var(--line)',
                    borderRadius: 'var(--radius)',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <strong style={{ fontSize: 16 }}>{d.letter} - {d.label || 'İsimsiz Sürücü'}</strong>
                    <div style={{ fontSize: 13, color: 'var(--muted)' }}>Seri No: {d.serial}</div>
                  </div>
                  <Button variant="green" style={{ height: 36, minHeight: 36, padding: '0 16px', fontSize: 14 }}>
                    Seç
                  </Button>
                </div>
              ))}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
            <Button variant="plain" onClick={() => setIsUsbPickerOpen(false)}>
              Kapat
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Geri Yükleme Modal */}
      <Dialog
        isOpen={isRestoreOpen}
        onClose={() => setIsRestoreOpen(false)}
        title="Yedekten Geri Yükle"
        maxWidth={560}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 14, color: 'var(--muted)' }}>
            Seçilen dosya: <strong>{restoreFilePath}</strong>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <Button
              variant={restoreSecretType === 'PASSWORD' ? 'primary' : 'plain'}
              onClick={() => setRestoreSecretType('PASSWORD')}
              style={{ flex: 1, height: 40 }}
            >
              Yedek Şifresi
            </Button>
            <Button
              variant={restoreSecretType === 'RECOVERY' ? 'primary' : 'plain'}
              onClick={() => setRestoreSecretType('RECOVERY')}
              style={{ flex: 1, height: 40 }}
            >
              Kurtarma Kodu
            </Button>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 14, color: 'var(--muted)', marginBottom: 4 }}>
              {restoreSecretType === 'PASSWORD' ? 'Şifre' : 'Kurtarma Kodu (XXXX-XXXX-...)'}
            </label>
            <input
              autoFocus
              type={restoreSecretType === 'PASSWORD' ? 'password' : 'text'}
              value={restoreSecretValue}
              onChange={(e) => setRestoreSecretValue(e.target.value)}
              style={{
                height: 48,
                padding: '0 12px',
                fontSize: 16,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                width: '100%',
                outline: 'none'
              }}
            />
          </div>

          {!restorePreview && (
            <Button
              variant="primary"
              onClick={handlePreviewRestore}
              disabled={!restoreSecretValue.trim()}
              style={{ height: 48 }}
            >
              Dosyayı Çöz ve Önizle
            </Button>
          )}

          {restoreError && (
            <div style={{ color: 'var(--red)', fontSize: 14, fontWeight: 600 }}>{restoreError}</div>
          )}

          {restorePreview && (
            <div
              style={{
                padding: 16,
                background: 'var(--bg)',
                borderRadius: 'var(--radius)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                fontSize: 15
              }}
            >
              <div style={{ fontWeight: 700, color: 'var(--green)', fontSize: 16, display: 'flex', alignItems: 'center', gap: 6 }}>
                <IconCheck size={18} />
                <span>Yedek Doğrulandı</span>
              </div>
              <div>Toplam Satış Sayısı: <strong>{restorePreview.sales}</strong></div>
              <div>Kayıtlı Müşteri: <strong>{restorePreview.customers}</strong></div>
              <div>Kayıtlı Ürün: <strong>{restorePreview.products}</strong></div>
              {restorePreview.lastSaleAt && (
                <div>Son Satış Tarihi: <strong>{formatDateTR(restorePreview.lastSaleAt)}</strong></div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            <Button variant="plain" onClick={() => setIsRestoreOpen(false)}>
              İptal
            </Button>
            {restorePreview && (
              <Button variant="red" onClick={handleConfirmRestore}>
                Mevcut Veritabanının Üzerine Yaz ve Yükle
              </Button>
            )}
          </div>
        </div>
      </Dialog>

      {/* Şifre Değiştir Modal */}
      <Dialog
        isOpen={isPasswordChangeOpen}
        onClose={() => setIsPasswordChangeOpen(false)}
        title="Yedek Şifresini Değiştir"
        maxWidth={440}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 14, color: 'var(--muted)', marginBottom: 4 }}>
              Eski Şifreniz
            </label>
            <input
              type="password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              style={{
                height: 48,
                padding: '0 12px',
                fontSize: 16,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                width: '100%',
                outline: 'none'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 14, color: 'var(--muted)', marginBottom: 4 }}>
              Yeni Şifre (En az 6 karakter)
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              style={{
                height: 48,
                padding: '0 12px',
                fontSize: 16,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                width: '100%',
                outline: 'none'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 14, color: 'var(--muted)', marginBottom: 4 }}>
              Yeni Şifre Tekrarı
            </label>
            <input
              type="password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              style={{
                height: 48,
                padding: '0 12px',
                fontSize: 16,
                borderRadius: 'var(--radius)',
                border: '2px solid var(--line)',
                width: '100%',
                outline: 'none'
              }}
            />
          </div>

          {pwChangeError && (
            <div style={{ color: 'var(--red)', fontSize: 14, fontWeight: 600 }}>{pwChangeError}</div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
            <Button variant="plain" onClick={() => setIsPasswordChangeOpen(false)}>
              Vazgeç
            </Button>
            <Button variant="primary" onClick={handleChangePassword}>
              Şifreyi Güncelle
            </Button>
          </div>
        </div>
      </Dialog>

      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}
    </div>
  )
}
