const { Vec3 } = require('vec3')
const itemsOf = require('prismarine-item')
const { traitsOf } = require('./versions/traits')

const FRAME = /^(glow_)?item_frame$/
const FACING = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]].map(side => new Vec3(...side))
const REACH = 3

module.exports = (app, bot, { ok, err, traits }) => {
  const eye = () => bot.entity.position.offset(0, bot.entity.eyeHeight ?? 1.62, 0)
  const rest = ms => new Promise(resolve => setTimeout(resolve, ms))
  const shown = entity => {
    const raw = traitsOf(bot, entity)('item')
    const item = raw && itemsOf(bot.registry).fromNotch(raw)
    return item ? { item: item.name, ...traits(item) } : {}
  }
  const cellOf = entity => entity.position.floored()
  const middleOf = entity => {
    const facing = FACING[traitsOf(bot, entity)('direction')] || new Vec3(0, 0, 0)
    return cellOf(entity).offset(0.5, 0.5, 0.5).minus(facing.scaled(0.45))
  }
  const away = entity => middleOf(entity).distanceTo(eye())
  const inSight = entity => {
    const way = middleOf(entity).minus(eye())
    return !bot.world.raycast(eye(), way.clone().normalize(), way.norm() - 0.05)
  }
  const inReach = entity => away(entity) <= REACH
  const near = radius => Object.values(bot.entities)
    .filter(entity => FRAME.test(entity.name) && away(entity) <= radius && inSight(entity))
    .sort((a, b) => away(a) - away(b))
  const describe = entity => ({ id: entity.id, at: cellOf(entity), ...shown(entity) })
  const still = entity => bot.entities[entity.id] === entity
  const until = async (done, ms = 1500) => {
    for (const end = Date.now() + ms; !done() && Date.now() < end;) await rest(50)
    return done()
  }
  const face = async entity => {
    await bot.lookAt(middleOf(entity), true)
    await bot.waitForTicks(2)
  }

  app.get('/frames', (req, res) => {
    const frames = near(Number(req.query.radius) || 6).map(entity => ({ ...describe(entity), reach: inReach(entity) }))
    ok(res, { count: frames.length, frames })
  })

  app.get('/unhang', async (req, res) => {
    try {
      const { item, frames } = req.query
      const taken = []
      const missed = []
      for (const entity of near(REACH).filter(entity => !item || shown(entity).item === item)) {
        const was = describe(entity)
        if (!frames && !was.item) continue
        while (still(entity) && (shown(entity).item || frames)) {
          const full = shown(entity).item
          await face(entity)
          bot.attack(entity)
          if (!await until(() => !still(entity) || (full && !shown(entity).item))) break
        }
        const down = !still(entity) || (!frames && !shown(entity).item)
        ;(down ? taken : missed).push(was)
      }
      ok(res, { taken, missed })
    } catch (e) { err(res, e) }
  })

  app.get('/hang', async (req, res) => {
    try {
      const { slot, x, y, z } = req.query
      const held = bot.inventory.slots[Number(slot)]
      if (!held) throw new Error(`nothing in slot ${slot}`)
      const cell = new Vec3(Number(x), Number(y), Number(z))
      const entity = near(REACH).find(one => cellOf(one).equals(cell))
      if (!entity) throw new Error('no frame within reach there')
      if (shown(entity).item) throw new Error(`that frame already shows ${shown(entity).item}`)
      await bot.equip(held, 'hand')
      await face(entity)
      await bot.activateEntity(entity)
      if (!await until(() => shown(entity).item)) throw new Error('the frame stayed empty')
      ok(res, { hung: describe(entity) })
    } catch (e) { err(res, e) }
  })
}
