import zlib from 'node:zlib'
import crypto from 'node:crypto'
import {
  type KeyWrap,
  type KdfParams,
  DEFAULT_KDF_PARAMS,
  deriveKEK,
  unwrapKey,
  normalizeRecoveryCode
} from './crypto'

export const BACKUP_MAGIC = Buffer.from('ESNAFYDK', 'ascii')
export const BACKUP_VERSION = 1

export interface SerializedKeyWrap {
  salt: string
  iv: string
  tag: string
  ct: string
}

export interface BackupHeaderWithoutPayload {
  createdAt: string
  appVersion: string
  kdf: KdfParams
  pw: SerializedKeyWrap
  rc: SerializedKeyWrap
}

export interface BackupHeader extends BackupHeaderWithoutPayload {
  payload: {
    iv: string
    tag: string
  }
}

export function serializeKeyWrap(wrap: KeyWrap): SerializedKeyWrap {
  return {
    salt: wrap.salt.toString('base64'),
    iv: wrap.iv.toString('base64'),
    tag: wrap.tag.toString('base64'),
    ct: wrap.ct.toString('base64')
  }
}

export function deserializeKeyWrap(s: SerializedKeyWrap): KeyWrap {
  return {
    salt: Buffer.from(s.salt, 'base64'),
    iv: Buffer.from(s.iv, 'base64'),
    tag: Buffer.from(s.tag, 'base64'),
    ct: Buffer.from(s.ct, 'base64')
  }
}

export function createBackupBuffer(
  plainDbBytes: Buffer,
  bmk: Buffer,
  wraps: { pw: KeyWrap; rc: KeyWrap; kdf?: KdfParams },
  appVersion = '1.0.0'
): Buffer {
  const kdf = wraps.kdf || DEFAULT_KDF_PARAMS
  const createdAt = new Date().toISOString()

  const headerWithoutPayload: BackupHeaderWithoutPayload = {
    createdAt,
    appVersion,
    kdf,
    pw: serializeKeyWrap(wraps.pw),
    rc: serializeKeyWrap(wraps.rc)
  }

  // AAD is the UTF-8 bytes of header JSON without payload field
  const aad = Buffer.from(JSON.stringify(headerWithoutPayload), 'utf8')

  // Gzip plain DB
  const gzipped = zlib.gzipSync(plainDbBytes)

  // Encrypt payload with AES-256-GCM using BMK
  const payloadIv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', bmk, payloadIv)
  cipher.setAAD(aad)
  const payloadCt = Buffer.concat([cipher.update(gzipped), cipher.final()])
  const payloadTag = cipher.getAuthTag()

  const header: BackupHeader = {
    ...headerWithoutPayload,
    payload: {
      iv: payloadIv.toString('base64'),
      tag: payloadTag.toString('base64')
    }
  }

  const headerJsonBuf = Buffer.from(JSON.stringify(header), 'utf8')
  const headerLenBuf = Buffer.alloc(4)
  headerLenBuf.writeUInt32BE(headerJsonBuf.length, 0)

  const versionBuf = Buffer.from([BACKUP_VERSION])

  return Buffer.concat([
    BACKUP_MAGIC, // 8 bytes
    versionBuf, // 1 byte
    headerLenBuf, // 4 bytes
    headerJsonBuf,
    payloadCt
  ])
}

export function readBackupHeader(buf: Buffer): BackupHeader {
  if (!Buffer.isBuffer(buf) || buf.length < 13) {
    const err = new Error('Geçersiz yedek dosyası')
    ;(err as any).code = 'BOZUK_DOSYA'
    throw err
  }

  const magic = buf.subarray(0, 8)
  if (!magic.equals(BACKUP_MAGIC)) {
    const err = new Error('Bozuk yedek dosyası başlığı')
    ;(err as any).code = 'BOZUK_DOSYA'
    throw err
  }

  const version = buf[8]
  if (version !== BACKUP_VERSION) {
    const err = new Error(`Desteklenmeyen yedek versiyonu: ${version}`)
    ;(err as any).code = 'BOZUK_DOSYA'
    throw err
  }

  const headerLen = buf.readUInt32BE(9)
  if (buf.length < 13 + headerLen) {
    const err = new Error('Bozuk yedek dosyası başlık uzunluğu')
    ;(err as any).code = 'BOZUK_DOSYA'
    throw err
  }

  const headerJsonStr = buf.subarray(13, 13 + headerLen).toString('utf8')
  try {
    const header = JSON.parse(headerJsonStr) as BackupHeader
    if (!header.pw || !header.rc || !header.payload || !header.kdf) {
      throw new Error('Eksik başlık alanları')
    }
    return header
  } catch {
    const err = new Error('Bozuk yedek başlığı JSON')
    ;(err as any).code = 'BOZUK_DOSYA'
    throw err
  }
}

export function decryptBackup(
  buf: Buffer,
  secret: { password?: string; recoveryCode?: string }
): Buffer {
  const header = readBackupHeader(buf)
  const headerLen = buf.readUInt32BE(9)
  const payloadCt = buf.subarray(13 + headerLen)

  // 1. Unwrap BMK
  let bmk: Buffer
  if (secret.password) {
    const wrap = deserializeKeyWrap(header.pw)
    const kek = deriveKEK(secret.password, wrap.salt, header.kdf)
    bmk = unwrapKey(kek, wrap)
  } else if (secret.recoveryCode) {
    const normalized = normalizeRecoveryCode(secret.recoveryCode)
    const wrap = deserializeKeyWrap(header.rc)
    const kek = deriveKEK(normalized, wrap.salt, header.kdf)
    bmk = unwrapKey(kek, wrap)
  } else {
    const err = new Error('Şifre veya kurtarma kodu gereklidir')
    ;(err as any).code = 'YANLIS_SIFRE'
    throw err
  }

  // 2. Reconstruct AAD from header without payload
  const headerWithoutPayload: BackupHeaderWithoutPayload = {
    createdAt: header.createdAt,
    appVersion: header.appVersion,
    kdf: header.kdf,
    pw: header.pw,
    rc: header.rc
  }
  const aad = Buffer.from(JSON.stringify(headerWithoutPayload), 'utf8')

  // 3. Decrypt payload
  const payloadIv = Buffer.from(header.payload.iv, 'base64')
  const payloadTag = Buffer.from(header.payload.tag, 'base64')

  let gzipped: Buffer
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', bmk, payloadIv)
    decipher.setAAD(aad)
    decipher.setAuthTag(payloadTag)
    gzipped = Buffer.concat([decipher.update(payloadCt), decipher.final()])
  } catch {
    const err = new Error('Bozuk yedek verisi veya imza uyuşmazlığı')
    ;(err as any).code = 'BOZUK_DOSYA'
    throw err
  }

  // 4. Decompress gzip
  try {
    return zlib.gunzipSync(gzipped)
  } catch {
    const err = new Error('Bozuk sıkıştırılmış veri')
    ;(err as any).code = 'BOZUK_DOSYA'
    throw err
  }
}
