const { FACING, WHITE, box, boxFaces, cuboid, hanging, inCell, moved, part, stamped, standing, uvBox } = require('./meshes')
const { around, bake, has, painting, unseen, url, QUARTER } = require('./blockmodels')
const ghastParts = require('./ghast')
const selfParts = require('./self')

const LEATHER = 0xa06540
const WEARABLE = /^(.+)_(helmet|chestplate|leggings|boots)$/
const RANGE = 48
const MOST_BLOCKS = 400
const TILT = Math.PI / 18

const limb = (x, uv, more) => box([x, 0, -2], [4, 12, 4], uv, more)
const arm = (side, grow) => ({ ...box(side < 0 ? [-8, 12, -2] : [4, 12, -2], [4, 12, 4], [40, 16], { grow, mirror: side > 0 }), shoulder: [side * 5, 22, 0], roll: side * TILT })

const WORN = {
  helmet: { layer: 'humanoid', boxes: [box([-4, 24, -4], [8, 8, 8], [0, 0], { grow: 1 })] },
  chestplate: { layer: 'humanoid', boxes: [box([-4, 12, -2], [8, 12, 4], [16, 16], { grow: 1.01 }), arm(-1, 1), arm(1, 1)] },
  leggings: { layer: 'humanoid_leggings', boxes: [box([-4, 12, -2], [8, 12, 4], [16, 16], { grow: 0.51 }), limb(-3.9, [0, 16], { grow: 0.5 }), limb(-0.1, [0, 16], { grow: 0.5, mirror: true })] },
  boots: { layer: 'humanoid', boxes: [limb(-3.9, [0, 16], { grow: 1 }), limb(-0.1, [0, 16], { grow: 1, mirror: true })] }
}

const SQUARE = { sheet: [64, 64] }
const STAND = [
  box([-1, 23, -1], [2, 7, 2], [0, 0], SQUARE),
  box([-6, 21, -1.5], [12, 3, 3], [0, 26], SQUARE),
  box([-3, 14, -1], [2, 7, 2], [16, 0], SQUARE),
  box([1, 14, -1], [2, 7, 2], [48, 16], SQUARE),
  box([-4, 12, -1], [8, 2, 2], [0, 48], SQUARE),
  box([-2.9, 1, -1], [2, 11, 2], [8, 0], SQUARE),
  box([0.9, 1, -1], [2, 11, 2], [40, 16], SQUARE),
  box([-6, 0, -6], [12, 1, 12], [0, 32], SQUARE)
]

const chestBoxes = (x, width, latch) => [
  box([x, -10, -15], [width, 10, 14], [0, 19], SQUARE),
  box([x, -14, -15], [width, 5, 14], [0, 0], SQUARE),
  box([latch[0], -11, -16], [latch[1], 4, 1], [0, 0], SQUARE)
]
const CHESTS = {
  single: { suffix: '', boxes: chestBoxes(1, 14, [7, 2]) },
  left: { suffix: '_left', boxes: chestBoxes(0, 15, [0, 1]) },
  right: { suffix: '_right', boxes: chestBoxes(1, 15, [15, 1]) }
}
const CHEST_TURNS = { south: 0, west: 1, north: 2, east: 3 }

const wornFaces = boxes => boxes.flatMap(b => b.roll ? moved(boxFaces(b), around('z', b.roll, b.shoulder)) : boxFaces(b))
const whole = (size, from, to) => box([-size / 2, -size / 2, from], [size, size, to - from], [0, 0])
const front = (size, depth) => stamped(whole(size, 0, depth)).slice(0, 1)

function itemParts (name, place) {
  if (has(`item/${name}`)) {
    const parts = [part(url(`item/${name}`), front(8, 1.5), place, name.startsWith('leather_') ? LEATHER : WHITE)]
    if (has(`item/${name}_overlay`)) parts.push(part(url(`item/${name}_overlay`), front(8, 1.6), place))
    return parts
  }
  const side = [name, `${name}_side`, `${name}_front`].find(t => has(`block/${t}`))
  return side ? [part(url(`block/${side}`), stamped(whole(4, 1, 5)), place)] : []
}

function frameParts (entity, item, map) {
  const place = hanging(entity.position, entity.metadata[8] ?? FACING.south)
  if (map) return [part(url('block/birch_planks'), stamped(whole(16, 0, 1)), place), part(map, front(16, 1.05), place)]
  const turn = around('z', -(entity.metadata[10] || 0) * QUARTER / 2, [0, 0, 0])
  return [
    part(url('block/birch_planks'), stamped(whole(12, 0, 1)), place),
    part(url('block/item_frame'), front(10, 1.02), place),
    ...(item ? itemParts(item.name, p => place(turn(p))) : [])
  ]
}

function paintingParts (entity, variant) {
  const { width, height, art } = variant
  const place = hanging(entity.position, entity.metadata[8] ?? FACING.south)
  const shift = size => size % 2 ? 0 : 8
  const [x, y] = [shift(width) - width * 8, shift(height) - height * 8]
  const [canvas, ...sides] = stamped(box([x, y, 0], [width * 16, height * 16, 1], [0, 0]))
  return [part(url(`painting/${art}`), [canvas], place), part(url('painting/back'), sides, place)]
}

function standParts (entity, worn) {
  const place = standing(entity.position, entity.yaw || 0)
  const parts = [part(url('entity/armorstand/armorstand'), wornFaces(STAND), place)]
  for (const name of worn) {
    const [, stuff, piece] = name.match(WEARABLE) || []
    if (!piece) continue
    const { layer, boxes } = WORN[piece]
    const faces = wornFaces(boxes)
    const sheet = `entity/equipment/${layer}/`
    parts.push(part(url(sheet + stuff.replace('golden', 'gold')), faces, place, stuff === 'leather' ? LEATHER : WHITE))
    if (stuff === 'leather') parts.push(part(url(`${sheet}leather_overlay`), faces, place))
  }
  return parts
}

const NARROW = { 1: "!',.:;i|", 2: '`l', 3: ' "()*<>It[]{}', 4: 'fk' }
const inkWidth = c => Number(Object.keys(NARROW).find(w => NARROW[w].includes(c)) || 5)
const FONT_PIXEL = 1 / 6

function lettering (lines, middle, depth) {
  return lines.slice(0, 4).flatMap((line, row) => {
    const letters = [...line].filter(c => c.charCodeAt(0) < 128)
    let x = -letters.reduce((sum, c) => sum + inkWidth(c) + 1, 0) / 2
    return letters.map(c => {
      const [left, top] = [x * FONT_PIXEL, middle + (20 - row * 10) * FONT_PIXEL]
      const code = c.charCodeAt(0)
      const [u, v] = [(code % 16) / 16, Math.floor(code / 16) / 16]
      x += inkWidth(c) + 1
      const face = cuboid([left, top - 8 * FONT_PIXEL, 0], [left + 8 * FONT_PIXEL, top, depth]).south
      return { ...face, uvs: uvBox(u, v, u + 1 / 16, v + 1 / 16) }
    })
  })
}

function signText (block) {
  if (!/sign$/.test(block.name) || /hanging/.test(block.name)) return []
  const { facing, rotation } = block.getProperties()
  const [text] = block.getSignText()
  if (!text) return []
  const lines = text.split('\n')
  const at = block.position
  return facing
    ? [part(url('font/ascii'), lettering(lines, 0.33, 1.75), hanging(at, FACING[facing]), 0)]
    : [part(url('font/ascii'), lettering(lines, 13.33, 0.75), standing(at.offset(0.5, 0, 0.5), Math.PI - Number(rotation) * QUARTER / 4), 0)]
}

function chestParts (block) {
  const { facing, type = 'single' } = block.getProperties()
  const { suffix, boxes } = CHESTS[type]
  const kind = block.name.replace(/^waxed_/, '').replace(/_?chest$/, '')
  const [, age, metal] = kind.match(/^(?:(\w+)_)?(copper)$/) || []
  const look = metal ? `copper${age ? `_${age}` : ''}` : { '': 'normal', trapped: 'trapped', ender: 'ender' }[kind]
  const upright = p => [p[0], -p[1], -p[2]]
  const spin = around('y', -CHEST_TURNS[facing] * QUARTER, [8, 8, 8])
  const faces = moved(moved(boxes.flatMap(boxFaces), upright), spin)
  return [part(url(`entity/chest/${look}${suffix}`), faces, inCell(block.position))]
}

function shelved (block) {
  if (!/_shelf$/.test(block.name)) return []
  const place = hanging(block.position, FACING[block.getProperties().facing])
  const stored = require('prismarine-nbt').simplify(block.entity || { type: 'compound', value: {} }).Items || []
  return stored.flatMap(({ Slot, id }) => {
    const across = (Slot - 1) * 5
    return itemParts(id.replace('minecraft:', ''), ([x, y, z]) => place([x * 0.6 + across, y * 0.6 - 0.5, z + 3]))
  })
}

function blockParts (block) {
  if (/chest$/.test(block.name)) return chestParts(block)
  const place = inCell(block.position)
  return [...bake(block.name, block.getProperties()).map(({ texture, faces }) => part(texture, faces, place)), ...signText(block), ...shelved(block)]
}

module.exports = bot => {
  const maps = require('./maps')(bot._client)
  const leads = require('./leads')(bot)
  let drawn = []
  let paintings = []
  bot._client.on('registry_data', ({ id, entries }) => {
    if (id !== 'minecraft:painting_variant' || !entries) return
    paintings = entries.map(({ key }) => painting(key.replace('minecraft:', '')))
  })

  const framed = entity => {
    const held = entity.metadata.slice(9).find(m => m && typeof m === 'object' && m.itemCount > 0)
    return held ? require('prismarine-item')(bot.registry).fromNotch(held) : null
  }
  const worn = entity => (entity.equipment || []).filter(Boolean).map(i => i.name)
  const painted = entity => paintings[entity.metadata[9]?.variantId]
  const aboutGhast = entity => ({
    baby: entity.metadata[16] === true,
    harness: worn(entity).find(name => /_harness$/.test(name)),
    ridden: bot.vehicle === entity || (entity.passengers || []).length > 0
  })
  const KINDS = {
    happy_ghast: { describe: e => aboutGhast(e), parts: e => ghastParts(e, aboutGhast(e)) },
    armor_stand: { describe: e => ({ wearing: worn(e) }), parts: e => standParts(e, worn(e)) },
    item_frame: { describe: e => ({ holds: framed(e)?.name || null }), parts: e => frameParts(e, framed(e), maps.picture(framed(e))) },
    painting: { describe: e => ({ shows: painted(e)?.art }), parts: e => painted(e) ? paintingParts(e, painted(e)) : [] }
  }
  KINDS.glow_item_frame = KINDS.item_frame

  const aboutItem = item => item.name === 'filled_map' ? { map: maps.mapId(item), filled: maps.filled(item) } : {}
  const describe = entity => KINDS[entity.name] ? { id: entity.id, ...KINDS[entity.name].describe(entity) } : {}

  let baked = null
  const blocks = () => {
    baked = baked || unseen().map(name => bot.registry.blocksByName[name]?.id).filter(id => id !== undefined)
    return bot.findBlocks({ matching: baked, maxDistance: RANGE, count: MOST_BLOCKS }).map(at => bot.blockAt(at))
  }
  const self = skin => ({
    id: 'self',
    parts: selfParts(bot.entity, { skin, riding: !!bot.vehicle, worn: bot.inventory.slots.slice(5, 9).filter(Boolean).map(i => i.name) })
  })
  const draw = ({ outside, skin } = {}) => {
    for (const id of drawn) bot.viewer.erase(id)
    const near = Object.values(bot.entities).filter(e => KINDS[e.name] && e.position && e.position.distanceTo(bot.entity.position) < RANGE)
    const shown = [
      ...near.map(e => ({ id: `entity${e.id}`, parts: KINDS[e.name].parts(e) })),
      ...blocks().map(b => ({ id: `block${b.position}`, parts: blockParts(b) })),
      ...leads(),
      ...(outside ? [self(skin)] : [])
    ]
    for (const exhibit of shown) bot.viewer.draw({ type: 'mesh', ...exhibit })
    drawn = shown.map(exhibit => exhibit.id)
  }
  return { aboutItem, describe, draw, mapPicture: maps.picture }
}
