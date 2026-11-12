import crypto from 'node:crypto'

export const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

export interface KeyWrap {
  salt: Buffer
  iv: Buffer
  tag: Buffer
  ct: Buffer
}

export interface KdfParams {
  N: number
  r: number
  p: number
  maxmem?: number
}

export const DEFAULT_KDF_PARAMS: KdfParams = {
  N: 32768, // 2**15
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024
}

export function generateBMK(): Buffer {
  return crypto.randomBytes(32)
}

export function generateRecoveryCode(): string {
  const chars: string[] = []
  const bytes = crypto.randomBytes(24)
  for (let i = 0; i < 24; i++) {
    const idx = bytes[i] % CROCKFORD_ALPHABET.length
    chars.push(CROCKFORD_ALPHABET[idx])
  }
  // Format as XXXX-XXXX-XXXX-XXXX-XXXX-XXXX
  return (
    chars.slice(0, 4).join('') +
    '-' +
    chars.slice(4, 8).join('') +
    '-' +
    chars.slice(8, 12).join('') +
    '-' +
    chars.slice(12, 16).join('') +
    '-' +
    chars.slice(16, 20).join('') +
    '-' +
    chars.slice(20, 24).join('')
  )
}

export function normalizeRecoveryCode(code: string): string {
  if (typeof code !== 'string') return ''
  return code
    .toUpperCase()
    .replace(/[-\s]/g, '')
    .replace(/O/g, '0')
    .replace(/I/g, '1')
    .replace(/L/g, '1')
}

export function deriveKEK(
  secret: string,
  salt: Buffer,
  kdfParams: KdfParams = DEFAULT_KDF_PARAMS
): Buffer {
  return crypto.scryptSync(secret, salt, 32, {
    N: kdfParams.N,
    r: kdfParams.r,
    p: kdfParams.p,
    maxmem: kdfParams.maxmem || 64 * 1024 * 1024
  })
}

export function wrapKey(kek: Buffer, key: Buffer): { iv: Buffer; tag: Buffer; ct: Buffer } {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', kek, iv)
  const ct = Buffer.concat([cipher.update(key), cipher.final()])
  const tag = cipher.getAuthTag()
  return { iv, tag, ct }
}

export function unwrapKey(
  kek: Buffer,
  wrap: { iv: Buffer; tag: Buffer; ct: Buffer }
): Buffer {
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', kek, wrap.iv)
    decipher.setAuthTag(wrap.tag)
    return Buffer.concat([decipher.update(wrap.ct), decipher.final()])
  } catch {
    const err = new Error('Yanlış şifre veya kurtarma kodu')
    ;(err as any).code = 'YANLIS_SIFRE'
    throw err
  }
}

export function createWrap(
  bmk: Buffer,
  secret: string,
  kdfParams: KdfParams = DEFAULT_KDF_PARAMS
): KeyWrap {
  const salt = crypto.randomBytes(16)
  const kek = deriveKEK(secret, salt, kdfParams)
  const { iv, tag, ct } = wrapKey(kek, bmk)
  return { salt, iv, tag, ct }
}
