const { blocks, items } = require('minecraft-data/minecraft-data/data/pc/common/legacy.json')
const DYES = require('./dyes')

const anyOf = (...lines) => lines.join(' ').split(' ').join('|')
const FIRST_MADE = 0x10000
const SIDES = { north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] }
const AROUND = { ...SIDES, up: [0, 1, 0], down: [0, -1, 0] }
const LEFT_OF = { north: 'west', west: 'south', south: 'east', east: 'north' }
const RIGHT_OF = { north: 'east', east: 'south', south: 'west', west: 'north' }
const BEHIND = { north: 'south', south: 'north', west: 'east', east: 'west' }
const HEADS = ['skeleton_skull', 'wither_skeleton_skull', 'zombie_head', 'player_head', 'creeper_head', 'dragon_head']
const HELD_ALOOF = new RegExp(
  anyOf(
    'barrier melon pumpkin leaves shulker_box piston slab stairs glass ice$ glowstone sea_lantern',
    'beacon cauldron slime farmland path spawner tnt'
  )
)
const SHAPED = new RegExp(
  `^(air|water|lava|.*(${anyOf(
    'sapling grass fern flower tulip orchid allium bluet daisy poppy dandelion mushroom torch rail',
    'wire lever button plate sign door gate fence wall pane bars ladder vine snow carpet bed cake',
    'repeater comparator chest anvil skull head banner pot hopper stand rod portal stem wheat',
    'carrots potatoes beetroots wart cocoa cactus cane web fire tripwire hook dragon_egg table_top',
    'daylight_detector enchanting_table lily_pad plant structure_void bush'
  )}))$`
)
const POWERS = new RegExp(
  anyOf(
    'redstone_torch redstone_wall_torch redstone_block lever button pressure_plate tripwire_hook',
    'trapped_chest daylight_detector comparator observer detector_rail redstone_wire'
  )
)

function read (text) {
  const [, id, listed] = text.match(/^(?:minecraft:)?([^[]+)(?:\[(.*)\])?$/)
  return {
    id,
    props: Object.fromEntries(
      (listed || '')
        .split(',')
        .filter(Boolean)
        .map(pair => pair.split('='))
    )
  }
}

const dye = damage => DYES[15 - damage]
const isFull = ({ id, props }) => props.type === 'double' || (!SHAPED.test(id) && !HELD_ALOOF.test(id))
const isStairs = ({ id }) => id.endsWith('_stairs')
const axisOf = facing => (facing === 'north' || facing === 'south' ? 'z' : 'x')
const sides = joins => props => at => {
  const joined = Object.fromEntries(Object.keys(SIDES).map(side => [side, String(joins(at(side), side))]))
  return { ...props, ...joined }
}

function stairShape ({ props }, at) {
  const { facing, half } = props
  const turns = block => isStairs(block) && block.props.half === half && axisOf(block.props.facing) !== axisOf(facing)
  const differs = side => {
    const block = at(side)
    return !isStairs(block) || block.props.facing !== facing || block.props.half !== half
  }
  const ahead = at(facing)
  if (turns(ahead) && differs(BEHIND[ahead.props.facing]))
    return ahead.props.facing === LEFT_OF[facing] ? 'outer_left' : 'outer_right'
  const behind = at(BEHIND[facing])
  if (turns(behind) && differs(behind.props.facing))
    return behind.props.facing === LEFT_OF[facing] ? 'inner_left' : 'inner_right'
  return 'straight'
}

function wireSide (at, side) {
  const beside = at(side)
  const roofed = isFull(at('up'))
  if (!roofed && isFull(beside) && at(side, 'up').id === 'redstone_wire') return 'up'
  const repeats = beside.id === 'repeater' && axisOf(beside.props.facing) === axisOf(side)
  if (repeats || POWERS.test(beside.id)) return 'side'
  return !isFull(beside) && at(side, 'down').id === 'redstone_wire' ? 'side' : 'none'
}

const joinsFence = (own, { id }) =>
  id.endsWith('_fence_gate') ||
  (id.endsWith('_fence') && (id === 'nether_brick_fence') === (own.id === 'nether_brick_fence'))
const alike =
  pattern =>
  ({ id }) =>
    pattern.test(id)
const JOINS = [
  [/(^|_)fence$/, own => sides(it => joinsFence(own, it) || isFull(it))(own.props)],
  [/glass_pane$|^iron_bars$/, own => sides(it => /pane$|^iron_bars$|glass$/.test(it.id) || isFull(it))(own.props)],
  [
    /_wall$/,
    own => at => {
      const props = sides(it => /_wall$|_fence_gate$/.test(it.id) || isFull(it))(own.props)(at)
      const { north, south, west, east } = props
      const runs = north === south && west === east && north !== west
      return { ...props, up: String(!runs || at('up').id !== 'air') }
    }
  ],
  [/_stairs$/, own => at => ({ ...own.props, shape: stairShape(own, at) })],
  [
    /^redstone_wire$/,
    own => at => ({ ...own.props, ...Object.fromEntries(Object.keys(SIDES).map(side => [side, wireSide(at, side)])) })
  ],
  [
    /^(grass_block|podzol|mycelium)$/,
    own => at => ({ ...own.props, snowy: String(/^snow(_block)?$/.test(at('up').id)) })
  ],
  [
    /^(trapped_)?chest$/,
    own => at => {
      const { facing } = own.props
      const type =
        at(RIGHT_OF[facing]).id === own.id ? 'left' : at(LEFT_OF[facing]).id === own.id ? 'right' : 'single'
      return { ...own.props, type }
    }
  ],
  [/^vine$/, own => at => ({ ...own.props, up: String(isFull(at('up'))) })],
  [/^tripwire$/, own => sides(alike(/^tripwire(_hook)?$/))(own.props)],
  [
    /^chorus_plant$/,
    own => at =>
      Object.fromEntries(
        Object.keys(AROUND).map(side => [
          side,
          String(/^chorus_/.test(at(side).id) || (side === 'down' && at(side).id === 'end_stone'))
        ])
      )
  ],
  [
    /_fence_gate$/,
    own => at => {
      const { facing } = own.props
      return {
        ...own.props,
        in_wall: String([LEFT_OF[facing], RIGHT_OF[facing]].some(side => at(side).id.endsWith('_wall')))
      }
    }
  ]
]

function door (own, at) {
  const [lower, upper] = own.props.half === 'upper' ? [at('down'), own] : [own, at('up')]
  if (lower.id !== upper.id) return own
  const { facing, open } = lower.props
  const { hinge, powered } = upper.props
  return { id: own.id, props: { ...own.props, facing, open, hinge, powered } }
}

function stem (own, at) {
  const fruit = own.id.replace('_stem', '')
  const facing = own.props.age === '7' && Object.keys(SIDES).find(side => at(side).id === fruit)
  return facing ? { id: `attached_${own.id}`, props: { facing } } : own
}

module.exports = function legacyNames (registry) {
  const known = new Map()
  const made = new Map()
  const madeBy = []

  const plain = state => {
    if (!known.has(state)) {
      const [type, meta] = [state >> 4, state & 15]
      const text = blocks[`${type}:${meta}`] || blocks[`${type}:0`] || registry.blocks[type]?.name || 'air'
      known.set(state, read(text))
    }
    return known.get(state)
  }

  const potted = ({ Item: kind, Data: meta = 0 }) => {
    const name = String(kind || '').replace('minecraft:', '')
    const type = typeof kind === 'number' ? kind : registry.blocksByName[name]?.id
    const plant = blocks[`${type}:${meta}`] && read(blocks[`${type}:${meta}`]).id
    return { id: type && plant ? `potted_${plant}` : 'flower_pot', props: {} }
  }

  const STORED = [
    [/_bed$/, (own, { color = 14 }) => ({ ...own, id: `${DYES[color]}_bed` })],
    [/_banner$/, (own, { Base = 15 }) => ({ ...own, id: own.id.replace('white', dye(Base)) })],
    [
      /_(skull|head)$/,
      (own, { SkullType = 0, Rot = 0 }) => {
        const id = HEADS[SkullType] || HEADS[0]
        const wall = own.props.facing
        return wall
          ? { id: id.replace(/_(skull|head)$/, '_wall_$1'), props: own.props }
          : { id, props: { rotation: String(Rot) } }
      }
    ],
    [/^(potted_.*|flower_pot)$/, (own, stored) => potted(stored)]
  ]

  const finished = (own, at, stored) => {
    if (own.id.endsWith('_door')) return door(own, at)
    if (/^(pumpkin|melon)_stem$/.test(own.id)) return stem(own, at)
    if (own.props.half === 'upper' && at('down').props.half === 'lower')
      return { id: at('down').id, props: own.props }
    const [, remember] = STORED.find(([names]) => names.test(own.id)) || []
    if (remember) return remember(own, stored() || {})
    const [, join] = JOINS.find(([names]) => names.test(own.id)) || []
    return join ? { id: own.id, props: join(own)(at) } : own
  }

  const isUnfinished = own =>
    own.unfinished ??
    (own.unfinished =
      own.props.half !== undefined ||
      /_stem$/.test(own.id) ||
      [...JOINS, ...STORED].some(([names]) => names.test(own.id)))

  const block = state => ({ shapes: [], ...(state >= FIRST_MADE ? madeBy[state - FIRST_MADE] : plain(state)) })

  return {
    block,
    dye,
    falling: data => block(((data & 0xfff) << 4) | (data >> 12)),
    item: item => read(items[`${item.type}:${item.metadata}`] || items[`${item.type}:0`] || item.name).id,
    settle (state, stateAt, stored) {
      const own = plain(state)
      if (!isUnfinished(own)) return state
      const at = (...way) => {
        const [x, y, z] = way.map(side => AROUND[side]).reduce((sum, step) => sum.map((n, i) => n + step[i]))
        return plain(stateAt(x, y, z))
      }
      const block = finished(own, at, stored)
      if (block === own) return state
      const key = `${block.id}|${JSON.stringify(block.props)}`
      if (!made.has(key)) {
        made.set(key, FIRST_MADE + madeBy.length)
        madeBy.push({ id: block.id, props: block.props })
      }
      return made.get(key)
    }
  }
}
