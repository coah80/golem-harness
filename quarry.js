const { Vec3 } = require('vec3')
const { goals } = require('mineflayer-pathfinder')
const fs = require('fs')
const path = require('path')

const HALF = 2
const REACH = 5
const LOW_HEALTH = 12
const FREE_SLOTS = 2
const PASSES = 4
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(side => new Vec3(...side))

module.exports = (app, bot, tools) => {
  const { ok, err, jobs, builtAt, sealLeaks, placeFiller, equipFor, nudgeInto, dropSpoil, pillarUp, canSeeBlock } = tools
  const solid = at => bot.blockAt(at)?.boundingBox === 'block'
  const wet = at => /lava|water/.test(bot.blockAt(at)?.name || '')
  const feet = () => bot.entity.position.offset(0, 0.2, 0).floored()

  function face (from, dir, height) {
    const across = new Vec3(dir.z, 0, dir.x)
    const cells = []
    for (let up = height - 1; up >= 0; up--) {
      for (let side = -HALF; side <= HALF; side++) cells.push(from.plus(dir).plus(across.scaled(side)).offset(0, up, 0))
    }
    return cells
  }

  async function clearFace (from, dir, height, keep, tally) {
    const wanted = () => face(from, dir, height).filter(cell => solid(cell) && !keep.has(String(cell)) && !builtAt(cell) && bot.blockAt(cell).name !== 'bedrock')
    for (let pass = 0; pass < PASSES; pass++) {
      const open = wanted().filter(cell => canSeeBlock(cell, REACH))
      if (!open.length) break
      open.sort((a, b) => bot.blockAt(a).name.localeCompare(bot.blockAt(b).name))
      for (const cell of open) {
        const leaks = SIDES.map(side => cell.plus(side)).filter(wet)
        if (leaks.length && await sealLeaks(leaks)) { keep.add(String(cell)); tally.wet.push([cell.x, cell.y, cell.z]); continue }
        const block = bot.blockAt(cell)
        if (!await equipFor(block.name)) return 'no tool'
        if (await bot.dig(block, true).then(() => true, () => false)) {
          tally.dug++
          if (/_ore$/.test(block.name)) tally.ores[block.name] = (tally.ores[block.name] || 0) + 1
        }
      }
    }
    return null
  }

  async function advance (to, tally) {
    const block = [to, to.offset(0, 1, 0)].find(solid)
    if (block) return `blocked by ${bot.blockAt(block).name}`
    if (!solid(to.offset(0, -1, 0))) {
      bot.setControlState('sneak', true)
      const laid = await placeFiller(to.offset(0, -1, 0))
      bot.setControlState('sneak', false)
      if (!laid.done) return `no floor, ${laid.error || (laid.noItem ? 'no filler' : 'nothing to place against')}`
      tally.filled++
    }
    for (let tries = 0; tries < 3; tries++) if (await nudgeInto(to, false)) return null
    return 'could not step'
  }

  async function sink (at) {
    const below = at.offset(0, -1, 0)
    if (solid(below)) {
      if (builtAt(below) || SIDES.some(side => wet(below.plus(side)))) return `${bot.blockAt(below).name} underfoot`
      if (!await equipFor(bot.blockAt(below).name)) return 'no tool'
      await bot.dig(bot.blockAt(below), true).catch(() => {})
    }
    await bot.waitForTicks(8)
    return feet().y < at.y ? null : 'could not dig down'
  }

  async function burrow (spot, within, height, keep, tally, job) {
    for (let step = 0; step < 200 && !feet().equals(spot); step++) {
      if (job.cancelled) return 'cancelled'
      const at = feet()
      const gap = spot.minus(at)
      if (gap.y > 0) return 'ended up below it'
      if (!gap.x && !gap.z) {
        const trouble = await sink(at)
        if (trouble) return trouble
        continue
      }
      const alongX = Math.abs(gap.x) >= Math.abs(gap.z)
      const dir = alongX ? new Vec3(Math.sign(gap.x) || 1, 0, 0) : new Vec3(0, 0, Math.sign(gap.z))
      const drop = gap.y < 0 ? 1 : 0
      const to = at.plus(dir).offset(0, -drop, 0)
      if (!within(to)) return `${to} is outside the plan`
      const trouble = await clearFace(at.offset(0, -drop, 0), dir, height + drop, keep, tally) || await advance(to, tally)
      if (trouble) return trouble
    }
  }

  async function travel (goal) {
    await Promise.race([bot.pathfinder.goto(goal), bot.waitForTicks(300)]).catch(() => {})
    bot.pathfinder.setGoal(null)
    bot.clearControlStates()
    await bot.waitForTicks(4)
  }

  async function climb (spot, job) {
    const away = () => Math.hypot(feet().x - spot.x, feet().z - spot.z)
    for (const range of [1, 4, 8, 12]) {
      if (away() <= range) break
      await travel(new goals.GoalNearXZ(spot.x, spot.z, range))
    }
    if (away() > 14) return `could not get under ${spot}`
    while (feet().y < spot.y) {
      if (job.cancelled) return 'cancelled'
      const above = feet().offset(0, 2, 0)
      if (solid(above)) {
        if (builtAt(above) || SIDES.some(side => wet(above.plus(side)))) return `${bot.blockAt(above).name} overhead`
        if (!await equipFor(bot.blockAt(above).name)) return 'no tool'
        await bot.dig(bot.blockAt(above), true).catch(() => {})
      }
      const step = await pillarUp(1)
      if (!step.rose) return step.stopped
    }
    return null
  }

  async function reach (spot, within, height, keep, tally, job) {
    if (feet().equals(spot)) return null
    await travel(new goals.GoalBlock(spot.x, spot.y, spot.z))
    const stuck = feet().y < spot.y ? await climb(spot, job) : null
    const trouble = stuck || await burrow(spot, within, height, keep, tally, job)
    return feet().equals(spot) ? null : `could not get to ${spot}: ${trouble}`
  }

  async function clearAround (radius, floor, tally) {
    const at = feet()
    const cells = []
    for (let up = 3; up >= -1; up--) {
      for (let dx = -radius; dx <= radius; dx++) {
        for (let dz = -radius; dz <= radius; dz++) if (up >= 0 || dx || dz) cells.push(at.offset(dx, up, dz))
      }
    }
    for (let pass = 0; pass < PASSES; pass++) {
      const open = cells.filter(cell => cell.y > floor && solid(cell) && !builtAt(cell) && !SIDES.some(side => wet(cell.plus(side))) && canSeeBlock(cell, REACH))
      if (!open.length) return null
      for (const cell of open) {
        if (!await equipFor(bot.blockAt(cell).name)) return 'no tool'
        if (await bot.dig(bot.blockAt(cell), true).then(() => true, () => false)) tally.dug++
      }
    }
    return null
  }

  app.get('/core', (req, res) => {
    try {
      const [x, z, top, floor] = ['x', 'z', 'top', 'floor'].map(key => Math.floor(Number(req.query[key])))
      if (![x, z, top, floor].every(Number.isFinite)) return err(res, new Error('needs x, z, top and floor'))
      const radius = Math.min(3, Number(req.query.radius || 3))
      const { id } = jobs.start(`core ${x} ${z}`, async job => {
        const tally = { dug: 0 }
        let trouble = await climb(new Vec3(x, top + 1, z), job)
        while (!trouble && feet().y > floor + 1) {
          if (job.cancelled) trouble = 'cancelled'
          else if (bot.health < LOW_HEALTH) trouble = 'hurt'
          else trouble = await clearAround(radius, floor, tally) || await sink(feet())
          if (bot.inventory.emptySlotCount() < FREE_SLOTS) await dropSpoil(1, 0)
          job.progress(`y ${feet().y}, dug ${tally.dug}`)
        }
        if (!trouble) trouble = await clearAround(radius, floor, tally)
        return { ...tally, y: feet().y, trouble }
      })
      ok(res, { job: id })
    } catch (e) { err(res, e) }
  })

  app.get('/quarry', (req, res) => {
    try {
      const plan = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'plans', path.basename(req.query.plan) + '.json')))
      const keep = new Set(plan.keep.map(cell => String(new Vec3(...cell))))
      const level = plan.floor + 1
      const saving = Number(req.query.save || 0)
      const span = (a, b) => { const all = plan.legs.flatMap(leg => [leg[a], leg[b]]); return [Math.min(...all), Math.max(...all)] }
      const [west, east] = span(0, 2)
      const [north, south] = span(1, 3)
      const within = at => at.x >= west - HALF && at.x <= east + HALF && at.z >= north - HALF && at.z <= south + HALF
      const { id } = jobs.start(`quarry ${req.query.plan}`, async job => {
        const tally = { dug: 0, filled: 0, ores: {}, wet: [], skipped: [] }
        let leg = parseInt(req.query.from || '0')
        let why = 'finished'
        let full = false
        const paused = () => {
          if (full) return 'full'
          if (job.cancelled) return 'cancelled'
          if (bot.health < LOW_HEALTH) return 'hurt'
          return null
        }
        for (; leg < plan.legs.length; leg++) {
          const [x0, z0, x1, z1] = plan.legs[leg]
          const start = new Vec3(x0, level, z0)
          const dir = new Vec3(Math.sign(x1 - x0), 0, Math.sign(z1 - z0))
          const steps = Math.abs(x1 - x0) + Math.abs(z1 - z0)
          why = paused() || why
          if (why !== 'finished') break
          let trouble = await reach(start, within, plan.height, keep, tally, job)
          for (let step = 0; step < steps && !trouble; step++) {
            if (paused()) break
            const at = start.plus(dir.scaled(step))
            trouble = await clearFace(at, dir, plan.height, keep, tally) || await advance(at.plus(dir), tally)
            if (bot.inventory.emptySlotCount() < Math.max(FREE_SLOTS, saving)) {
              if (saving) { full = true; break }
              await dropSpoil(dir.x, dir.z)
            }
            job.progress(`leg ${leg + 1}/${plan.legs.length} step ${step + 1}/${steps}, dug ${tally.dug}`)
          }
          why = paused() || why
          if (why !== 'finished') break
          if (trouble) tally.skipped.push([leg, trouble, ...Object.values(feet())])
          if (trouble === 'no tool') { why = trouble; break }
        }
        return { ...tally, leg, why }
      })
      ok(res, { job: id, legs: plan.legs.length })
    } catch (e) { err(res, e) }
  })
}
