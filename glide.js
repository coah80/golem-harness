const { Vec3 } = require('vec3')

const DEG = Math.PI / 180
const TURN = 9 * DEG
const CRUISE_PITCH = -1 * DEG
const CLIMB_PITCH = 38 * DEG
const DIVE_LIMIT = -32 * DEG
const FLARE_PITCH = 28 * DEG
const CLEARANCE = 22
const BAND = 14
const FLARE_HEIGHT = 14
const REOPEN_HEIGHT = 34
const ROCKET_GAP = 12
const BLOCKS_PER_ROCKET = 60
const SPARE_ROCKETS = 3
const SPARE_WEAR = 30
const TICKS_AHEAD = 22
const BENDS = [25, -25, 50, -50, 80, -80, 120, -120, 180].map(d => d * DEG)
const ROCKET = 'firework_rocket'
const TORSO = 6

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (v, low, high) => Math.max(low, Math.min(high, v))

module.exports = (app, bot, { ok, err, ride: { rest } }) => {
  const me = () => bot.entity.position
  const rockets = () => bot.inventory.items().filter(i => i.name === ROCKET).reduce((n, i) => n + i.count, 0)
  const wornOnTorso = () => bot.inventory.slots[TORSO]
  const wearLeft = item => item.maxDurability - (item.durabilityUsed || 0)
  const solid = p => {
    const block = bot.blockAt(p, false)
    return !!block && (block.boundingBox === 'block' || block.name === 'lava')
  }

  function top (x, z, from, to) {
    for (let y = Math.floor(from); y >= to; y--) if (solid(new Vec3(x, y, z))) return y + 1
    return null
  }

  function landingNear (spot) {
    if (!bot.blockAt(new Vec3(spot.x, spot.y, spot.z).floored(), false)) return spot
    for (let ring = 0; ring <= 40; ring += 3) {
      const turns = Math.max(1, Math.round(ring * 2))
      for (let i = 0; i < turns; i++) {
        const [x, z] = [spot.x + Math.cos(i / turns * 2 * Math.PI) * ring, spot.z + Math.sin(i / turns * 2 * Math.PI) * ring]
        const y = top(Math.floor(x), Math.floor(z), spot.y + 24, spot.y - 60)
        if (y !== null && !bot.blockAt(new Vec3(x, y - 1, z).floored(), false).name.includes('lava')) return new Vec3(x, y, z)
      }
    }
    return null
  }

  function clearWay (yaw, pitch, reach) {
    const way = new Vec3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
    const side = new Vec3(Math.cos(yaw) * 0.8, 0, -Math.sin(yaw) * 0.8)
    for (let d = 1; d <= reach; d++) {
      const at = me().offset(way.x * d, way.y * d + 0.4, way.z * d)
      if ([at, at.plus(side), at.minus(side), at.offset(0, 1, 0)].some(p => solid(p.floored()))) return false
    }
    return true
  }

  function highestAhead (yaw, distance) {
    const { x, y, z } = me()
    let high = -Infinity
    for (let d = 0; d <= Math.min(distance, 72); d += 4) {
      const found = top(Math.floor(x - Math.sin(yaw) * d), Math.floor(z - Math.cos(yaw) * d), y + 24, y - 60)
      if (found !== null) high = Math.max(high, found)
    }
    return high
  }

  async function wearElytra () {
    const worn = wornOnTorso()
    if (worn?.name === 'elytra') return null
    const spare = bot.inventory.items().filter(i => i.name === 'elytra').sort((a, b) => wearLeft(b) - wearLeft(a))[0]
    if (!spare) throw new Error('no elytra on me or in my bag')
    await bot.equip(spare, 'torso')
    return worn?.name || null
  }

  async function holdRockets () {
    if (bot.heldItem?.name === ROCKET) return
    const item = bot.inventory.items().find(i => i.name === ROCKET)
    if (item) await bot.equip(item, 'hand')
  }

  async function takeOff (yaw) {
    const { x, y, z } = me()
    if (bot.entity.onGround) {
      for (let up = 2; up <= 14; up++) if (solid(new Vec3(x, y + up, z).floored())) throw new Error('no open sky above me')
      await bot.look(yaw, 60 * DEG, true)
      bot.setControlState('jump', true)
      for (let i = 0; i < 20 && (bot.entity.onGround || bot.entity.velocity.y > 0); i++) await bot.waitForTicks(1)
      bot.setControlState('jump', false)
    }
    await bot.elytraFly()
    bot.entity.elytraFlying = true
    await bot.waitForTicks(1)
    bot.activateItem()
    await bot.waitForTicks(6)
    if (!bot.entity.elytraFlying) throw new Error('the wings did not open')
  }

  function fly (to, near, seconds) {
    let goal = to
    let phase = 'climb'
    let sinceRocket = 0
    let ticks = 0
    let ridge = -Infinity
    let used = 1
    let highest = me().y
    let home = null
    let checked = false
    const start = me().clone()
    const stopAt = seconds * 20

    return new Promise(resolve => {
      const finish = why => {
        bot.removeListener('physicsTick', tick)
        bot.removeListener('death', died)
        resolve({ why: home ? `${why}, nothing to land on there so I turned back` : why, used, highest: Math.round(highest), ticks })
      }
      const died = () => finish('died')
      const boost = () => {
        if (sinceRocket < ROCKET_GAP || bot.fireworkRocketDuration > 0 || bot.heldItem?.name !== ROCKET) return
        bot.activateItem()
        sinceRocket = 0
        used++
      }

      const tick = () => {
        ticks++
        sinceRocket++
        const at = me()
        highest = Math.max(highest, at.y)
        if (bot.entity.onGround) return finish('landed')
        if (bot.entity.isInWater) return finish('in water')
        if (!bot.entity.elytraFlying) {
          if (ticks > 8) bot.elytraFly().then(() => { bot.entity.elytraFlying = true }, () => {})
          return
        }
        if (ticks > stopAt && goal === to && top(Math.floor(at.x), Math.floor(at.z), at.y, at.y - 90) !== null) goal = at.clone()

        const [dx, dz] = [goal.x - at.x, goal.z - at.z]
        const distance = Math.hypot(dx, dz)
        const wish = Math.atan2(-dx, -dz)
        const speed = bot.entity.velocity.norm()
        if (!checked && distance < 64 && bot.blockAt(new Vec3(goal.x, goal.y, goal.z).floored(), false)) {
          checked = true
          const spot = landingNear(goal)
          if (!spot && !home) {
            goal = home = start
            checked = false
            phase = 'climb'
            return
          }
          if (spot) goal = spot
        }
        if (ticks % 5 === 1) ridge = Math.max(highestAhead(wish, distance), goal.y)
        const floor = ridge + CLEARANCE
        const ground = top(Math.floor(at.x), Math.floor(at.z), at.y, at.y - 60)
        const height = at.y - Math.max(ground ?? -Infinity, distance < 40 ? goal.y : -Infinity)

        if (phase === 'climb' && at.y > floor + BAND) phase = 'glide'
        if (phase === 'glide' && at.y < floor) phase = 'climb'
        if ((phase === 'climb' || phase === 'glide') && distance < Math.max(24, (at.y - goal.y) * 2)) phase = 'down'
        if (phase === 'down' && height < FLARE_HEIGHT && distance < 60) phase = 'flare'
        if (phase === 'flare' && height > REOPEN_HEIGHT) phase = 'down'
        if (phase !== 'climb' && distance > 120 && height < CLEARANCE) phase = 'climb'

        let yaw = wish
        let pitch = {
          climb: CLIMB_PITCH,
          glide: CRUISE_PITCH,
          down: clamp(-Math.atan2(at.y - goal.y - FLARE_HEIGHT + 4, Math.max(distance, 1)), DIVE_LIMIT, 0),
          flare: FLARE_PITCH
        }[phase]
        if (phase === 'flare' && distance < near) yaw = bot.entity.yaw + TURN

        const look = Math.max(5, speed * TICKS_AHEAD)
        const slope = phase === 'flare' ? 0 : pitch
        if (!clearWay(yaw, slope, look)) {
          const bend = BENDS.find(b => clearWay(yaw + b, slope, look))
          if (bend !== undefined) yaw += bend
          else {
            pitch = 60 * DEG
            boost()
          }
        }
        if (phase === 'climb') boost()

        const turn = clamp(wrap(yaw - bot.entity.yaw), -TURN, TURN)
        const tilt = clamp(pitch - bot.entity.pitch, -TURN, TURN)
        bot.look(bot.entity.yaw + turn, bot.entity.pitch + tilt, true)
      }
      bot.on('physicsTick', tick)
      bot.once('death', died)
    })
  }

  app.get('/glide', async (req, res) => {
    let removed = null
    try {
      const [x, z] = [parseFloat(req.query.x), parseFloat(req.query.z)]
      if (![x, z].every(Number.isFinite)) return err(res, new Error('x and z are needed'))
      if (bot.vehicle) return err(res, new Error('get off what I am riding first'))
      bot.pathfinder?.setGoal(null)
      const from = me().clone()
      const distance = Math.hypot(x - from.x, z - from.z)
      const have = rockets()
      const need = Math.ceil(distance / BLOCKS_PER_ROCKET) + SPARE_ROCKETS
      if (have < need && !req.query.force) return err(res, new Error(`${Math.round(distance)} blocks needs about ${need} rockets and I have ${have}; force=1 goes anyway`))
      removed = await wearElytra()
      const wings = wearLeft(wornOnTorso())
      const seconds = parseFloat(req.query.seconds || '90')
      if (wings < distance / 20 + SPARE_WEAR && !req.query.force) return err(res, new Error(`the elytra has only ${wings} uses left; force=1 goes anyway`))
      await holdRockets()
      const y = Number.isFinite(parseFloat(req.query.y)) ? parseFloat(req.query.y) : from.y
      await takeOff(Math.atan2(from.x - x, from.z - z))
      const before = bot.health
      const { why, used, highest, ticks } = await fly(new Vec3(x, y, z), parseFloat(req.query.near || '6'), seconds)
      await rest(300)
      const end = me()
      ok(res, {
        why, pos: end, off: Math.round(Math.hypot(x - end.x, z - end.z)), flew: Math.round(from.distanceTo(end)), highest,
        seconds: Math.round(ticks / 20), rocketsUsed: used, rocketsLeft: rockets(), hurt: Math.round((before - bot.health) * 10) / 10, wingsLeft: wornOnTorso() ? wearLeft(wornOnTorso()) : 0
      })
    } catch (e) {
      bot.setControlState('jump', false)
      err(res, e)
    } finally {
      const plate = removed && bot.entity.onGround && bot.inventory.items().find(i => i.name === removed)
      if (plate) await bot.equip(plate, 'torso').catch(() => {})
    }
  })
}
