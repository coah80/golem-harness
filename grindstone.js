const PLAYER_SLOTS_START = 3
const INVENTORY_SHIFT = 6

module.exports = (app, bot, { ok, err, goals, recount }) => {
  const magic = item => (item?.enchants || []).map(e => `${e.name} ${e.lvl}`)

  app.get('/grind', async (req, res) => {
    let stone
    try {
      const { item: name, slot } = req.query
      if (!name || !slot) throw new Error('item and slot required, grinding cannot be undone')
      const block = bot.findBlock({ matching: bot.registry.blocksByName.grindstone.id, maxDistance: 16 })
      if (!block) throw new Error('no grindstone within 16')
      await bot.pathfinder.goto(new goals.GoalNear(block.position.x, block.position.y, block.position.z, 2))
      const xpBefore = bot.experience.points
      stone = await bot.openBlock(block)
      const from = parseInt(slot) - INVENTORY_SHIFT
      const item = from >= PLAYER_SLOTS_START && stone.slots[from]
      if (!item || item.name !== name) throw new Error(`slot ${slot} holds no ${name}`)
      const lost = magic(item)
      if (!lost.length) throw new Error(`that ${name} has no enchantments`)
      await bot.clickWindow(from, 0, 0)
      await bot.clickWindow(0, 0, 0)
      await bot.waitForTicks(6)
      if (!stone.slots[2]) throw new Error('the grindstone makes nothing of that')
      await bot.clickWindow(2, 0, 0)
      await bot.clickWindow(from, 0, 0)
      await bot.waitForTicks(10)
      ok(res, { ground: name, lost, left: magic(stone.slots[from]), xpGained: bot.experience.points - xpBefore, myLevel: bot.experience.level })
    } catch (e) { err(res, e) } finally {
      if (stone) {
        if (stone.slots[0]) try { await bot.putAway(0) } catch (e) {}
        try { stone.close() } catch (e) {}
        await recount()
      }
    }
  })
}
