const fs = require('fs')
const path = require('path')

const textures = path.join(__dirname, 'node_modules', 'prismarine-viewer', 'public', 'textures', 'now')
const LEATHER = 0xa06540
const WHITE = 0xffffff
const WEARABLE = /^(.+)_(helmet|chestplate|leggings|boots)$/
const RANGE = 48
const TILT = Math.PI / 18

const box = (at, size, uv, more = {}) => ({ at, size, uv, grow: 0, sheet: [64, 32], ...more })
const limb = (x, uv, more) => box([x, 0, -2], [4, 12, 4], uv, more)
const arm = (side, grow) => box(side < 0 ? [-8, 12, -2] : [4, 12, -2], [4, 12, 4], [40, 16], { grow, mirror: side > 0, pivot: [side * 5, 22, 0], roll: side * TILT })

const WORN = {
  helmet: { layer: 'humanoid', boxes: [box([-4, 24, -4], [8, 8, 8], [0, 0], { grow: 1 })] },
  chestplate: { layer: 'humanoid', boxes: [box([-4, 12, -2], [8, 12, 4], [16, 16], { grow: 1.01 }), arm(-1, 1), arm(1, 1)] },
  leggings: { layer: 'humanoid_leggings', boxes: [box([-4, 12, -2], [8, 12, 4], [16, 16], { grow: 0.51 }), limb(-3.9, [0, 16], { grow: 0.5 }), limb(-0.1, [0, 16], { grow: 0.5, mirror: true })] },
  boots: { layer: 'humanoid', boxes: [limb(-3.9, [0, 16], { grow: 1 }), limb(-0.1, [0, 16], { grow: 1, mirror: true })] }
}

const STAND = { sheet: [64, 64] }
const STAND_BOXES = [
  box([-1, 23, -1], [2, 7, 2], [0, 0], STAND),
  box([-6, 21, -1.5], [12, 3, 3], [0, 26], STAND),
  box([-3, 14, -1], [2, 7, 2], [16, 0], STAND),
  box([1, 14, -1], [2, 7, 2], [48, 16], STAND),
  box([-4, 12, -1], [8, 2, 2], [0, 48], STAND),
  box([-2.9, 1, -1], [2, 11, 2], [8, 0], STAND),
  box([0.9, 1, -1], [2, 11, 2], [40, 16], STAND),
  box([-6, 0, -6], [12, 1, 12], [0, 32], STAND)
]

function boxFaces ({ at, size: [w, h, d], uv: [u, v], grow, sheet, mirror }) {
  const [x0, y0, z0] = at.map(n => n - grow)
  const [x1, y1, z1] = [at[0] + w + grow, at[1] + h + grow, at[2] + d + grow]
  const face = (corners, left, top, wide, tall, normal) => {
    const [a, b] = mirror ? [left + wide, left] : [left, left + wide]
    return { corners, normal, uvs: [[a, top], [b, top], [a, top + tall], [b, top + tall]].map(([s, t]) => [s / sheet[0], t / sheet[1]]) }
  }
  const [right, left] = mirror ? [u + d + w, u] : [u, u + d + w]
  return [
    face([[x0, y1, z1], [x1, y1, z1], [x0, y0, z1], [x1, y0, z1]], u + d, v + d, w, h, [0, 0, 1]),
    face([[x1, y1, z0], [x0, y1, z0], [x1, y0, z0], [x0, y0, z0]], u + 2 * d + w, v + d, w, h, [0, 0, -1]),
    face([[x0, y1, z0], [x0, y1, z1], [x0, y0, z0], [x0, y0, z1]], right, v + d, d, h, [-1, 0, 0]),
    face([[x1, y1, z1], [x1, y1, z0], [x1, y0, z1], [x1, y0, z0]], left, v + d, d, h, [1, 0, 0]),
    face([[x0, y1, z0], [x1, y1, z0], [x0, y1, z1], [x1, y1, z1]], u + d, v, w, d, [0, 1, 0]),
    face([[x0, y0, z0], [x1, y0, z0], [x0, y0, z1], [x1, y0, z1]], u + d + w, v, w, d, [0, -1, 0])
  ]
}

function rolled ([x, y, z], { pivot, roll }) {
  if (!roll) return [x, y, z]
  const [dx, dy] = [x - pivot[0], y - pivot[1]]
  return [pivot[0] + dx * Math.cos(roll) - dy * Math.sin(roll), pivot[1] + dx * Math.sin(roll) + dy * Math.cos(roll), z]
}

function part (texture, faces, place, color = WHITE) {
  const out = { texture, color, positions: [], normals: [], uvs: [], indices: [] }
  for (const { corners, normal, uvs } of faces) {
    const first = out.positions.length / 3
    const origin = place([0, 0, 0])
    const tip = place(normal)
    for (const corner of corners) {
      out.positions.push(...place(corner))
      out.normals.push(...tip.map((n, i) => (n - origin[i]) * 16))
    }
    out.uvs.push(...uvs.flat())
    out.indices.push(first, first + 2, first + 1, first + 2, first + 3, first + 1)
  }
  return out
}

const facesOf = boxes => boxes.flatMap(b => boxFaces(b).map(f => ({ ...f, corners: f.corners.map(c => rolled(c, b)) })))

function standing ({ x, y, z }, yaw) {
  const [cos, sin] = [Math.cos(yaw) / 16, Math.sin(yaw) / 16]
  return ([left, up, front]) => [x - left * cos - front * sin, y + up / 16, z + left * sin - front * cos]
}

const FACING = { north: 2, south: 3, west: 4, east: 5 }
const HANGING = {
  2: [[-1, 0, 0], [0, 1, 0], [0, 0, -1]],
  3: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  4: [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
  5: [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
  0: [[1, 0, 0], [0, 0, 1], [0, -1, 0]],
  1: [[1, 0, 0], [0, 0, -1], [0, 1, 0]]
}

function hanging (cell, direction) {
  const [across, up, out] = HANGING[direction]
  const wall = [cell.x, cell.y, cell.z].map((n, i) => Math.floor(n) + 0.5 - out[i] / 2)
  return ([a, b, c]) => wall.map((n, i) => n + (across[i] * a + up[i] * b + out[i] * c) / 16)
}

const has = texture => fs.existsSync(path.join(textures, texture))
const url = texture => `textures/now/${texture}`
const whole = (size, from, to) => box([-size / 2, -size / 2, from], [size, size, to - from], [0, 0])
const stamped = b => boxFaces(b).map(f => ({ ...f, uvs: [[0, 0], [1, 0], [0, 1], [1, 1]] }))

function itemParts (name, place) {
  if (has(`item/${name}.png`)) {
    const flat = stamped(whole(8, 1, 1.5)).slice(0, 1)
    const tint = name.startsWith('leather_') ? LEATHER : WHITE
    const parts = [part(url(`item/${name}.png`), flat, place, tint)]
    if (has(`item/${name}_overlay.png`)) parts.push(part(url(`item/${name}_overlay.png`), stamped(whole(8, 1, 1.6)).slice(0, 1), place))
    return parts
  }
  const side = [name, `${name}_side`, `${name}_front`].find(t => has(`block/${t}.png`))
  return side ? [part(url(`block/${side}.png`), stamped(whole(4, 1, 5)), place)] : []
}

function frameParts (entity, item) {
  const place = hanging(entity.position, entity.metadata[8] ?? 3)
  const turn = (entity.metadata[10] || 0) * Math.PI / 4
  const turned = ([a, b, c]) => place([a * Math.cos(turn) + b * Math.sin(turn), b * Math.cos(turn) - a * Math.sin(turn), c])
  return [
    part(url('block/birch_planks.png'), stamped(whole(12, 0, 1)), place),
    part(url('block/item_frame.png'), stamped(whole(10, 0, 1.02)).slice(0, 1), place),
    ...(item ? itemParts(item.name, turned) : [])
  ]
}

function standParts (entity, worn) {
  const place = standing(entity.position, entity.yaw || 0)
  const parts = [part(url('entity/armorstand/armorstand.png'), facesOf(STAND_BOXES), place)]
  for (const name of worn) {
    const [, stuff, piece] = name.match(WEARABLE) || []
    if (!piece) continue
    const { layer, boxes } = WORN[piece]
    const sheet = stuff.replace('golden', 'gold')
    const faces = facesOf(boxes)
    parts.push(part(url(`entity/equipment/${layer}/${sheet}.png`), faces, place, stuff === 'leather' ? LEATHER : WHITE))
    if (stuff === 'leather') parts.push(part(url(`entity/equipment/${layer}/leather_overlay.png`), faces, place))
  }
  return parts
}

const THIN = { 1: "!',.:;i|", 2: '`l', 3: ' "()*<>It[]{}', 4: 'fk' }
const inkWidth = c => Number(Object.keys(THIN).find(w => THIN[w].includes(c)) || 5)
const LINE = 10
const FONT_PIXEL = 1 / 6

function lettering (lines, [middle, front]) {
  return lines.slice(0, 4).flatMap((line, row) => {
    const letters = [...line].filter(c => c.charCodeAt(0) < 128)
    let x = -letters.reduce((sum, c) => sum + inkWidth(c) + 1, 0) / 2
    return letters.map(c => {
      const [left, top] = [x * FONT_PIXEL, middle + (20 - row * LINE) * FONT_PIXEL]
      const right = left + 8 * FONT_PIXEL
      const bottom = top - 8 * FONT_PIXEL
      const code = c.charCodeAt(0)
      const [u, v] = [(code % 16) / 16, Math.floor(code / 16) / 16]
      x += inkWidth(c) + 1
      return {
        corners: [[left, top, front], [right, top, front], [left, bottom, front], [right, bottom, front]],
        normal: [0, 0, 1],
        uvs: [[u, v], [u + 1 / 16, v], [u, v + 1 / 16], [u + 1 / 16, v + 1 / 16]]
      }
    })
  })
}

const BOARD = { sheet: [32, 32] }
const shrunk = b => boxFaces(b).map(f => ({ ...f, corners: f.corners.map(c => c.map(n => n * 2 / 3)) }))

function signParts (block) {
  const [, wood, wall] = block.name.match(/^(.+?)_(wall_)?sign$/)
  const { facing, rotation } = block.getProperties()
  const place = wall
    ? hanging(block.position, FACING[facing])
    : standing(block.position.offset(0.5, 0, 0.5), Math.PI - Number(rotation) * Math.PI / 8)
  const boxes = wall
    ? [box([-12, -5.5, 0.5], [24, 12, 2], [-2, 0], BOARD)]
    : [box([-12, 14, -1], [24, 12, 2], [-2, 0], BOARD), box([-1, 0, -1], [2, 14, 2], [26, -2], BOARD)]
  const [front] = block.getSignText()
  const text = lettering((front || '').split('\n'), wall ? [0.33, 1.75] : [13.33, 0.75])
  return [
    part(url(`block/${wood}_sign.png`), boxes.flatMap(shrunk), place),
    ...(text.length ? [part(url('font/ascii.png'), text, place, 0)] : [])
  ]
}

module.exports = bot => {
  let drawn = []
  const framed = entity => {
    const held = entity.metadata.slice(9).find(m => m && typeof m === 'object' && m.itemCount > 0)
    return held ? require('prismarine-item')(bot.registry).fromNotch(held) : null
  }
  const worn = entity => (entity.equipment || []).filter(Boolean).map(i => i.name)
  const describe = entity => {
    if (entity.name === 'armor_stand') return { id: entity.id, wearing: worn(entity) }
    if (/item_frame$/.test(entity.name)) return { id: entity.id, holds: framed(entity)?.name || null }
    return {}
  }
  const signs = () => {
    const kinds = bot.registry.blocksArray.filter(b => /sign$/.test(b.name) && !/hanging/.test(b.name)).map(b => b.id)
    return bot.findBlocks({ matching: kinds, maxDistance: RANGE, count: 64 }).map(at => ({ id: `sign${at}`, parts: signParts(bot.blockAt(at)) }))
  }
  const draw = () => {
    for (const id of drawn) bot.viewer.erase(id)
    const near = Object.values(bot.entities).filter(e => e.position && e.position.distanceTo(bot.entity.position) < RANGE)
    const shown = [
      ...near.filter(e => e.name === 'armor_stand').map(e => ({ id: `stand${e.id}`, parts: standParts(e, worn(e)) })),
      ...near.filter(e => /item_frame$/.test(e.name)).map(e => ({ id: `frame${e.id}`, parts: frameParts(e, framed(e)) })),
      ...signs()
    ]
    for (const exhibit of shown) bot.viewer.draw({ type: 'mesh', ...exhibit })
    drawn = shown.map(exhibit => exhibit.id)
  }
  return { describe, draw }
}
