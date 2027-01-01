const { Vec3 } = require('vec3')
const { goals } = require('mineflayer-pathfinder')

const LEFT = 0
const RIGHT = 1
const PLAIN = 0
const SHIFT = 1
const OUTSIDE = -999
const RESULT = 0
const QUIET = 60
const PATIENCE = 3000
const MOST_CLICKS = 150
const NEAR = 4
const PAIR = [1, 2]
const REPAIR_BONUS = 0.05
const BESIDE = [[1, 0], [-1, 0], [0, 1], [0, -1]]

module.exports = (app, bot, { ok, err, wire, resolveItem, resolveBlockIds, isSoftCover, collectSafely }) => {
  const rest = ms => new Promise(resolve => setTimeout(resolve, ms))
  const count = name => bot.inventory.items().reduce((sum, i) => sum + (i.name === name ? i.count : 0), 0)
  const tableWithin = maxDistance => bot.findBlock({ matching: resolveBlockIds('crafting_table'), maxDistance })

  async function press (window, clicks) {
    let [answers, last] = [0, 0]
    const hear = ({ windowId }) => {
      if (windowId === window.id) [answers, last] = [answers + 1, Date.now()]
    }
    bot._client.on('window_items', hear)
    for (const { slot, mode, button } of clicks) wire.click(window.id, slot, mode, button)
    const until = Date.now() + PATIENCE
    while (Date.now() < until && (answers < clicks.length || Date.now() - last < QUIET)) await rest(10)
    bot._client.removeListener('window_items', hear)
    return answers >= clicks.length
  }

  const recount = () => press(bot.inventory, [{ slot: OUTSIDE, mode: PLAIN, button: LEFT }])

  function layOut (recipe, wide) {
    const cells = (recipe.inShape || []).flatMap((row, y) => row.map(({ id }, x) => ({ slot: 1 + x + wide * y, id })))
    const taken = new Set(cells.filter(({ id }) => id !== -1).map(({ slot }) => slot))
    const spare = Array.from({ length: wide * wide }, (_, i) => i + 1).filter(slot => !taken.has(slot))
    return [...cells.filter(({ id }) => id !== -1), ...(recipe.ingredients || []).map(({ id }) => ({ slot: spare.shift(), id }))]
  }

  function mostTimes (recipe) {
    const cells = layOut(recipe, 3)
    const limits = cells.map(({ id }) => {
      const stacks = bot.inventory.items().filter(i => i.type === id)
      const held = stacks.reduce((sum, i) => sum + i.count, 0)
      return Math.min(stacks[0]?.stackSize || 0, Math.floor(held / cells.filter(cell => cell.id === id).length))
    })
    return Math.min(...limits, Math.max(1, Math.floor(MOST_CLICKS / cells.length)))
  }

  function clicksFor (window, cells, times, mixed = false) {
    const clicks = []
    const click = (slot, button = LEFT, mode = PLAIN) => clicks.push({ slot, mode, button })
    const bag = window.slots.slice(window.inventoryStart, window.inventoryEnd).filter(Boolean)
    for (const id of new Set(cells.map(cell => cell.id))) {
      const homes = cells.filter(cell => cell.id === id).map(cell => cell.slot)
      const wanted = Array.from({ length: times }, () => homes).flat()
      const plainFirst = (a, b) => (a.components?.length || 0) - (b.components?.length || 0)
      const stacks = bag.filter(i => i.type === id).sort(mixed ? (a, b) => b.count - a.count : plainFirst)
      const share = mixed ? Math.ceil(wanted.length / stacks.length) : Infinity
      for (const stack of stacks) {
        if (!wanted.length) break
        const going = wanted.splice(0, Math.min(stack.count, share))
        click(stack.slot)
        if (homes.length === 1 && going.length === stack.count) click(homes[0])
        else for (const slot of going) click(slot, RIGHT)
        if (going.length < stack.count) click(stack.slot)
      }
    }
    click(RESULT, LEFT, SHIFT)
    for (const { slot } of cells) click(slot, LEFT, SHIFT)
    return clicks
  }

  async function craftBatch (recipe, times, table) {
    if (bot.supportFeature('transactionPacketExists')) return bot.craft(recipe, times, table || undefined)
    const window = table ? await bot.openBlock(table) : bot.inventory
    try {
      await press(window, [{ slot: OUTSIDE, mode: PLAIN, button: LEFT }])
      if (!await press(window, clicksFor(window, layOut(recipe, table ? 3 : 2), times))) throw new Error('the server did not answer')
    } finally {
      if (table) bot.closeWindow(window)
    }
  }

  async function putTableDown () {
    const item = bot.inventory.items().find(i => i.name === 'crafting_table')
    if (!item) return null
    const base = bot.entity.position.floored()
    for (const [x, z] of BESIDE) {
      const [spot, floor] = [base.offset(x, 0, z), base.offset(x, -1, z)].map(at => bot.blockAt(at))
      if (spot?.name !== 'air' || floor?.boundingBox !== 'block' || isSoftCover(floor)) continue
      await bot.equip(item, 'hand')
      await bot.lookAt(spot.position.offset(0.5, 0.5, 0.5), true)
      await bot.placeBlock(floor, new Vec3(0, 1, 0))
      return spot.position
    }
    return null
  }

  async function comeToTable () {
    const near = tableWithin(16)
    if (!near) return putTableDown()
    const { x, y, z } = near.position
    await bot.pathfinder.goto(new goals.GoalNear(x, y, z, NEAR - 1)).catch(() => {})
    return tableWithin(NEAR) ? null : putTableDown()
  }

  async function takeBack (at) {
    const block = bot.blockAt(at)
    if (block?.name !== 'crafting_table') return false
    return collectSafely(block).then(() => true, () => false)
  }

  app.get('/recount', async (req, res) => {
    try {
      ok(res, { fresh: await recount() })
    } catch (e) {
      err(res, e)
    }
  })

  app.get('/craft', async (req, res) => {
    let laid = null
    try {
      const item = resolveItem(req.query.item)
      if (!item) return err(res, new Error(`unknown item: ${req.query.item}`))
      const requested = Math.max(1, parseInt(req.query.count || '1'))
      await recount()
      const roomFor = bot.inventory.emptySlotCount() > 0 || bot.inventory.items().some(i => i.type === item.id && i.count < i.stackSize)
      if (!roomFor) return err(res, new Error(`bag is full, the ${item.name} would fall on the floor`))
      const before = count(item.name)
      const made = () => count(item.name) - before
      const doable = table => bot.recipesFor(item.id, null, 1, table)
      const needsTable = !doable(null).length && doable(true).length > 0
      if (needsTable) laid = await comeToTable()
      const table = needsTable ? tableWithin(NEAR) : null
      let trouble = null
      while (made() < requested && !trouble) {
        const [best] = doable(table).map(recipe => ({ recipe, most: mostTimes(recipe) })).sort((a, b) => b.most - a.most)
        if (!best) {
          trouble = needsTable && !table ? 'it needs a crafting table' : 'out of materials, or no recipe'
          break
        }
        const had = made()
        const times = Math.min(best.most, Math.ceil((requested - had) / best.recipe.result.count))
        await craftBatch(best.recipe, times, table).catch(e => { trouble = e.message })
        await recount()
        if (made() <= had) trouble = trouble || 'nothing came out'
      }
      const reclaimedTable = laid ? await takeBack(laid) : false
      if (!made()) return err(res, new Error(trouble))
      ok(res, { crafted: item.name, requested, made: made(), usedTable: needsTable, placedTable: !!laid, reclaimedTable, nowHave: count(item.name), note: trouble || undefined })
    } catch (e) {
      if (laid) await takeBack(laid)
      err(res, e)
    }
  })

  const left = tool => tool.maxDurability - (tool.durabilityUsed || 0)

  app.get('/combine', async (req, res) => {
    try {
      const item = resolveItem(req.query.item)
      const worn = () => bot.inventory.items()
        .filter(i => i.type === item.id && i.maxDurability && (req.query.enchanted === '1' || !i.enchants.length))
        .sort((a, b) => left(a) - left(b))
      await recount()
      let merges = 0
      for (let tools = worn(); tools.length > 1; tools = worn()) {
        const [first, second] = tools
        const most = first.maxDurability
        if (left(first) + left(second) + Math.floor(most * REPAIR_BONUS) > most) break
        const moves = [[first, PAIR[0]], [second, PAIR[1]]].flatMap(([tool, cell]) => [{ slot: tool.slot, mode: PLAIN, button: LEFT }, { slot: cell, mode: PLAIN, button: LEFT }])
        await press(bot.inventory, [...moves, ...[RESULT, ...PAIR].map(slot => ({ slot, mode: SHIFT, button: LEFT }))])
        await recount()
        if (worn().length >= tools.length) throw new Error('the two would not combine')
        merges++
      }
      if (!merges) throw new Error(`no two worn ${item.name} to combine`)
      ok(res, { item: item.name, merges, left: worn().map(left) })
    } catch (e) { err(res, e) }
  })

  app.get('/assemble', async (req, res) => {
    let window
    try {
      const names = (req.query.items || '').split(',').filter(Boolean)
      const times = Math.max(1, parseInt(req.query.times) || 1)
      if (names.length < 2 || names.length > 9) throw new Error('items needs 2 to 9 names, one per cell')
      if (names.length * times > MOST_CLICKS) throw new Error(`at most ${Math.floor(MOST_CLICKS / names.length)} times at once`)
      const big = names.length > 4
      if (big) await comeToTable()
      const table = big ? tableWithin(NEAR) : null
      if (big && !table) throw new Error('it needs a crafting table')
      const cells = names.map((name, i) => ({ slot: i + 1, id: resolveItem(name).id }))
      await recount()
      for (const name of new Set(names)) {
        const wanted = names.filter(other => other === name).length * times
        if (count(name) < wanted) throw new Error(`that takes ${wanted} ${name}, I have ${count(name)}`)
      }
      const tally = () => bot.inventory.items().reduce((sum, i) => sum.set(i.name, (sum.get(i.name) || 0) + i.count), new Map())
      const before = tally()
      window = table ? await bot.openBlock(table) : bot.inventory
      if (!await press(window, clicksFor(window, cells, times, req.query.mixed === '1'))) throw new Error('the server did not answer')
      if (table) bot.closeWindow(window)
      window = null
      await recount()
      const made = [...tally()].map(([name, n]) => ({ name, count: n - (before.get(name) || 0) })).filter(i => i.count > 0)
      if (!made.length) throw new Error('that makes nothing')
      ok(res, { made })
    } catch (e) {
      if (window && window !== bot.inventory) bot.closeWindow(window)
      err(res, e)
    }
  })

  return recount
}
