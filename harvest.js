const { Vec3 } = require('vec3')
const { goals } = require('mineflayer-pathfinder')

const CROPS = {
  wheat: { ripe: 7, seed: 'wheat_seeds' },
  carrots: { ripe: 7, seed: 'carrot' },
  potatoes: { ripe: 7, seed: 'potato' },
  beetroots: { ripe: 3, seed: 'beetroot_seeds' },
  nether_wart: { ripe: 3, seed: 'nether_wart' }
}
const REACH = 3.8
const MEALS_PER_CROP = 8
const PICK_UP_MS = 12000
const SOW_MS = 14000

module.exports = (app, bot, { ok, err, claimLane, releaseLane }) => {
  const isRipe = block => CROPS[block.name] && Number(block.getProperties().age) === CROPS[block.name].ripe
  const away = at => bot.entity.position.distanceTo(at.offset(0.5, 0, 0.5))
  const nearest = spots => spots.sort((a, b) => away(a) - away(b))[0]
  const ripeCrops = radius => bot.findBlocks({ matching: isRipe, maxDistance: radius, count: 512 })
  const growing = block => CROPS[block.name] && block.name !== 'nether_wart' && !isRipe(block)
  const youngCrops = radius => bot.findBlocks({ matching: growing, maxDistance: radius, count: 512 })

  async function walkTo (at, range) {
    await bot.pathfinder.goto(new goals.GoalNear(at.x, at.y, at.z, range)).catch(() => {})
  }

  async function replant (at, seed) {
    if (!await hold(seed)) return false
    await bot.lookAt(at.offset(0.5, 0, 0.5), true)
    await bot.placeBlock(bot.blockAt(at.offset(0, -1, 0)), new Vec3(0, 1, 0)).catch(() => {})
    return bot.blockAt(at)?.name !== 'air'
  }

  async function feed (at) {
    let used = 0
    while (used < MEALS_PER_CROP && growing(bot.blockAt(at))) {
      if (!await hold('bone_meal')) break
      await bot.lookAt(at.offset(0.5, 0.5, 0.5), true)
      await bot.activateBlock(bot.blockAt(at), new Vec3(0, 1, 0))
      await bot.waitForTicks(2)
      used++
    }
    return used
  }

  async function hold (name) {
    while (true) {
      const item = bot.inventory.items().find(i => i.name === name)
      if (!item) return false
      if (await bot.equip(item, 'hand').then(() => true, () => false)) return true
      await bot.waitForTicks(20)
    }
  }

  async function pickUp (radius, until) {
    const drops = () => Object.values(bot.entities).filter(e => e.name === 'item' && e.position.distanceTo(bot.entity.position) < radius)
    const left = new Set()
    while (Date.now() < until) {
      const drop = drops().filter(e => !left.has(e.id)).sort((a, b) => away(a.position) - away(b.position))[0]
      if (!drop) return
      left.add(drop.id)
      await walkTo(drop.position.floored(), 0)
    }
  }

  async function fillBare (radius, until) {
    const seeds = Object.values(CROPS).map(c => c.seed)
    const bare = bot.findBlocks({
      matching: block => block.name === 'farmland',
      useExtraInfo: block => bot.blockAt(block.position.offset(0, 1, 0))?.name === 'air',
      maxDistance: radius,
      count: 256
    }).map(p => p.offset(0, 1, 0))
    let sown = 0
    while (bare.length && Date.now() < until) {
      const seed = bot.inventory.items().find(i => seeds.includes(i.name))?.name
      if (!seed) break
      const at = nearest(bare)
      bare.splice(bare.indexOf(at), 1)
      if (away(at) > REACH) await walkTo(at, 2)
      if (await replant(at, seed)) sown++
    }
    return sown
  }

  app.get('/harvest', async (req, res) => {
    const radius = Math.min(24, parseFloat(req.query.radius || '10'))
    const span = 1000 * Math.min(100, parseFloat(req.query.seconds || '60'))
    const until = Date.now() + span
    const sowFrom = until - Math.min(SOW_MS, span / 4)
    const cutUntil = sowFrom - Math.min(PICK_UP_MS, span / 4)
    const skipped = new Set()
    const reachable = spots => spots.filter(p => !skipped.has(`${p}`))
    let meal = parseInt(req.query.meal || '0')
    let cut = 0
    let sown = 0
    let fed = 0
    let feeding = false
    claimLane('harvest', until - Date.now())
    try {
      while (Date.now() < cutUntil) {
        const young = meal > 0 ? reachable(youngCrops(radius)) : []
        const ripe = reachable(ripeCrops(radius))
        if (!(feeding ? young : ripe).some(p => away(p) <= REACH)) feeding = !feeding && young.length > 0
        const at = nearest(feeding ? young : ripe) || nearest(young)
        if (!at) break
        if (away(at) > REACH) await walkTo(at, 2)
        if (away(at) > REACH + 0.7) {
          skipped.add(`${at}`)
          continue
        }
        if (growing(bot.blockAt(at))) {
          const used = await feed(at)
          if (!used) break
          fed += used
          meal -= used
          if (growing(bot.blockAt(at))) skipped.add(`${at}`)
          continue
        }
        const crop = CROPS[bot.blockAt(at).name]
        if (!crop) {
          skipped.add(`${at}`)
          continue
        }
        const { seed } = crop
        await bot.dig(bot.blockAt(at), true)
        cut++
        if (await replant(at, seed)) sown++
      }
      await pickUp(radius, sowFrom)
      sown += await fillBare(radius, until)
      ok(res, { cut, sown, fed, outOfReach: skipped.size, stillRipe: ripeCrops(radius).length })
    } catch (e) {
      err(res, e)
    } finally {
      releaseLane()
    }
  })
}
