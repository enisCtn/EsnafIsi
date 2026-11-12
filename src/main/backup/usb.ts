import { exec } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

export interface RemovableDrive {
  letter: string
  label: string
  serial: string
}

export function parseDrivesJson(jsonStr: string): RemovableDrive[] {
  if (!jsonStr || !jsonStr.trim()) {
    return []
  }

  try {
    const parsed = JSON.parse(jsonStr)
    const list = Array.isArray(parsed) ? parsed : [parsed]
    return list
      .filter((item) => item && typeof item === 'object' && item.DeviceID)
      .map((item) => ({
        letter: String(item.DeviceID).trim(),
        label: String(item.VolumeName || '').trim(),
        serial: String(item.VolumeSerialNumber || '').trim()
      }))
  } catch {
    return []
  }
}

export function listRemovableDrives(): Promise<RemovableDrive[]> {
  return new Promise((resolve) => {
    const cmd = `powershell -NoProfile -Command "Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=2' | Select-Object DeviceID,VolumeName,VolumeSerialNumber | ConvertTo-Json"`
    exec(cmd, { windowsHide: true }, (error, stdout) => {
      if (error || !stdout) {
        resolve([])
        return
      }
      resolve(parseDrivesJson(stdout))
    })
  })
}

export function enforceRetention(
  dir: string,
  pattern: RegExp = /^EsnafIsi_.*\.esnafyedek$/,
  keepCount: number = 30
): void {
  if (!fs.existsSync(dir)) return

  try {
    const files = fs
      .readdirSync(dir)
      .filter((name) => pattern.test(name))
      .sort((a, b) => b.localeCompare(a)) // Newest first (chronological by filename)

    if (files.length > keepCount) {
      const toDelete = files.slice(keepCount)
      for (const file of toDelete) {
        try {
          fs.unlinkSync(path.join(dir, file))
        } catch {
          // ignore
        }
      }
    }
  } catch {
    // ignore
  }
}
