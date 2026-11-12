import { QueryClient } from '@tanstack/react-query'
import { getErrorMessageTR } from '../shared/errors-tr'

declare global {
  interface Window {
    esnaf?: {
      apiBase: string
      token: string
      backup?: {
        run: (reason: string) => Promise<{ localPath: string; usbPath?: string; usbStatus: string }>
        status?: () => Promise<any>
        listDrives?: () => Promise<{ letter: string; label: string; serial: string }[]>
        chooseUsb?: (serial: string, label: string) => Promise<void>
        restorePick?: () => Promise<string | null>
        restoreDecrypt?: (path: string, secret: any) => Promise<any>
        restoreConfirm?: () => Promise<void>
        changePassword?: (oldPw: string, newPw: string) => Promise<void>
      }
      setup?: {
        init: (password: string) => Promise<{ recoveryCode: string }>
      }
    }
  }
}

export class ApiError extends Error {
  constructor(
    public code: string,
    message?: string
  ) {
    super(message || getErrorMessageTR(code))
    this.name = 'ApiError'
  }
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false
    }
  }
})

export async function api<T>(
  method: string,
  path: string,
  body?: unknown
): Promise<T> {
  const config =
    window.esnaf && window.esnaf.apiBase
      ? window.esnaf
      : { apiBase: 'http://127.0.0.1:45678', token: 'esnaf-local-desktop-token' }
  const url = `${config.apiBase}${path}`

  const headers: Record<string, string> = {
    'x-esnaf-token': config.token
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })

  if (!res.ok) {
    let errJson: any
    try {
      errJson = await res.json()
    } catch {
      errJson = { error: 'HATA', message: res.statusText }
    }
    const code = errJson.error || 'HATA'
    const msg = errJson.message || getErrorMessageTR(code)
    throw new ApiError(code, msg)
  }

  if (res.status === 204) {
    return null as T
  }

  const text = await res.text()
  if (!text) {
    return null as T
  }

  return JSON.parse(text) as T
}
