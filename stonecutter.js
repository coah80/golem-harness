const { goals } = require('mineflayer-pathfinder')

const INPUT = 0
const OUTPUT = 1
const SHIFT_CLICK = 1
const MOST_SHAPES = 40
const ANSWER_TICKS = 4

module.exports = (app, bot, { ok, err }) => {
  const held = name => bot.inventory.items().filter(i => i.name === name).reduce((sum, i) => sum + i.count, 0)

  function findCutter () {
    const block = bot.findBlock({ matching: b => b.name === 'stonecutter', maxDistance: 8 })
    if (!block) throw new Error('no stonecutter within 8')
    return block
  }

  async function chooseShape (saw, wanted) {
    const shapes = []
    for (let button = 0; button < MOST_SHAPES; button++) {
      bot._client.write('enchant_item', { windowId: saw.id, enchantment: button })
      await bot.waitForTicks(ANSWER_TICKS)
      const shape = saw.slots[OUTPUT]?.name
      if (shape === wanted) return
      if (!shape || shape === shapes[shapes.length - 1]) break
      shapes.push(shape)
    }
    throw new Error(`cannot cut ${wanted} from that, only ${shapes.join(', ') || 'nothing'}`)
  }

  async function cutStack (block, item, wanted, count) {
    const saw = await bot.openBlock(block)
    try {
      const stack = saw.slots.slice(saw.inventoryStart).find(i => i && i.name === item)
      if (!stack) throw new Error(`no ${item} to cut`)
      const loaded = Math.min(stack.count, count)
      await bot.transfer({
        window: saw,
        itemType: stack.type,
        metadata: null,
        count: loaded,
        sourceStart: saw.inventoryStart,
        sourceEnd: saw.inventoryEnd,
        destStart: INPUT,
        destEnd: INPUT + 1
      })
      await bot.waitForTicks(ANSWER_TICKS)
      await chooseShape(saw, wanted)
      await bot.clickWindow(OUTPUT, 0, SHIFT_CLICK)
      await bot.waitForTicks(ANSWER_TICKS)
      return loaded
    } finally {
      if (saw.slots[INPUT]) await bot.putAway(INPUT).catch(() => {})
      saw.close()
      await bot.waitForTicks(ANSWER_TICKS)
    }
  }

  app.get('/stonecut', async (req, res) => {
    const { item, makes } = req.query
    try {
      if (!item || !makes) throw new Error('need item= and makes=')
      const block = findCutter()
      await bot.pathfinder.goto(new goals.GoalNear(block.position.x, block.position.y, block.position.z, 2))
      const before = held(makes)
      let left = parseInt(req.query.count) || held(item)
      while (left > 0 && held(item)) left -= await cutStack(block, item, makes, left)
      ok(res, { cut: item, made: held(makes) - before, nowHave: held(makes) })
    } catch (e) {
      err(res, e)
    }
  })
}
