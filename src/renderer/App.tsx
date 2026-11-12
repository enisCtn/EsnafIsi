import React, { useEffect, useState } from 'react'

declare global {
  interface Window {
    esnaf?: {
      apiBase: string
      token: string
    }
  }
}

export default function App() {
  const [status, setStatus] = useState<string>('bağlantı kuruluyor...')

  useEffect(() => {
    async function checkHealth() {
      try {
        if (!window.esnaf?.apiBase) {
          setStatus('yapılandırma bekleniyor...')
          return
        }
        const res = await fetch(`${window.esnaf.apiBase}/api/health`, {
          headers: {
            'x-esnaf-token': window.esnaf.token
          }
        })
        const data = await res.json()
        if (data.ok) {
          setStatus('bağlantı tamam')
        } else {
          setStatus('bağlantı hatası')
        }
      } catch {
        setStatus('sunucuya ulaşılamadı')
      }
    }
    checkHealth()
  }, [])

  return (
    <div style={{ padding: 40, fontFamily: 'Segoe UI, system-ui, sans-serif' }}>
      <h1>Esnaf İşi</h1>
      <p style={{ fontSize: 24 }}>Esnaf İşi – {status}</p>
    </div>
  )
}
