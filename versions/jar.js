const fs = require('fs')
const zlib = require('zlib')

const END = 0x06054b50
const END_SIZE = 22
const ENTRY_SIZE = 46
const LOCAL_SIZE = 30
const SQUEEZED = 8

module.exports = function openJar (file) {
  const bytes = fs.readFileSync(file)
  let end = bytes.length - END_SIZE
  while (end > 0 && bytes.readUInt32LE(end) !== END) end--
  const entries = new Map()
  let at = bytes.readUInt32LE(end + 16)
  for (let left = bytes.readUInt16LE(end + 10); left > 0; left--) {
    const [size, name, extra, note] = [
      bytes.readUInt32LE(at + 20),
      ...[28, 30, 32].map(spot => bytes.readUInt16LE(at + spot))
    ]
    entries.set(bytes.toString('utf8', at + ENTRY_SIZE, at + ENTRY_SIZE + name), {
      size,
      from: bytes.readUInt32LE(at + 42),
      kind: bytes.readUInt16LE(at + 10)
    })
    at += ENTRY_SIZE + name + extra + note
  }
  return {
    names: [...entries.keys()],
    read (name) {
      const { size, from, kind } = entries.get(name)
      const start = from + LOCAL_SIZE + bytes.readUInt16LE(from + 26) + bytes.readUInt16LE(from + 28)
      const data = bytes.subarray(start, start + size)
      return kind === SQUEEZED ? zlib.inflateRawSync(data) : data
    }
  }
}
