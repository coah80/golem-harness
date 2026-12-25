const { Vec3 } = require('vec3')

const THRUST = 0.05 * 5 / 3 * 3.9 * 0.05
const DRAG = 0.91
const TURN = 0.08
const HALF_WIDTH = 1.999
const RIDER_TOP = 5.4
const SEAT = { ahead: 1.7, up: 3.4 }
const BACK = 4
const LOOK_AHEAD = [0.5, 1.3, 2.2, 3.2]
const WAYS = [[0, 0], [35, 0], [0, 30], [0, -30], [65, 0], [0, 60], [0, -60], [90, 0], [35, 75], [35, -75], [0, 100], [0, -100], [-60, 0], [-90, 0]]
const DEG = Math.PI / 180
const turnTo = (from, to) => ((to - from + 540) % 360 + 360) % 360 - 180
const isGhast = e => e && e.name === 'happy_ghast'

module.exports = (app, bot, { ok, err, ride: { rest, mount, dismount, steer } }) => {
  const known = new Map()

  function solid (x, y, z) {
    const key = `${x},${y},${z}`
    if (!known.has(key)) {
      const block = bot.blockAt(new Vec3(x, y, z), false)
      known.set(key, !block || block.boundingBox === 'block' || block.name === 'lava')
    }
    return known.get(key)
  }

  function fits (p) {
    for (let y = Math.floor(p.y + 0.001); y < p.y + RIDER_TOP; y++) {
      for (let x = Math.floor(p.x - HALF_WIDTH); x < p.x + HALF_WIDTH; x++) {
        for (let z = Math.floor(p.z - HALF_WIDTH); z < p.z + HALF_WIDTH; z++) if (solid(x, y, z)) return false
      }
    }
    return true
  }

  function openWay (at, wish, reach) {
    const heading = Math.atan2(wish.z, wish.x)
    const climb = Math.asin(Math.max(-1, Math.min(1, wish.y)))
    const steps = LOOK_AHEAD.filter((d, i) => !i || d < reach)
    for (const [lift, bend] of WAYS) {
      const pitch = Math.max(-90 * DEG, Math.min(90 * DEG, climb + lift * DEG))
      const way = new Vec3(Math.cos(pitch) * Math.cos(heading + bend * DEG), Math.sin(pitch), Math.cos(pitch) * Math.sin(heading + bend * DEG))
      if (steps.every(d => fits(at.plus(way.scaled(d))))) return way
    }
    return null
  }

  function pilot (aim) {
    let yaw = (Math.PI - bot.vehicle.yaw) / DEG
    let speed = new Vec3(0, 0, 0)
    let ticks = 0
    return (at, pushedBack) => {
      if (ticks++ % 40 === 0) known.clear()
      if (pushedBack) speed = new Vec3(0, 0, 0)
      const { way, why, coast } = aim(at, speed)
      if (why) return { why }
      if (Math.hypot(way.x, way.z) > 0.05) yaw += turnTo(yaw, Math.atan2(-way.x, way.z) / DEG) * TURN
      const [ahead, side] = [Math.cos(yaw * DEG), -Math.sin(yaw * DEG)]
      const flat = Math.max(0, way.x * side + way.z * ahead)
      if (!coast) speed = speed.offset(side * flat * THRUST, way.y * THRUST, ahead * flat * THRUST)
      const to = [speed, new Vec3(speed.x, 0, speed.z), new Vec3(0, speed.y, 0)].map(v => at.plus(v)).find(fits) || at
      speed = to.minus(at).scaled(DRAG)
      const pitch = -Math.asin(way.y) / DEG
      return { at: to, yaw, pitch: pitch / 2, keys: { forward: !coast }, seat: to.offset(side * SEAT.ahead, SEAT.up, ahead * SEAT.ahead) }
    }
  }

  const toward = goal => pilot((at, speed) => {
    const left = goal.minus(at)
    const far = left.norm()
    if (far < 0.8) return { why: 'there' }
    const way = openWay(at, left.scaled(1 / far), far)
    if (!way) return { why: 'boxed in' }
    return { way, coast: speed.norm() * DRAG / (1 - DRAG) > far }
  })

  const down = () => {
    let last = Infinity
    return pilot(at => {
      if (last - at.y < 0.001 && !fits(at.offset(0, -0.2, 0))) return { why: 'landed' }
      last = at.y
      return { way: new Vec3(0, -1, 0) }
    })
  }

  function stepOff (from) {
    const drop = (x, z) => {
      for (let fall = 0; fall <= BACK + 1; fall++) if (solid(Math.floor(x), Math.floor(from.y - fall - 0.01), Math.floor(z))) return fall
      return Infinity
    }
    return [...Array(16).keys()].map(i => i * Math.PI / 8)
      .map(a => ({ x: Math.cos(a), z: Math.sin(a), fall: drop(from.x + Math.cos(a) * 3.2, from.z + Math.sin(a) * 3.2) }))
      .sort((a, b) => a.fall - b.fall)[0]
  }

  async function land () {
    const steed = bot.vehicle
    const why = await steer(down(), 40)
    if (why !== 'landed') throw new Error(`still in the air: ${why}`)
    if (!await dismount()) throw new Error('could not get off')
    bot.physicsEnabled = false
    try {
      await rest(150)
      const top = steed.position.offset(0, BACK, 0)
      const side = stepOff(top)
      if (side.fall === Infinity) throw new Error('nothing to step onto here')
      bot.entity.onGround = true
      for (let out = 0; out < 3.2; out += 0.2) {
        bot.entity.position.set(top.x + side.x * out, top.y, top.z + side.z * out)
        await rest(50)
      }
    } finally {
      bot.entity.velocity.set(0, 0, 0)
      bot.physicsEnabled = true
    }
    await rest(800)
  }

  app.get('/fly', async (req, res) => {
    try {
      bot.pathfinder.setGoal(null)
      if (req.query.off) {
        if (!isGhast(bot.vehicle)) return err(res, new Error('not on a ghast'))
        await land()
        return ok(res, { landed: true, pos: bot.entity.position })
      }
      if (!isGhast(bot.vehicle)) {
        const ghast = bot.nearestEntity(e => isGhast(e) && e.position.distanceTo(bot.entity.position) < 9)
        if (!ghast) return err(res, new Error('no happy ghast close enough'))
        await mount(ghast)
      }
      const from = bot.vehicle.position.clone()
      const goal = new Vec3(...['x', 'y', 'z'].map(k => req.query[k] === undefined ? from[k] : parseFloat(req.query[k])))
      if (![goal.x, goal.y, goal.z].every(Number.isFinite)) return err(res, new Error('x, y and z must be numbers'))
      const why = await steer(toward(goal), Math.min(100, parseFloat(req.query.seconds || '20')))
      ok(res, { why, moved: Math.round(from.distanceTo(bot.vehicle ? bot.vehicle.position : bot.entity.position)), pos: bot.entity.position, aboard: !!bot.vehicle })
    } catch (e) {
      bot.physicsEnabled = !bot.vehicle
      err(res, e)
    }
  })
}
