const SIDE = 16
const LAYER = 128
const NIBBLES = 2048
const FULL = 0xff
const OLD_LAYOUT = { block: 8192, sky: 10240 }

const kept = array => array?.data && Buffer.from(array.data.buffer, array.data.byteOffset, NIBBLES)

function stored (column, index, kind) {
  const [early, late] = [`${kind}Light`, `${kind}LightSections`]
  if (column[late]) return kept(column[late][index + 1])
  const section = column.sections[index]
  if (section?.[early]) return kept(section[early])
  const from = OLD_LAYOUT[kind]
  const sent = section?.data?.length >= from + NIBBLES && section.data.some(Boolean)
  return sent ? section.data.subarray(from, from + NIBBLES) : undefined
}

const even = nibbles => (nibbles.every(byte => byte === nibbles[0]) ? nibbles[0] : null)

function nibblesOf (column, count, kind, open) {
  const out = Array(count)
  let above = Buffer.alloc(LAYER, open)
  for (let index = count - 1; index >= 0; index--) {
    out[index] = stored(column, index, kind) || Buffer.concat(Array(SIDE).fill(above))
    if (kind === 'sky') above = out[index].subarray(0, LAYER)
  }
  return out
}

module.exports = function lightOf (column, count) {
  const parts = [...nibblesOf(column, count, 'block', 0), ...nibblesOf(column, count, 'sky', FULL)]
  const flat = parts.map(even)
  return {
    lights: flat.map(level => level ?? -1),
    body: parts.filter((_, i) => flat[i] === null)
  }
}
