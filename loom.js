const BANNER = 0
const DYE = 1
const PATTERN = 2
const OUTPUT = 3
const SHIFT_CLICK = 1
const ANSWER_TICKS = 4

module.exports = (app, bot, { ok, err, goals, recount }) => {
  async function load (loom, name, slot) {
    const stack = loom.slots.slice(loom.inventoryStart).find(i => i && i.name === name)
    if (!stack) throw new Error(`no ${name} in the bag`)
    await bot.transfer({
      window: loom,
      itemType: stack.type,
      metadata: null,
      count: 1,
      sourceStart: loom.inventoryStart,
      sourceEnd: loom.inventoryEnd,
      destStart: slot,
      destEnd: slot + 1
    })
  }

  app.get('/loom', async (req, res) => {
    let loom
    try {
      const { banner, dye, pattern, choice = 0 } = req.query
      if (!banner || !dye) throw new Error('need banner= and dye=, and pattern= for a banner pattern item')
      const block = bot.findBlock({ matching: bot.registry.blocksByName.loom.id, maxDistance: 8 })
      if (!block) throw new Error('no loom within 8')
      await bot.pathfinder.goto(new goals.GoalNear(block.position.x, block.position.y, block.position.z, 2))
      loom = await bot.openBlock(block)
      await load(loom, banner, BANNER)
      await load(loom, dye, DYE)
      if (pattern) await load(loom, pattern, PATTERN)
      await bot.waitForTicks(ANSWER_TICKS)
      if (!loom.slots[OUTPUT]) {
        bot._client.write('enchant_item', { windowId: loom.id, enchantment: parseInt(choice) })
        await bot.waitForTicks(ANSWER_TICKS)
      }
      if (!loom.slots[OUTPUT]) throw new Error('the loom makes nothing of that')
      await bot.clickWindow(OUTPUT, 0, SHIFT_CLICK)
      await bot.waitForTicks(ANSWER_TICKS)
      ok(res, { wove: banner, dye, pattern })
    } catch (e) { err(res, e) } finally {
      if (loom) {
        for (const slot of [BANNER, DYE, PATTERN]) if (loom.slots[slot]) await bot.putAway(slot).catch(() => {})
        loom.close()
        await recount()
      }
    }
  })
}
