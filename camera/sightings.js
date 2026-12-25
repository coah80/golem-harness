const nbt = require('prismarine-nbt')
const { Vec3 } = require('vec3')
const seatOn = require('../seats')
const patternsOn = require('./banners')
const { facesIn } = require('./skins')
const { isBaby, traitsOf } = require('../versions/traits')
const { keysOf, variantOf } = require('./variants')

const OLD_PAINTINGS = [
  'kebab',
  'aztec',
  'alban',
  'aztec2',
  'bomb',
  'plant',
  'wasteland',
  'pool',
  'courbet',
  'sea',
  'sunset',
  'creebet',
  'wanderer',
  'graham',
  'match',
  'bust',
  'stage',
  'void',
  'skull_and_roses',
  'wither',
  'fighters',
  'pointer',
  'pigscene',
  'burning_skull',
  'skeleton',
  'earth',
  'wind',
  'water',
  'fire',
  'donkey_kong'
]
const STAND_ARMS = 4
const STAND_NO_BASE = 8
const STAND_LIMBS = {
  head: [],
  body: ['right_body_stick', 'left_body_stick', 'shoulder_stick'],
  left_arm: [],
  right_arm: [],
  left_leg: [],
  right_leg: []
}
const BEACON_BASE = /^(iron|gold|diamond|emerald|netherite)_block$/
const TALLEST_BEAM = 320

const bare = name => String(name).replace('minecraft:', '')
const keyOf = id => `entity${id}`
const isRidden = (bot, entity) => bot.vehicle === entity || (entity.passengers || []).length > 0

function itemIn (bot, entity) {
  const raw = (entity.metadata || []).find(
    value =>
      value &&
      typeof value === 'object' &&
      (value.itemCount > 0 || value.present === true || value.itemId > 0 || value.blockId > 0)
  )
  if (!raw) return null
  try {
    return require('prismarine-item')(bot.registry).fromNotch(raw)
  } catch (e) {
    return null
  }
}

function paintingArt (bot, entity) {
  const value = traitsOf(bot, entity)('painting_variant')
  const index = typeof value === 'number' ? value : (value?.variantId ?? value?.id)
  const named = entity.title || keysOf(bot).get('minecraft:painting_variant')?.[index] || OLD_PAINTINGS[index]
  return named && bare(named).toLowerCase()
}

function nameOf (bot, entity) {
  if (entity.type === 'player' || entity.username) return entity.username || bot.uuidToUsername?.[entity.uuid]
  try {
    const custom = entity.getCustomName?.()
    return custom ? custom.toString() : undefined
  } catch (e) {
    return undefined
  }
}

function placeOf ({ name, position, vehicle: mount, id }) {
  if (name === 'leash_knot') return position.floored().offset(0.5, 0.375, 0.5)
  if (!mount?.position) return position
  return seatOn(
    mount,
    mount.position,
    mount.yaw || 0,
    (mount.passengers || []).findIndex(rider => rider.id === id)
  )
}

const HUNG = {
  painting: (bot, entity) => {
    const art = paintingArt(bot, entity)
    return art && { kind: 'painting', art, facing: traitsOf(bot, entity)('direction') }
  },
  item_frame: (bot, entity, { maps, names }) => {
    const item = itemIn(bot, entity)
    const map = item && maps.picture(item)
    const read = traitsOf(bot, entity)
    return {
      kind: 'frame',
      id: entity.name,
      facing: read('direction') ?? entity.objectData,
      turn: read('rotation') || 0,
      item: item && names.item(item),
      map: map?.id,
      drawn: map?.edition,
      picture: map && (() => map)
    }
  }
}
HUNG.glow_item_frame = HUNG.item_frame

function faceOf (bot, entity, read) {
  const worn = bot.players[entity.username]?.skinData
  const face = worn ? { skin: worn.url, slim: worn.model === 'slim', cape: worn.capeUrl } : facesIn(read('profile'))
  return { uuid: entity.uuid, ...face }
}

const HOLD = { offhand: 45, feet: 8, legs: 7, torso: 6, head: 5 }
const inMyHands = bot => [bot.heldItem, ...Object.values(HOLD).map(slot => bot.inventory.slots[slot])]

function standing (read) {
  const flags = read('client_flags')
  const poses = Object.entries(STAND_LIMBS).flatMap(([limb, follows]) => {
    const { pitch, yaw, roll } = read(`${limb}_pose`) || {}
    return pitch === undefined
      ? []
      : [limb, ...follows].map(part => [part, [pitch, yaw, roll].map(degrees => (degrees * Math.PI) / 180)])
  })
  return {
    armed: Boolean(flags & STAND_ARMS),
    footless: Boolean(flags & STAND_NO_BASE),
    poses: Object.fromEntries(poses)
  }
}

function describeEntity (bot, entity, { maps, names, holders }) {
  const own = entity === bot.entity
  const { x, y, z } = own ? entity.position : placeOf(entity)
  const at = { x, y, z }
  const key = keyOf(entity.id)
  const { name } = entity
  if (HUNG[name]) {
    const hung = HUNG[name](bot, entity, { maps, names })
    return hung && { key, at, ...hung }
  }
  const read = traitsOf(bot, entity)
  const id = entity.type === 'player' || name === 'mannequin' ? 'player' : name
  if (!id) return null
  const dropped = id === 'item' && itemIn(bot, entity)
  const equipment = own ? inMyHands(bot) : entity.equipment || []
  const holder = holders.get(entity.id)
  return {
    key,
    id,
    at,
    own,
    sits: Boolean(own ? bot.vehicle : entity.vehicle),
    ridden: isRidden(bot, entity),
    chested: read('chest') === true,
    leash: bot.entities[holder] ? keyOf(holder) : undefined,
    yaw: entity.yaw,
    headYaw: entity.headYaw ?? entity.yaw,
    pitch: entity.pitch,
    width: entity.width,
    height: entity.height,
    label: own ? undefined : nameOf(bot, entity),
    baby: isBaby(bot, entity),
    size: Number(read('size')) || 1,
    variant: variantOf(bot, id, read),
    wool: id === 'sheep' ? Number(read('wool')) || 0 : undefined,
    item: dropped ? names.item(dropped) : undefined,
    block: id === 'falling_block' ? names.falling(entity.objectData || 0).id : undefined,
    equipment: equipment.map(item => (item ? names.item(item) : null)),
    ...(id === 'armor_stand' ? standing(read) : {}),
    ...(id === 'player' ? faceOf(bot, entity, read) : {})
  }
}

const uuidIn = id =>
  Array.isArray(id) ? id.map(part => (part >>> 0).toString(16).padStart(8, '0')).join('') : id || ''
const storedIn = block => nbt.simplify(block.entity || { type: 'compound', value: {} })

function itemsInside (block) {
  return (storedIn(block).Items || []).map(({ Slot, id }) => ({ slot: Slot, id }))
}

function beaconBeam (position, names) {
  const around = [-1, 0, 1]
  const named = (x, y, z) => names.at(position.offset(x, y, z)).id
  if (!around.every(x => around.every(z => BEACON_BASE.test(named(x, -1, z))))) return null
  const [, dye] = named(0, 1, 0).match(/^(.+)_stained_glass/) || []
  return { kind: 'beam', height: TALLEST_BEAM - position.y, dye }
}

function writing (tile) {
  const [text] = tile.getSignText() || []
  const { front_text: front = {}, Color, GlowingText } = storedIn(tile)
  return text
    ? {
        kind: 'sign',
        lines: text.split('\n'),
        dye: front.color ?? Color,
        glow: Boolean(front.has_glowing_text ?? GlowingText)
      }
    : null
}

function portrait (tile) {
  const { profile, Owner, SkullOwner: owner = Owner ?? profile } = storedIn(tile)
  const uuid = uuidIn(owner?.id ?? owner?.Id)
  return { kind: 'head', uuid, ...facesIn({ ...owner, uuid }) }
}

function sewing (tile, names) {
  const patterns = patternsOn(storedIn(tile), names.dye)
  return patterns.length ? { kind: 'banner', patterns } : null
}

const TILES = [
  [/_banner$/, sewing],
  [/(^|_)(?<!hanging_)sign$/, writing],
  [/^player_(wall_)?head$/, portrait],
  [/_shelf$/, tile => ({ kind: 'shelf', items: itemsInside(tile) })]
]

function describeTile (bot, { chunkX, chunkZ, at: [lx, y, lz] }, { names, near }) {
  const position = new Vec3(chunkX * 16 + (lx & 15), y, chunkZ * 16 + (lz & 15))
  const { id, props } = names.at(position)
  const base = { key: `tile${position}`, at: { x: position.x, y, z: position.z } }
  if (id === 'beacon') {
    const beam = beaconBeam(position, names)
    return beam && { ...base, ...beam }
  }
  const [, describe] = (near && TILES.find(([ids]) => ids.test(id))) || []
  const about = describe?.(bot.blockAt(position), names)
  return about ? { ...base, props, ...about } : null
}

module.exports = { describeEntity, describeTile, isRidden, itemIn, paintingArt }
