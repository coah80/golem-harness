const fs = require('fs')
const path = require('path')
const { cuboid, moved, uvBox } = require('./meshes')

const viewer = path.join(__dirname, '..', 'node_modules', 'prismarine-viewer')
const textures = path.join(viewer, 'public', 'textures', 'now')
const QUARTER = Math.PI / 2

const read = file => JSON.parse(fs.readFileSync(path.join(viewer, 'now', file), 'utf8'))
const bare = name => name.replace('minecraft:', '')
const has = texture => fs.existsSync(path.join(textures, `${texture}.png`))
const url = texture => `textures/now/${texture}.png`

const shapes = new Map()
function shape (texture) {
  if (!shapes.has(texture)) {
    const png = fs.readFileSync(path.join(textures, `${texture}.png`))
    shapes.set(texture, png.readUInt32BE(16) / png.readUInt32BE(20))
  }
  return shapes.get(texture)
}

function model (name) {
  const own = read(`models/${bare(name)}.json`)
  if (!own.parent || own.parent.startsWith('builtin')) return own
  const parent = model(own.parent)
  return { ...parent, ...own, textures: { ...parent.textures, ...own.textures } }
}

function sprite (textures, ref) {
  let at = ref
  while (at && (at.sprite || at.startsWith('#'))) at = at.sprite || textures[at.slice(1)]
  return at && bare(at)
}

function around (axis, angle, [ox, oy, oz], stretch = 1) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const turn = (a, b) => [(a * cos - b * sin) * stretch, (a * sin + b * cos) * stretch]
  return ([x, y, z]) => {
    let [dx, dy, dz] = [x - ox, y - oy, z - oz]
    if (axis === 'x') [dy, dz] = turn(dy, dz)
    if (axis === 'y') [dz, dx] = turn(dz, dx)
    if (axis === 'z') [dx, dy] = turn(dx, dy)
    return [ox + dx, oy + dy, oz + dz]
  }
}

const plainUv = ([x0, y0, z0], [x1, y1, z1]) => ({
  north: [16 - x1, 16 - y1, 16 - x0, 16 - y0],
  south: [x0, 16 - y1, x1, 16 - y0],
  west: [z0, 16 - y1, z1, 16 - y0],
  east: [16 - z1, 16 - y1, 16 - z0, 16 - y0],
  up: [x0, z0, x1, z1],
  down: [x0, 16 - z1, x1, 16 - z0]
})

function turned (uvs, degrees) {
  let out = uvs
  for (let i = 0; i < degrees / 90; i++) out = [out[2], out[0], out[3], out[1]]
  return out
}

function elementFaces ({ from, to, rotation, faces }) {
  const sides = cuboid(from, to)
  const plain = plainUv(from, to)
  const stretch = rotation?.rescale ? 1 / Math.cos(rotation.angle * Math.PI / 180) : 1
  const turn = rotation?.axis ? around(rotation.axis, rotation.angle * Math.PI / 180, rotation.origin, stretch) : p => p
  return Object.entries(faces).map(([side, { uv, texture, rotation: spin = 0 }]) => {
    const [face] = moved([sides[side]], turn)
    return { ...face, texture, uvs: turned(uvBox(...(uv || plain[side])), spin).map(n => n.map(c => c / 16)) }
  })
}

const matches = (when, props) => Object.entries(when).every(([key, value]) => {
  if (key === 'OR') return value.some(w => matches(w, props))
  if (key === 'AND') return value.every(w => matches(w, props))
  return String(value).split('|').includes(String(props[key]))
})

function chosen (name, props) {
  const { variants, multipart } = read(`blockstates/${name}.json`)
  const first = option => Array.isArray(option) ? option[0] : option
  if (multipart) return multipart.filter(p => !p.when || matches(p.when, props)).map(p => first(p.apply))
  const key = Object.keys(variants).find(k => matches(Object.fromEntries(k.split(',').filter(Boolean).map(pair => pair.split('='))), props))
  return key === undefined ? [] : [first(variants[key])]
}

function bake (name, props) {
  const sheets = {}
  for (const { model: file, x = 0, y = 0 } of chosen(name, props)) {
    const { elements = [], textures: names = {} } = model(file)
    const [tilt, spin] = [around('x', -x / 90 * QUARTER, [8, 8, 8]), around('y', -y / 90 * QUARTER, [8, 8, 8])]
    for (const { texture, ...face } of elements.flatMap(elementFaces)) {
      const sheet = sprite(names, texture)
      if (!sheet || !has(sheet)) continue
      const frame = shape(sheet)
      const uvs = face.uvs.map(([u, v]) => [u, v * Math.min(1, frame)])
      sheets[sheet] = [...(sheets[sheet] || []), ...moved([{ ...face, uvs }], p => spin(tilt(p)))]
    }
  }
  return Object.entries(sheets).map(([sheet, faces]) => ({ texture: url(sheet), faces }))
}

function painting (name) {
  const { width, height, asset_id: art } = read(`data/painting_variant/${name}.json`)
  return { width, height, art: bare(art) }
}

function unseen () {
  const states = JSON.parse(fs.readFileSync(path.join(viewer, 'public', 'blocksStates', '1.21.11.json'), 'utf8'))
  return Object.keys(states).filter(name => states[name].bakedByCamera)
}

module.exports = { around, bake, has, painting, unseen, url, QUARTER }
