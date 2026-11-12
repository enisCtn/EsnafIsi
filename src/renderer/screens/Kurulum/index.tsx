import React, { useState, useEffect } from 'react'
import { Button } from '../../ui/Button'
import { IconPrint, IconShield } from '../../ui/icons'
import { api } from '../../api'

interface Drive {
  letter: string
  label: string
  serial: string
}

export const KurulumScreen: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1)

  // Step 1: Dükkan Adı
  const [shopName, setShopName] = useState('Benim Marketim')

  // Step 2: Şifre & Kurtarma Kodu
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null)
  const [hasSavedRecoveryCode, setHasSavedRecoveryCode] = useState(false)

  // Step 3: USB & Örnek Veri
  const [drives, setDrives] = useState<Drive[]>([])
  const [selectedDriveSerial, setSelectedDriveSerial] = useState<string>('')
  const [seedDemo, setSeedDemo] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (step === 3 && (window as any).esnaf?.backup?.listDrives) {
      ;(window as any).esnaf.backup.listDrives().then((list: Drive[]) => {
        setDrives(list || [])
      }).catch(() => {})
    }
  }, [step])

  const handleStep1Next = () => {
    if (!shopName.trim()) return
    setStep(2)
  }

  const handleGenerateRecovery = async () => {
    if (password.length < 6) {
      setPasswordError('Şifre en az 6 karakter olmalıdır.')
      return
    }
    if (password !== confirmPassword) {
      setPasswordError('Şifreler birbiriyle eşleşmiyor.')
      return
    }

    setPasswordError(null)

    try {
      if ((window as any).esnaf?.setup?.init) {
        const res = await (window as any).esnaf.setup.init(password, shopName)
        setRecoveryCode(res.recoveryCode)
      } else {
        // Fallback for web preview
        setRecoveryCode('ABCD-EFGH-JKMN-PQRS-TUVW-XYZ0')
      }
    } catch (err: any) {
      setPasswordError(err.message || 'Kurulum başlatılamadı.')
    }
  }

  const handleStep2Next = () => {
    if (!hasSavedRecoveryCode) return
    setStep(3)
  }

  const handleFinishSetup = async () => {
    setIsSubmitting(true)
    try {
      // 1. If USB chosen, save USB setting
      if (selectedDriveSerial && (window as any).esnaf?.backup?.chooseUsb) {
        const drive = drives.find((d) => d.serial === selectedDriveSerial)
        if (drive) {
          await (window as any).esnaf.backup.chooseUsb(drive.serial, drive.label)
        }
      }

      // 2. Seed demo data if checked
      if (seedDemo) {
        try {
          await api('POST', '/api/settings/seed-demo')
        } catch {}
      }

      // 3. Mark setup done in server settings
      await api('PUT', '/api/settings', {
        shopName: shopName.trim(),
        setupDone: true
      })

      onComplete()
    } catch (err: any) {
      alert(err.message || 'Kurulum tamamlanamadı.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: 'var(--bg)',
        padding: 24
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 620,
          background: 'var(--surface)',
          padding: 40,
          borderRadius: 'var(--radius)',
          border: '2px solid var(--line)',
          boxShadow: '0 8px 24px rgba(0,0,0,.08)'
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <h1 style={{ fontSize: 32, margin: '0 0 8px 0' }}>Esnaf İşi Kurulumu</h1>
          <div style={{ fontSize: 16, color: 'var(--muted)' }}>
            Adım {step} / 3: {step === 1 ? 'Dükkan Bilgisi' : step === 2 ? 'Yedek Şifresi & Kurtarma' : 'Yedekleme & Başlangıç'}
          </div>
        </div>

        {/* Step 1: Dükkan Adı */}
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <label style={{ display: 'block', fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
                Dükkanınızın Adı
              </label>
              <input
                autoFocus
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="Örn: Bereket Bakkaliyesi"
                style={{
                  width: '100%',
                  height: 56,
                  padding: '0 16px',
                  fontSize: 20,
                  borderRadius: 'var(--radius)',
                  border: '2px solid var(--line)',
                  outline: 'none'
                }}
              />
              <div style={{ fontSize: 14, color: 'var(--muted)', marginTop: 6 }}>
                Fişlerde ve raporlarda dükkanınızın bu adı kullanılacaktır.
              </div>
            </div>

            <Button
              variant="primary"
              onClick={handleStep1Next}
              disabled={!shopName.trim()}
              style={{ minHeight: 56, height: 56, fontSize: 18, marginTop: 12 }}
            >
              İleri
            </Button>
          </div>
        )}

        {/* Step 2: Şifre ve Kurtarma Kodu */}
        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {!recoveryCode ? (
              <>
                <div>
                  <label style={{ display: 'block', fontSize: 15, fontWeight: 600, marginBottom: 6 }}>
                    Yedek Şifresi Belirleyin (En az 6 karakter) *
                  </label>
                  <input
                    autoFocus
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Şifreniz"
                    style={{
                      width: '100%',
                      height: 52,
                      padding: '0 16px',
                      fontSize: 18,
                      borderRadius: 'var(--radius)',
                      border: '2px solid var(--line)',
                      outline: 'none'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 15, fontWeight: 600, marginBottom: 6 }}>
                    Şifreyi Tekrar Girin *
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Şifre tekrarı"
                    style={{
                      width: '100%',
                      height: 52,
                      padding: '0 16px',
                      fontSize: 18,
                      borderRadius: 'var(--radius)',
                      border: '2px solid var(--line)',
                      outline: 'none'
                    }}
                  />
                </div>

                {passwordError && (
                  <div style={{ color: 'var(--red)', fontSize: 14, fontWeight: 600 }}>{passwordError}</div>
                )}

                <Button
                  variant="primary"
                  onClick={handleGenerateRecovery}
                  style={{ minHeight: 52, height: 52, fontSize: 18, marginTop: 8 }}
                >
                  Kurtarma Kodunu Üret
                </Button>
              </>
            ) : (
              <>
                <div
                  style={{
                    padding: 20,
                    background: 'var(--bg)',
                    borderRadius: 'var(--radius)',
                    textAlign: 'center',
                    border: '2px dashed var(--line)'
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--muted)', marginBottom: 8 }}>
                    KURTARMA KODUNUZ (ŞİFRENİZİ UNUTURSANIZ TEK ÇIKIŞ YOLU)
                  </div>
                  <div
                    style={{
                      fontSize: 26,
                      fontWeight: 700,
                      letterSpacing: 2,
                      fontFamily: 'monospace',
                      color: 'var(--ink)',
                      userSelect: 'all'
                    }}
                  >
                    {recoveryCode}
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <Button
                      variant="plain"
                      icon={<IconPrint size={18} />}
                      onClick={() => window.print()}
                      style={{ height: 40, minHeight: 40, padding: '0 20px', fontSize: 14 }}
                    >
                      Bu Sayfayı Yazdır
                    </Button>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
                  <input
                    type="checkbox"
                    id="confirmSaved"
                    checked={hasSavedRecoveryCode}
                    onChange={(e) => setHasSavedRecoveryCode(e.target.checked)}
                    style={{ width: 22, height: 22, cursor: 'pointer' }}
                  />
                  <label htmlFor="confirmSaved" style={{ fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>
                    Kurtarma kodunu yazdım ve güvenli bir yere sakladım.
                  </label>
                </div>

                <Button
                  variant="green"
                  onClick={handleStep2Next}
                  disabled={!hasSavedRecoveryCode}
                  style={{ minHeight: 52, height: 52, fontSize: 18, marginTop: 12 }}
                >
                  İleri
                </Button>
              </>
            )}
          </div>
        )}

        {/* Step 3: USB ve Örnek Veri */}
        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div>
              <label style={{ display: 'block', fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
                Otomatik USB Yedekleme (İsteğe Bağlı)
              </label>
              {drives.length === 0 ? (
                <div style={{ padding: 14, background: 'var(--bg)', borderRadius: 'var(--radius)', color: 'var(--muted)', fontSize: 15 }}>
                  Bilgisayara takılı USB bellek bulunamadı. Daha sonra Ayarlar menüsünden dilediğiniz zaman USB seçebilirsiniz.
                </div>
              ) : (
                <select
                  value={selectedDriveSerial}
                  onChange={(e) => setSelectedDriveSerial(e.target.value)}
                  style={{
                    width: '100%',
                    height: 52,
                    padding: '0 16px',
                    fontSize: 16,
                    borderRadius: 'var(--radius)',
                    border: '2px solid var(--line)',
                    outline: 'none'
                  }}
                >
                  <option value="">Şimdilik Geç (USB Seçme)</option>
                  {drives.map((d) => (
                    <option key={d.serial} value={d.serial}>
                      {d.letter} - {d.label || 'İsimsiz Bellek'} (Seri: {d.serial})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div
              style={{
                padding: 16,
                background: 'var(--green-bg)',
                borderRadius: 'var(--radius)',
                border: '2px solid var(--green)',
                display: 'flex',
                alignItems: 'center',
                gap: 12
              }}
            >
              <input
                type="checkbox"
                id="seedDemoCheck"
                checked={seedDemo}
                onChange={(e) => setSeedDemo(e.target.checked)}
                style={{ width: 22, height: 22, cursor: 'pointer' }}
              />
              <label htmlFor="seedDemoCheck" style={{ fontSize: 16, fontWeight: 600, cursor: 'pointer' }}>
                Örnek ürün ve müşterilerle başla (15 temel market ürünü ve 3 veresiye müşterisi yüklensin)
              </label>
            </div>

            <Button
              variant="primary"
              onClick={handleFinishSetup}
              disabled={isSubmitting}
              style={{ minHeight: 56, height: 56, fontSize: 20, fontWeight: 700, marginTop: 8 }}
            >
              {isSubmitting ? 'Kurulum Tamamlanıyor...' : 'Esnaf İşi\'ni Başlat'}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
