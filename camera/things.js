const { describeEntity, describeTile } = require('./sightings')

const CREATURE_RANGE = 96
const TILE_CHUNKS = 4

function followLeads (bot) {
  const holders = new Map()
  bot._client.on('attach_entity', ({ entityId, vehicleId, leash }) => {
    if (leash === false) return
    if (vehicleId > 0) holders.set(entityId, vehicleId)
    else holders.delete(entityId)
  })
  bot.on('entityGone', ({ id }) => holders.delete(id))
  return holders
}

module.exports = function openThings (bot, tell, { maps, skins, names, crowded }) {
  const holders = followLeads(bot)
  let shown = new Map()
  let dressed = new Set()

  const dress = thing => {
    if (thing.owner) Object.assign(thing, skins.faceOf(thing.owner))
    delete thing.owner
    for (const part of ['skin', 'cape']) {
      const texture = thing[part] && skins.wear(thing[part])
      delete thing[part]
      if (!texture) continue
      thing[part] = `golem:${part}/${texture.hash}`
      if (dressed.has(thing[part])) continue
      dressed.add(thing[part])
      tell({ do: 'skin', id: thing[part] }, texture.png)
    }
  }

  const show = (sightings, belongs) => {
    const [fresh, moves] = [[], []]
    const present = new Set(sightings.map(({ key }) => key))
    for (const { picture, ...thing } of sightings) {
      dress(thing)
      const { at, yaw, headYaw, pitch, ...looks } = thing
      const [form, place] = [
        JSON.stringify(thing.kind ? { ...looks, at } : looks),
        JSON.stringify([at, yaw, headYaw, pitch])
      ]
      const before = shown.get(thing.key)
      if (before && before.form !== form && picture && crowded()) continue
      if (before?.form !== form) {
        if (picture) {
          const { data, ...about } = picture()
          tell({ do: 'picture', ...about }, data)
        }
        fresh.push(thing)
      } else if (before.place !== place && !thing.kind) moves.push({ key: thing.key, at, yaw, headYaw, pitch })
      shown.set(thing.key, { form, place, belongs })
    }
    const gone = [...shown.keys()].filter(key => shown.get(key).belongs === belongs && !present.has(key))
    for (const key of gone) shown.delete(key)
    if (fresh.length || gone.length) tell({ do: 'things', things: fresh, gone })
    if (moves.length) tell({ do: 'moved', moves })
  }

  return {
    open () {
      shown = new Map()
      dressed = new Set()
    },
    creatures () {
      const near = Object.values(bot.entities).filter(
        entity => entity.position?.distanceTo(bot.entity.position) < CREATURE_RANGE
      )
      show(
        near.map(entity => describeEntity(bot, entity, { maps, holders, names: names() })).filter(Boolean),
        'creatures'
      )
    },
    tiles () {
      const [cx, cz] = [Math.floor(bot.entity.position.x) >> 4, Math.floor(bot.entity.position.z) >> 4]
      const isNear = ({ chunkX, chunkZ }) => Math.max(Math.abs(chunkX - cx), Math.abs(chunkZ - cz)) <= TILE_CHUNKS
      const tiles = bot.world
        .getColumns()
        .flatMap(({ chunkX, chunkZ, column }) =>
          Object.entries(column.blockEntities || {}).map(([at, tile]) => ({
            chunkX: Number(chunkX),
            chunkZ: Number(chunkZ),
            at: at.split(',').map(Number),
            tile
          }))
        )
      show(
        tiles.map(tile => describeTile(bot, tile, { names: names(), near: isNear(tile) })).filter(Boolean),
        'tiles'
      )
    }
  }
}
