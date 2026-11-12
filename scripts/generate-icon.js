import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

function crc32(buf) {
  let crc = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i]
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function makeChunk(type, data) {
  const len = data.length
  const lenBuf = Buffer.alloc(4)
  lenBuf.writeUInt32BE(len, 0)

  const typeBuf = Buffer.from(type, 'ascii')
  const body = Buffer.concat([typeBuf, data])

  const crc = crc32(body)
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc, 0)

  return Buffer.concat([lenBuf, body, crcBuf])
}

const WIDTH = 512
const HEIGHT = 512

// Scanlines: each row has 1 filter byte (0) + WIDTH * 4 bytes RGBA
const rawData = Buffer.alloc(HEIGHT * (1 + WIDTH * 4))

const INK_R = 31
const INK_G = 35
const INK_B = 40

const WHITE_R = 255
const WHITE_G = 255
const WHITE_B = 255

for (let y = 0; y < HEIGHT; y++) {
  const rowOffset = y * (1 + WIDTH * 4)
  rawData[rowOffset] = 0 // Filter type: None

  for (let x = 0; x < WIDTH; x++) {
    const pxOffset = rowOffset + 1 + x * 4

    // Rounded rectangle bounds: x, y in [32, 480], radius 80
    const inBox = x >= 32 && x <= 480 && y >= 32 && y <= 480
    let insideRounded = false

    if (inBox) {
      const rx = Math.max(0, Math.max(32 + 80 - x, x - (480 - 80)))
      const ry = Math.max(0, Math.max(32 + 80 - y, y - (480 - 80)))
      if (rx * rx + ry * ry <= 80 * 80) {
        insideRounded = true
      }
    }

    if (!insideRounded) {
      // Transparent outside
      rawData[pxOffset + 0] = 0
      rawData[pxOffset + 1] = 0
      rawData[pxOffset + 2] = 0
      rawData[pxOffset + 3] = 0
      continue
    }

    // Default to Ink background
    let r = INK_R
    let g = INK_G
    let b = INK_B

    // Draw "E" mark:
    // Vertical stem: x in [150, 185], y in [150, 362]
    const eStem = x >= 150 && x <= 185 && y >= 150 && y <= 362
    // Top bar: x in [150, 260], y in [150, 185]
    const eTop = x >= 150 && x <= 260 && y >= 150 && y <= 185
    // Middle bar: x in [150, 245], y in [240, 275]
    const eMid = x >= 150 && x <= 245 && y >= 240 && y <= 275
    // Bottom bar: x in [150, 260], y in [327, 362]
    const eBot = x >= 150 && x <= 260 && y >= 327 && y <= 362

    // Draw "İ" mark:
    // Stem: x in [310, 345], y in [210, 362]
    const iStem = x >= 310 && x <= 345 && y >= 210 && y <= 362
    // Dot: x in [310, 345], y in [150, 185]
    const iDot = x >= 310 && x <= 345 && y >= 150 && y <= 185

    if (eStem || eTop || eMid || eBot || iStem || iDot) {
      r = WHITE_R
      g = WHITE_G
      b = WHITE_B
    }

    rawData[pxOffset + 0] = r
    rawData[pxOffset + 1] = g
    rawData[pxOffset + 2] = b
    rawData[pxOffset + 3] = 255
  }
}

// IHDR chunk
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(WIDTH, 0)
ihdr.writeUInt32BE(HEIGHT, 4)
ihdr[8] = 8 // bit depth
ihdr[9] = 6 // color type 6: RGBA
ihdr[10] = 0 // compression method
ihdr[11] = 0 // filter method
ihdr[12] = 0 // interlace method

// IDAT chunk
const compressed = zlib.deflateSync(rawData)

// PNG signature
const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

const pngBuffer = Buffer.concat([
  signature,
  makeChunk('IHDR', ihdr),
  makeChunk('IDAT', compressed),
  makeChunk('IEND', Buffer.alloc(0))
])

const outDir = path.resolve('build')
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true })
}

fs.writeFileSync(path.join(outDir, 'icon.png'), pngBuffer)
console.log('✓ Generated build/icon.png (512x512)')
