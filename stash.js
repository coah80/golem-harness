const fs = require('fs')
const path = require('path')
const { Vec3 } = require('vec3')

const FILE = path.join(__dirname, 'stash.json')
const HOLDER = /chest$|^barrel$|shulker_box$|^hopper$|^dispenser$|^dropper$/
const LEFT_HALF = { north: [-1, 0], east: [0, -1], south: [1, 0], west: [0, 1] }

module.exports = (app, bot, { ok, err }) => {
  const stash = new Map(fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : [])
  let clicked = null
  let open = null

  const place = at => `${bot.game.dimension} ${at.x} ${at.y} ${at.z}`

  function leftHalf (block) {
    const { type, facing } = block.getProperties()
    if (type !== 'right') return block.position
    const [x, z] = LEFT_HALF[facing]
    return block.position.offset(x, 0, z)
  }

  function write (window) {
    const inside = window.slots.slice(0, window.inventoryStart)
    const items = {}
    for (const item of inside.filter(Boolean)) items[item.name] = (items[item.name] || 0) + item.count
    stash.set(place(open), { items, free: inside.filter(item => !item).length, seen: new Date().toISOString().slice(0, 16) })
    fs.writeFileSync(FILE, JSON.stringify([...stash], null, 1))
  }

  bot.once('spawn', () => {
    const activate = bot.activateBlock
    bot.activateBlock = (block, ...rest) => {
      clicked = HOLDER.test(block.name) ? leftHalf(block) : null
      return activate(block, ...rest)
    }
  })
  bot.on('windowOpen', () => {
    open = clicked
    clicked = null
  })
  bot.on('windowClose', window => {
    if (open && window) write(window)
    open = null
  })
  bot.on('blockUpdate', (was, now) => {
    if (was && HOLDER.test(was.name) && !HOLDER.test(now.name) && stash.delete(place(was.position))) {
      fs.writeFileSync(FILE, JSON.stringify([...stash], null, 1))
    }
  })

  app.get('/stash', (req, res) => {
    try {
      const wanted = new RegExp(req.query.item || '.')
      const here = bot.entity.position
      const found = [...stash].map(([where, { items, free, seen }]) => {
        const [dimension, ...at] = where.split(' ')
        const [x, y, z] = at.map(Number)
        const near = dimension === bot.game.dimension && { dist: Math.round(here.distanceTo(new Vec3(x, y, z))) }
        const held = Object.fromEntries(Object.entries(items).filter(([name]) => wanted.test(name)))
        return { at: [x, y, z], ...(near || { dimension }), items: held, free, seen }
      }).filter(({ items, free }) => req.query.item ? Object.keys(items).length : !req.query.free || free >= +req.query.free)
      ok(res, { chests: found.sort((a, b) => (a.dist ?? Infinity) - (b.dist ?? Infinity)) })
    } catch (e) { err(res, e) }
  })
}
