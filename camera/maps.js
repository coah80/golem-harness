const zlib = require('zlib')

const SIZE = 128
const SHADES = [180, 220, 255, 135]
const INKS = [
  0x000000, 0x7fb238, 0xf7e9a3, 0xc7c7c7, 0xff0000, 0xa0a0ff, 0xa7a7a7, 0x007c00, 0xffffff, 0xa4a8b8, 0x976d4d,
  0x707070, 0x4040ff, 0x8f7748, 0xfffcf5, 0xd87f33, 0xb24cd8, 0x6699d8, 0xe5e533, 0x7fcc19, 0xf27fa5, 0x4c4c4c,
  0x999999, 0x4c7f99, 0x7f3fb2, 0x334cb2, 0x664c33, 0x667f33, 0x993333, 0x191919, 0xfaee4d, 0x5cdbd5, 0x4a80ff,
  0x00d93a, 0x815631, 0x700200, 0xd1b1a1, 0x9f5224, 0x95576c, 0x706c8a, 0xba8524, 0x677535, 0xa04d4e, 0x392923,
  0x876b62, 0x575c5c, 0x7a4958, 0x4c3e5c, 0x4c3223, 0x4c522a, 0x8e3c2e, 0x251610, 0xbd3031, 0x943f61, 0x5c191d,
  0x167e86, 0x3a8e8c, 0x562c3e, 0x14b485, 0x646464, 0xd8af93, 0x7fa796
]

function chunk (type, data) {
  const body = Buffer.concat([Buffer.from(type), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(zlib.crc32(body), body.length + 4)
  return out
}

function png (inks) {
  const rows = Buffer.alloc(SIZE * (SIZE * 4 + 1))
  inks.forEach((ink, i) => {
    const at = Math.floor(i / SIZE) * (SIZE * 4 + 1) + 1 + (i % SIZE) * 4
    const [color, shade] = [INKS[ink >> 2] || 0, SHADES[ink & 3] / 255]
    const rgb = [color >> 16, (color >> 8) & 255, color & 255]
    rows.set([...rgb.map(c => Math.floor(c * shade)), ink < 4 ? 0 : 255], at)
  })
  const header = Buffer.alloc(13)
  header.writeUInt32BE(SIZE, 0)
  header.writeUInt32BE(SIZE, 4)
  header.set([8, 6], 8)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0))
  ])
}

const mapId = item => item?.components?.find(c => c.type === 'map_id')?.data

module.exports = client => {
  const drawn = new Map()
  client.on('map', ({ itemDamage: id, columns, rows, x, y, data }) => {
    if (!columns) return
    if (!drawn.has(id)) drawn.set(id, new Uint8Array(SIZE * SIZE))
    const inks = drawn.get(id)
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) inks[(y + row) * SIZE + x + col] = data[row * columns + col]
    }
  })
  const picture = item => {
    const inks = drawn.get(mapId(item))
    return inks && `data:image/png;base64,${png(inks).toString('base64')}`
  }
  const filled = item => {
    const inks = drawn.get(mapId(item))
    return inks ? Math.round(inks.filter(ink => ink >= 4).length / inks.length * 100) : 0
  }
  return { filled, mapId, picture }
}
