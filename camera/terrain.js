const { Vec3 } = require('vec3')
const lightOf = require('./light')

const SIDE = 16
const BUDGET = 8
const QUIET = 600
const MOST_SMALL_STATE = 0xffff
const BESIDE = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1]
]
const NEXT_DOOR = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1]
]

const soon = work => setImmediate(work)
const bytesOf = array => Buffer.from(array.buffer, array.byteOffset, array.byteLength)

function sectionStates (column, index, minY) {
  const stored = column.sections?.[index]
  if (stored === null || stored?.solidBlockCount === 0) return null
  const single = stored?.data?.value
  const states = new Uint32Array(SIDE ** 3)
  if (single !== undefined) states.fill(single)
  else {
    const at = new Vec3(0, 0, 0)
    for (let i = 0; i < states.length; i++) {
      at.x = i & 15
      at.z = (i >> 4) & 15
      at.y = minY + index * SIDE + (i >> 8)
      states[i] = column.getBlockStateId(at)
    }
  }
  return states.some(Boolean) ? states : null
}

function sectionBiomes (column, minY, height) {
  const biomes = new Uint16Array((height / 4) * SIDE)
  for (let i = 0; i < biomes.length; i++) {
    biomes[i] = column.getBiome({ x: (i & 3) * 4 + 2, y: minY + (i >> 4) * 4, z: ((i >> 2) & 3) * 4 + 2 })
  }
  return biomes
}

module.exports = function openTerrain (bot, tell, names) {
  const waiting = new Map()
  const stirred = new Map()
  let told = new Set()
  let awake = false
  let stale = false
  let rest = null

  const learn = arrays => {
    const states = []
    for (const array of arrays) {
      for (const state of new Set(array)) {
        if (!state || told.has(state)) continue
        told.add(state)
        states.push({ state, ...names().block(state) })
      }
    }
    if (states.length) tell({ do: 'learn', states })
  }

  const settle = (states, cx, bottom, cz) => {
    for (let i = 0; i < states.length; i++) {
      if (states[i])
        states[i] = names().settled(states[i], cx * SIDE + (i & 15), bottom + (i >> 8), cz * SIDE + ((i >> 4) & 15))
    }
  }

  const change = (x, y, z) => {
    const state = names().settled(names().stateAt(x, y, z), x, y, z)
    learn([[state]])
    tell({ do: 'block', x, y, z, state })
  }

  const mend = (cx, cz, minY, height) => {
    for (const [dx, dz] of NEXT_DOOR) {
      if (!bot.world.getColumn(cx + dx, cz + dz)) continue
      for (let i = 0; i < SIDE; i++) {
        const x = dx ? (cx + dx) * SIDE + (dx > 0 ? 0 : 15) : cx * SIDE + i
        const z = dz ? (cz + dz) * SIDE + (dz > 0 ? 0 : 15) : cz * SIDE + i
        for (let y = minY; y < minY + height; y++) {
          const state = names().stateAt(x, y, z)
          if (state && names().settled(state, x, y, z) !== state) change(x, y, z)
        }
      }
    }
  }

  const send = (x, z) => {
    const column = bot.world.getColumn(x, z)
    if (!column) return
    const minY = column.minY ?? 0
    const height = column.worldHeight ?? 256
    const sections = Array.from({ length: height / SIDE }, (_, index) => sectionStates(column, index, minY))
    if (names().joins)
      sections.forEach((states, index) => {
        if (states) settle(states, x, minY + index * SIDE, z)
      })
    const packed = sections.map(states =>
      states && !states.some(state => state > MOST_SMALL_STATE) ? Uint16Array.from(states) : states
    )
    const kept = packed.filter(Boolean)
    learn(kept)
    const widths = packed.map(states => (states ? states.BYTES_PER_ELEMENT : 0))
    const { lights, body } = lightOf(column, sections.length)
    tell(
      { do: 'column', x, z, minY, sections: widths, lights },
      Buffer.concat([...body, ...[...kept, sectionBiomes(column, minY, height)].map(bytesOf)])
    )
    if (names().joins) mend(x, z, minY, height)
  }

  const relight = (x, z) => {
    const column = bot.world.getColumn(x, z)
    if (!awake || !column || waiting.has(`${x},${z}`)) return
    const { lights, body } = lightOf(column, (column.worldHeight ?? 256) / SIDE)
    tell({ do: 'light', x, z, lights }, Buffer.concat(body))
  }

  const calm = () => {
    const { x, z } = bot.entity.position
    if (bot.world.getColumn(Math.floor(x) >> 4, Math.floor(z) >> 4)) tell({ do: 'arriving', more: false })
    else rest = setTimeout(calm, QUIET)
  }

  const deliver = () => {
    if (!awake) return
    const until = Date.now() + BUDGET
    const { x, z } = bot.entity.position
    const far = at => Math.hypot(at.x * SIDE - x, at.z * SIDE - z)
    for (const at of [...waiting.values()].sort((a, b) => far(a) - far(b))) {
      waiting.delete(`${at.x},${at.z}`)
      send(at.x, at.z)
      if (Date.now() > until) break
    }
    if (waiting.size) return soon(deliver)
    if (stale) tell({ do: 'stirred', places: [...stirred.values()].flatMap(places => [...places.values()]) })
    stale = false
    rest = setTimeout(calm, QUIET)
  }

  const note = ({ x, y, z }) => {
    const column = `${x >> 4},${z >> 4}`
    if (!stirred.has(column)) stirred.set(column, new Map())
    stirred.get(column).set(`${x},${y},${z}`, { x, y, z })
  }

  const expect = (x, z) => {
    if (!awake) return
    if (!waiting.size) {
      clearTimeout(rest)
      soon(deliver)
      tell({ do: 'arriving', more: true })
    }
    waiting.set(`${x},${z}`, { x, z })
  }

  bot.on('chunkColumnLoad', ({ x, z }) => {
    stirred.delete(`${x >> 4},${z >> 4}`)
    expect(x >> 4, z >> 4)
  })
  bot.on('chunkColumnUnload', ({ x, z }) => {
    stirred.delete(`${x >> 4},${z >> 4}`)
    waiting.delete(`${x >> 4},${z >> 4}`)
    if (awake) tell({ do: 'forget', x: x >> 4, z: z >> 4 })
  })
  bot.on('blockUpdate', (before, after) => {
    if (!after) return
    note(after.position)
    if (!awake) return
    const { x, y, z } = after.position
    change(x, y, z)
    if (names().joins) for (const [dx, dy, dz] of BESIDE) change(x + dx, y + dy, z + dz)
  })

  bot._client.on('update_light', ({ chunkX, chunkZ }) => {
    if (awake) setImmediate(() => relight(chunkX, chunkZ))
  })

  bot._client.on('tile_entity_data', ({ location }) => {
    if (!awake || !location || !names().joins || !bot.world.getColumn(location.x >> 4, location.z >> 4)) return
    setImmediate(() => change(location.x, location.y, location.z))
  })

  return {
    open () {
      awake = true
      stale = true
      told = new Set()
      tell({ do: 'arriving', more: true })
      rest = setTimeout(calm, QUIET)
      for (const { chunkX, chunkZ } of bot.world.getColumns()) expect(Number(chunkX), Number(chunkZ))
    },
    close () {
      awake = false
      clearTimeout(rest)
      waiting.clear()
    }
  }
}
