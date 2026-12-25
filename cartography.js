const fs = require('fs')
const path = require('path')
const { goals } = require('mineflayer-pathfinder')

const MAP = 0
const EXTRA = 1
const RESULT = 2
const EXTRAS = { zoom: 'paper', copy: 'map', lock: 'glass_pane' }

module.exports = (app, bot, { ok, err, recount, mapNumber, mapPicture }) => {
  const inBag = (table, test) => table.slots.findIndex((item, slot) => slot > RESULT && item && test(item))

  async function moveOne (table, from, to) {
    await bot.clickWindow(from, 0, 0)
    await bot.clickWindow(to, 1, 0)
    if (table.selectedItem) await bot.clickWindow(from, 0, 0)
  }

  async function workOn (table, number, extra) {
    const map = inBag(table, item => item.name === 'filled_map' && mapNumber(item) === number)
    if (map < 0) throw new Error(`map ${number} is not in my bag`)
    const supply = inBag(table, item => item.name === extra)
    if (supply < 0) throw new Error(`no ${extra} in my bag`)
    await moveOne(table, map, MAP)
    await moveOne(table, supply, EXTRA)
    await bot.waitForTicks(6)
    if (!table.slots[RESULT]) throw new Error(`the table will not take that map with ${extra}`)
    const free = table.firstEmptyInventorySlot()
    if (free == null) throw new Error('no room in my bag')
    await bot.clickWindow(RESULT, 0, 0)
    await bot.clickWindow(free, 0, 0)
    await bot.waitForTicks(6)
    return mapNumber(table.slots[free])
  }

  app.get('/readmap', (req, res) => {
    const map = bot.inventory.items().find(item => item.name === 'filled_map' && mapNumber(item) === parseInt(req.query.map))
    const picture = map && mapPicture(map)
    if (!picture) return err(res, new Error(map ? 'nothing drawn on it yet, hold it first' : 'that map is not in my bag'))
    const file = path.join(__dirname, 'map.png')
    fs.writeFileSync(file, Buffer.from(picture.split(',')[1], 'base64'))
    ok(res, { file: 'map.png' })
  })

  app.get('/cartography', async (req, res) => {
    let table
    try {
      const extra = EXTRAS[req.query.do]
      let number = parseInt(req.query.map)
      if (!extra || isNaN(number)) return err(res, new Error('need map=<number> and do=zoom, copy or lock'))
      const block = bot.findBlock({ matching: bot.registry.blocksByName.cartography_table.id, maxDistance: 16 })
      if (!block) return err(res, new Error('no cartography table within 16'))
      const { x, y, z } = block.position
      await bot.pathfinder.goto(new goals.GoalNear(x, y, z, 2))
      table = await bot.openBlock(block)
      const times = parseInt(req.query.times) || 1
      for (let n = 0; n < times; n++) number = await workOn(table, number, extra)
      ok(res, { map: number, did: req.query.do, times })
    } catch (e) {
      err(res, e)
    } finally {
      if (table) {
        for (const slot of [MAP, EXTRA]) if (table.slots[slot]) await bot.putAway(slot).catch(() => {})
        table.close()
        await recount()
      }
    }
  })
}
