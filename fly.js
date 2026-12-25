const { Vec3 } = require('vec3')

const THRUST = 0.05 * 5 / 3 * 3.9 * 0.05
const DRAG = 0.91
const TURN = 0.08
const CRUISE = THRUST / (1 - DRAG)
const CLOSE = 5
const FACES = { S: 0, W: 90, N: 180, E: 270 }
const GAP = 0.002
const GHAST = { half: 2, tall: 4 }
const RIDER = { half: 0.3, tall: 1.8 }
const SEAT = { ahead: 1.7, up: 3.4 }
const LOOK_AHEAD = [0.5, 1.3, 2.2, 3.2]
const WAYS = [[0, 0], [35, 0], [0, 30], [0, -30], [65, 0], [0, 60], [0, -60], [90, 0], [35, 75], [35, -75], [0, 100], [0, -100], [-60, 0], [-90, 0]]
const DEG = Math.PI / 180
const turnTo = (from, to) => ((to - from + 540) % 360 + 360) % 360 - 180
const isGhast = e => e && e.name === 'happy_ghast'
const STAYS_STILL = 18
const PATIENCE = 3000

module.exports = (app, bot, { ok, err, ride: { rest, mount, dismount, steer } }) => {
  const known = new Map()
  let yaw = 0

  function shapes (x, y, z) {
    const key = `${x},${y},${z}`
    if (!known.has(key)) {
      const block = bot.blockAt(new Vec3(x, y, z), false)
      const whole = !block || block.name === 'lava'
      known.set(key, whole ? [[0, 0, 0, 1, 1, 1]] : block.shapes)
    }
    return known.get(key)
  }

  function free ({ x, y, z }, { half, tall }) {
    const [low, high] = [[x - half + GAP, y + GAP, z - half + GAP], [x + half - GAP, y + tall - GAP, z + half - GAP]]
    const [from, to] = [low.map(Math.floor), high.map(Math.floor)]
    for (let cx = from[0]; cx <= to[0]; cx++) {
      for (let cy = from[1] - 1; cy <= to[1]; cy++) {
        for (let cz = from[2]; cz <= to[2]; cz++) {
          const cell = [cx, cy, cz]
          if (shapes(cx, cy, cz).some(s => cell.every((c, i) => c + s[i] < high[i] && c + s[i + 3] > low[i]))) return false
        }
      }
    }
    return true
  }

  const seat = at => at.offset(-Math.sin(yaw * DEG) * SEAT.ahead, SEAT.up, Math.cos(yaw * DEG) * SEAT.ahead)
  const fits = at => free(at, GHAST) && free(seat(at), RIDER)

  function openWay (at, wish, reach) {
    const heading = Math.atan2(wish.z, wish.x)
    const climb = Math.asin(Math.max(-1, Math.min(1, wish.y)))
    const steps = [Math.min(reach, LOOK_AHEAD[0]), ...LOOK_AHEAD.slice(1).filter(d => d < reach)]
    for (const [lift, bend] of WAYS) {
      const pitch = Math.max(-90 * DEG, Math.min(90 * DEG, climb + lift * DEG))
      const way = new Vec3(Math.cos(pitch) * Math.cos(heading + bend * DEG), Math.sin(pitch), Math.cos(pitch) * Math.sin(heading + bend * DEG))
      if (steps.every(d => fits(at.plus(way.scaled(d))))) return way
    }
    return null
  }

  function pilot (aim) {
    yaw = (Math.PI - bot.vehicle.yaw) / DEG
    let speed = new Vec3(0, 0, 0)
    let ticks = 0
    return (at, pushedBack) => {
      if (ticks++ % 40 === 0) known.clear()
      if (pushedBack) speed = new Vec3(0, 0, 0)
      const { way, why, pace, sidestep, face } = aim(at)
      if (why) return { why }
      const heading = face ?? (sidestep || Math.hypot(way.x, way.z) < 0.05 ? yaw : Math.atan2(-way.x, way.z) / DEG)
      yaw += turnTo(yaw, heading) * TURN
      const push = way.scaled(pace).minus(speed)
      if (!sidestep) {
        const [ahead, side] = [Math.cos(yaw * DEG), -Math.sin(yaw * DEG)]
        const flat = Math.max(0, push.x * side + push.z * ahead)
        push.set(side * flat, push.y, ahead * flat)
      }
      speed = speed.plus(push.scaled(Math.min(1, THRUST / Math.max(push.norm(), 1e-6))))
      const to = [speed, new Vec3(speed.x, 0, speed.z), new Vec3(0, speed.y, 0)].map(v => at.plus(v)).find(fits) || at
      speed = to.minus(at).scaled(DRAG)
      return { at: to, yaw, pitch: -Math.asin(way.y) / DEG / 2, keys: { forward: push.norm() > 0.001 }, seat: seat(to) }
    }
  }

  const reins = () => {
    let held = 0
    return () => {
      const steed = bot.vehicle
      if ((steed.passengers || []).findIndex(rider => rider.id === bot.entity.id) > 0) return 'somebody else is flying it'
      if (steed.metadata[STAYS_STILL] !== true) held = 0
      else held = held || Date.now()
      return held && Date.now() - held > PATIENCE ? 'somebody is standing on it' : null
    }
  }

  const toward = (goal, near, face, speed, refused = reins()) => pilot(at => {
    const why = refused()
    if (why) return { why }
    const left = goal.minus(at)
    const far = left.norm()
    if (far < near) return { why: 'there' }
    const way = openWay(at, left.scaled(1 / far), far)
    if (!way) return { why: 'boxed in' }
    return { way, pace: Math.min(CRUISE * speed, far * (1 - DRAG)), sidestep: far < CLOSE, face: far < CLOSE ? face : undefined }
  })

  const down = () => {
    let last = Infinity
    let resting = 0
    return pilot(at => {
      resting = last - at.y < 0.001 ? resting + 1 : 0
      if (resting > 6) return { why: fits(at.offset(0, -0.2, 0)) ? 'held up' : 'landed' }
      last = at.y
      return { way: new Vec3(0, -1, 0), pace: CRUISE / 2, sidestep: true }
    })
  }

  function stepOff (top) {
    const fall = (x, z) => {
      for (let drop = 0; drop < 7; drop += 0.5) if (!free({ x, y: top.y - drop - 0.5, z }, RIDER)) return drop
      return Infinity
    }
    const ways = [...Array(16).keys()].map(i => i * Math.PI / 8).map(a => {
      const out = (GHAST.half + RIDER.half + 0.05) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
      const path = [...Array(12).keys()].map(i => ({ x: top.x + Math.cos(a) * out * (i + 1) / 12, y: top.y, z: top.z + Math.sin(a) * out * (i + 1) / 12 }))
      return { path, fall: path.every(p => free(p, RIDER)) ? fall(path[11].x, path[11].z) : Infinity }
    })
    return ways.sort((a, b) => a.fall - b.fall)[0]
  }

  async function land () {
    const steed = bot.vehicle
    const why = await steer(down(), 40)
    if (why !== 'landed') throw new Error(`still in the air: ${why}`)
    if (!await dismount()) throw new Error('could not get off')
    bot.physicsEnabled = false
    try {
      await rest(150)
      known.clear()
      const { path, fall } = stepOff(steed.position.offset(0, GHAST.tall, 0))
      if (fall === Infinity) throw new Error('nothing to step onto here')
      bot.entity.onGround = true
      for (const { x, y, z } of path) {
        bot.entity.position.set(x, y, z)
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
      const speed = Math.min(1, Math.max(0.1, parseFloat(req.query.speed || '1')))
      const why = await steer(toward(goal, parseFloat(req.query.near || '0.8'), FACES[req.query.face], speed), Math.min(100, parseFloat(req.query.seconds || '20')))
      ok(res, { why, moved: Math.round(from.distanceTo(bot.vehicle ? bot.vehicle.position : bot.entity.position)), pos: bot.entity.position, aboard: !!bot.vehicle })
    } catch (e) {
      bot.physicsEnabled = !bot.vehicle
      err(res, e)
    }
  })
}
