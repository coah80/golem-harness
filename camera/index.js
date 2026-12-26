const { PNG } = require('pngjs')
const Lens = require('./lens')
const biomeTable = require('./biometable')
const openMaps = require('./maps')
const openTerrain = require('./terrain')
const openThings = require('./things')
const placeOutside = require('./outside')
const { isRidden, itemIn, paintingArt } = require('./sightings')
const { keysOf } = require('./variants')
const openNames = require('../versions/names')
const { isBaby } = require('../versions/traits')

const LOOK_EVERY = 50
const THINGS_EVERY = 100
const TILES_EVERY = 1000
const SKY_EVERY = 1000
const LINGER = 30000
const FIRST_PATIENCE = 20000
const PATIENCE = 4000
const EYES = 1.62

module.exports = function openCamera (bot, { renderer, looks, skins, range = 8, log = console.log }) {
  const biomes = biomeTable(bot)
  const maps = openMaps(bot._client)
  keysOf(bot)
  let [lens, timers, resting, names, waiting] = [null, [], null, null, 0]
  const tell = (head, body) => lens?.tell(head, body)
  const terrain = openTerrain(bot, tell, () => names)
  const things = openThings(bot, tell, { maps, skins, names: () => names, crowded: () => lens?.crowded })
  let lately = ''

  const guarded = work => () => {
    try {
      if (bot.entity?.position) work()
    } catch (e) {
      if (e.message !== lately) log(`[camera] ${e.stack}`)
      lately = e.message
    }
  }

  const lookAround = () => {
    const {
      position: { x, y, z },
      yaw,
      pitch,
      eyeHeight
    } = bot.entity
    tell({ do: 'sight', x, y, z, yaw, pitch, eyes: eyeHeight || EYES })
  }

  const watchSky = () =>
    tell({ do: 'hour', time: bot.time.timeOfDay, day: bot.time.day, age: bot.time.age, wet: bot.rainState })

  const sleep = () => {
    timers.forEach(clearInterval)
    timers = []
    terrain.close()
  }

  const close = () => {
    clearTimeout(resting)
    sleep()
    lens?.close()
    lens = null
  }

  const show = () => {
    sleep()
    names = openNames(bot)
    things.open()
    tell({ do: 'open', range, ...looks() })
    tell({ do: 'biomes', biomes: biomes() })
    tell({ do: 'scene', world: String(bot.game?.dimension || 'overworld') })
    const views = [
      [lookAround, LOOK_EVERY],
      [things.creatures, THINGS_EVERY],
      [things.tiles, TILES_EVERY],
      [watchSky, SKY_EVERY]
    ]
    for (const [work] of views) guarded(work)()
    terrain.open()
    timers = views.map(([work, every]) => setInterval(guarded(work), every))
  }

  const wake = () => {
    clearTimeout(resting)
    if (lens) return PATIENCE
    lens = new Lens(renderer, {
      onTrouble: text => log(`[camera] ${text}`),
      onExit: reason => {
        if (!reason) return
        log(`[camera] ${reason}`)
        sleep()
        lens = null
      }
    })
    show()
    return FIRST_PATIENCE
  }

  bot.on('respawn', () => {
    if (lens)
      setTimeout(() => {
        if (lens) show()
      }, THINGS_EVERY)
  })
  bot.on('end', close)

  const worn = entity => (entity.equipment || []).filter(Boolean).map(({ name }) => name)
  const KINDS = {
    armor_stand: entity => ({ wearing: worn(entity) }),
    happy_ghast: entity => ({
      baby: isBaby(bot, entity),
      harness: worn(entity).find(name => name.endsWith('_harness')),
      ridden: isRidden(bot, entity)
    }),
    item_frame: entity => ({ holds: itemIn(bot, entity)?.name || null }),
    painting: entity => ({ shows: paintingArt(bot, entity) })
  }
  KINDS.glow_item_frame = KINDS.item_frame

  return {
    aboutItem: item => (item.name === 'filled_map' ? { map: maps.mapId(item), filled: maps.filled(item) } : {}),
    close,
    describe: entity => (KINDS[entity.name] ? { id: entity.id, ...KINDS[entity.name](entity) } : {}),
    mapPicture: item => {
      const { width, height, data } = maps.picture(item) || {}
      return data && PNG.sync.write({ width, height, data })
    },
    async frame ({ facts, still, outside, ...about }) {
      if (!bot.entity?.position) throw new Error('not in the world yet')
      const patience = wake()
      guarded(lookAround)()
      if (facts) tell({ do: 'hud', ...facts })
      if (outside) about.outside = placeOutside(bot, outside)
      waiting++
      try {
        const care = still ? { sharp: true, patience } : { smooth: true }
        return await lens.frame({ ...about, hud: Boolean(facts), ...care })
      } finally {
        if (!--waiting) resting = setTimeout(close, LINGER)
      }
    },
    refresh: () => {
      if (lens) show()
    }
  }
}
