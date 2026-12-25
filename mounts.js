const { Vec3 } = require('vec3')
const { Physics } = require('prismarine-physics')
const { goals } = require('mineflayer-pathfinder')
const findRoute = require('./route')

const HORSES = /^(horse|donkey|mule|zombie_horse|skeleton_horse)$/
const RIDEABLE = /^(horse|donkey|mule|zombie_horse|skeleton_horse|camel|camel_husk|pig|strider)$/
const LURES = { pig: 'carrot_on_a_stick', strider: 'warped_fungus_on_a_stick' }
const PACE = { pig: () => 0.225, strider: onLava => onLava ? 0.55 : 0.35 }
const HARMFUL = /^(lava|fire|soul_fire|campfire|soul_campfire|magma_block|cactus|sweet_berry_bush|powder_snow|wither_rose|cobweb)$/
const FULL = [[0, 0, 0, 1, 1, 1]]
const LAVA_TOP = [[0, 0, 0, 1, 0.5, 1]]
const DEG = Math.PI / 180
const SOLID = -2
const LAP = 0.6
const TURN = 40
const STEADY = 1
const WET = 0.1
const SQUEEZED = 2
const WAYS = [0, 15, -15, 35, -35, 60, -60, 90, -90, 130, -130, 180]
const LEAPS = [0, 1, 2, 3, 6, 10]
const PLAN_EVERY = 4
const CHARGE = 12
const AHEAD = 9
const BUDGET = 9000
const AIM = 9
const ASTRAY = 7
const SLACK = 0.8
const PATIENCE = 50
const TRIES = 8
const TAME = 2
const SITTING = 10
const STAND_UP = 2700

const turnTo = (from, to) => ((to - from + 540) % 360 + 360) % 360 - 180
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

module.exports = (app, bot, { ok, err, ride: { isWater, rest, input, hold, saddle, mount, dismount, steer } }) => {
  const bare = name => name.replace(/^(minecraft:)?(generic\.)?/, '')
  function trueName (key) {
    const [field] = bot.registry.protocol.play.toClient.types.packet_entity_update_attributes[1][1].type[1].type[1]
    if (field.type[0] !== 'mapper') return bare(key)
    const [index] = Object.entries(field.type[1].mappings).find(([, name]) => name === key)
    return bare(bot.registry.attributesArray[index].resource)
  }
  const attribute = (steed, name, fallback) =>
    Object.entries(steed.attributes || {}).find(([key]) => trueName(key) === name)?.[1].value ?? fallback
  const told = (steed, key) => steed.metadata[bot.registry.entitiesByName[steed.name].metadataKeys.indexOf(key)]
  const tamed = steed => (told(steed, 'flags') & TAME) !== 0

  function terrain (steed) {
    let seen = new Map()
    let base = steed.position.floored()
    const look = at => {
      const block = bot.blockAt(at, false)
      if (!block) return { type: SOLID, name: 'unseen', position: at, shapes: FULL, boundingBox: 'block' }
      if (steed.name !== 'strider' || block.name !== 'lava' || block.metadata !== 0) return block
      return bot.blockAt(at.offset(0, 1, 0), false)?.name === 'lava' ? block : { type: SOLID, name: 'lava_top', position: at, shapes: LAVA_TOP, boundingBox: 'block', floor: true }
    }
    return {
      forget (at) {
        seen = new Map()
        base = at.floored()
      },
      getBlock ({ x, y, z }) {
        const at = new Vec3(Math.floor(x), Math.floor(y), Math.floor(z))
        const key = ((at.x - base.x + 512) * 1024 + at.z - base.z + 512) * 1024 + at.y + 512
        if (!seen.has(key)) seen.set(key, look(at))
        return seen.get(key)
      }
    }
  }

  function body (steed) {
    const world = terrain(steed)
    const physics = Physics(bot.registry, world)
    physics.playerHalfWidth = Math.fround(steed.width) / 2
    physics.playerHeight = Math.fround(steed.height)
    physics.stepHeight = Math.max(1, attribute(steed, 'step_height', 1))
    const walk = attribute(steed, 'movement_speed', 0.2)
    const spring = attribute(steed, 'jump_strength', 0.7)
    const pace = PACE[steed.name] || (() => 1)

    const start = facing => ({
      pos: steed.position.clone(), vel: new Vec3(0, 0, 0), facing, pitch: 0, onGround: true, control: { forward: true, back: false, left: false, right: false },
      jumpTicks: 0, jumpBoost: 0, dolphinsGrace: 0, slowFalling: 0, levitation: 0, depthStrider: 0, fireworkRocketDuration: 0
    })

    function advance (s, heading, leap) {
      s.facing += Math.max(-TURN, Math.min(TURN, turnTo(s.facing, heading)))
      s.yaw = Math.PI - s.facing * DEG
      const speed = walk * pace(world.getBlock(s.pos).name === 'lava_top')
      s.attributes = { [physics.movementSpeedAttribute]: { value: speed, modifiers: [] } }
      physics.airborneAcceleration = speed * 0.1
      if (leap && s.onGround) {
        s.vel.y = spring
        s.vel.x -= 0.4 * Math.sin(s.facing * DEG)
        s.vel.z += 0.4 * Math.cos(s.facing * DEG)
      }
      if (s.isInWater) s.vel.y += 0.04
      physics.simulatePlayer(s, world)
      return s
    }

    function harmed (s) {
      const half = steed.width / 2
      return [[0, 0], [half, half], [half, -half], [-half, half], [-half, -half]].some(([x, z]) =>
        [-0.2, 0.2, 1].some(y => HARMFUL.test(world.getBlock(s.pos.offset(x, y, z)).name)))
    }
    const eyes = steed.height - LAP + 1.62
    const drowned = s => isWater(world.getBlock(s.pos.offset(0, eyes, 0)))
    const squeezed = s => {
      const block = world.getBlock(s.pos.offset(0, eyes, 0))
      return block.shapes.length > 0 && !/leaves$/.test(block.name)
    }
    return { world, spring, start, advance, squeezed, harmed: s => harmed(s) || drowned(s), reach: walk * pace(true) * 2.1 }
  }

  function pilot (steed, goal, near) {
    const { world, spring, start, advance, squeezed, harmed, reach } = body(steed)
    const horizon = Math.max(12, Math.min(45, Math.ceil(AHEAD / reach)))
    const safeFall = LURES[steed.name] ? 3 : 6
    const leaps = HORSES.test(steed.name)
    const build = { wide: steed.width, tall: steed.height, rise: leaps && spring > 0.6 ? 2 : 1, drop: safeFall - 1, harmful: HARMFUL, isWater }
    const shunned = new Map()
    const now = start((Math.PI - steed.yaw) / DEG)
    let [tick, planned, leapt, along, moved, stuck] = [0, 0, -Infinity, 0, 0, 0]
    let [plan, road] = [null, null]

    function reroute () {
      world.forget(now.pos)
      road = findRoute(world, build, now.pos, goal, near, shunned, BUDGET)
      along = 0
      moved = tick
    }

    function follow () {
      const spots = road.way.slice(along, along + 3 * AIM).map(spot => flat(spot, now.pos))
      const nearest = along + spots.indexOf(Math.min(...spots))
      if (nearest > along) [along, moved, stuck] = [nearest, tick, 0]
      return Math.min(...spots) < ASTRAY
    }

    const bends = (to, i) => {
      const [dx, dz, far] = [to.x - now.pos.x, to.z - now.pos.z, flat(to, now.pos)]
      return road.way.slice(along, i).some(spot => Math.abs((spot.x - now.pos.x) * dz - (spot.z - now.pos.z) * dx) > SLACK * far)
    }

    function aim () {
      let i = Math.min(along + 1, road.way.length - 1)
      while (i < road.way.length - 1 && flat(road.way[i], now.pos) < AIM && !bends(road.way[i + 1], i + 1)) i++
      return road.whole && i === road.way.length - 1 ? goal : road.way[i]
    }

    function judge ({ heading, leap }, to) {
      const s = { ...now, pos: now.pos.clone(), vel: now.vel.clone() }
      let [top, cost] = [s.pos.y, leap === undefined ? 0 : 1]
      for (let i = 0; i < horizon || (!s.onGround && !(s.isInWater && s.vel.y >= 0) && i < horizon + 40); i++) {
        advance(s, heading, i === leap)
        if (harmed(s)) return -Infinity
        cost += (s.isInWater ? WET : 0) + (squeezed(s) ? SQUEEZED : 0)
        if (s.onGround && top - s.pos.y > safeFall) return -Infinity
        top = s.onGround || s.isInWater ? s.pos.y : Math.max(top, s.pos.y)
        if (flat(s.pos, to) < Math.max(1, reach) && (s.onGround || s.isInWater)) return 100 - i - cost
      }
      if (!s.onGround && !s.isInWater) return -Infinity
      return flat(now.pos, to) - flat(s.pos, to) - cost
    }

    function choose () {
      const to = aim()
      const straight = Math.atan2(now.pos.x - to.x, to.z - now.pos.z) / DEG
      const plans = WAYS.map(way => ({ heading: straight + way }))
      if (leaps && now.onGround && tick - leapt > CHARGE) {
        plans.push(...WAYS.slice(0, 5).flatMap(way => LEAPS.map(leap => ({ heading: straight + way, leap }))))
      }
      const scores = plans.map(way => judge(way, to) + (plan && Math.abs(turnTo(plan.heading, way.heading)) < 8 ? STEADY : 0))
      const best = Math.max(...scores)
      return best === -Infinity ? null : plans[scores.indexOf(best)]
    }

    return (at, pushedBack) => {
      if (pushedBack) {
        now.pos = at.clone()
        now.vel.set(0, 0, 0)
      }
      if (flat(now.pos, goal) < near) return { why: 'there' }
      if (!plan || (tick - planned >= PLAN_EVERY && (now.onGround || now.isInWater))) {
        if (!road || !follow() || (!road.whole && along > road.way.length / 2)) reroute()
        if (tick - moved > PATIENCE) {
          if (++stuck > TRIES) return { why: 'no way through from here' }
          road.shun(road.way[Math.min(along + 2, road.way.length - 1)], 20)
          reroute()
        }
        if (road.way.length < 2) return { why: 'no way through from here' }
        plan = choose()
        planned = tick
        if (!plan) return { why: 'boxed in' }
      }
      const leap = plan.leap === tick - planned && now.onGround
      if (leap) {
        leapt = tick
        bot._client.write('entity_action', { entityId: bot.entity.id, actionId: 'start_horse_jump', jumpBoost: 100 })
      }
      advance(now, plan.heading, leap)
      tick++
      return { at: now.pos.clone(), yaw: now.facing, onGround: now.onGround, keys: { forward: true, jump: leap }, seat: now.pos.offset(0, steed.height - LAP, 0) }
    }
  }

  const reachFor = steed => bot.pathfinder.goto(new goals.GoalNear(steed.position.x, steed.position.y, steed.position.z, 2))

  async function breakIn (steed, until) {
    if (bot.heldItem) await bot.unequip('hand')
    while (!tamed(steed)) {
      if (Date.now() > until) throw new Error('not tame yet, it keeps throwing me off')
      if (!bot.vehicle) {
        await reachFor(steed)
        await mount(steed)
      }
      await rest(300)
    }
    await dismount()
  }

  async function getOn (steed, until) {
    if (HORSES.test(steed.name) && !tamed(steed)) await breakIn(steed, until)
    await reachFor(steed)
    await saddle(steed)
    if (LURES[steed.name]) await hold(LURES[steed.name])
    await mount(steed)
    if (told(steed, 'pose') === SITTING) {
      input({ forward: true })
      await rest(STAND_UP)
      input({})
    }
  }

  app.get('/ride', async (req, res) => {
    try {
      bot.pathfinder.setGoal(null)
      const { id, off, x, z, near = '3', seconds = '60' } = req.query
      if (off) {
        if (!bot.vehicle || !RIDEABLE.test(bot.vehicle.name)) return err(res, new Error('not riding'))
        return ok(res, { off: await dismount(), pos: bot.entity.position })
      }
      const until = Date.now() + Math.min(105, parseFloat(seconds)) * 1000
      if (!bot.vehicle) {
        const steed = id ? bot.entities[id] : bot.nearestEntity(e => RIDEABLE.test(e.name) && e.position.distanceTo(bot.entity.position) < 16)
        if (!steed || !RIDEABLE.test(steed.name)) return err(res, new Error('nothing to ride within 16'))
        await getOn(steed, until)
      }
      const steed = bot.vehicle
      if (!RIDEABLE.test(steed.name)) return err(res, new Error(`I am on a ${steed.name}`))
      const about = { steed: steed.name, id: steed.id, speed: attribute(steed, 'movement_speed'), jump: attribute(steed, 'jump_strength') }
      if (x === undefined || z === undefined) return ok(res, { aboard: true, ...about })
      if (LURES[steed.name]) await hold(LURES[steed.name])
      const from = steed.position.clone()
      const why = await steer(pilot(steed, new Vec3(parseFloat(x), 0, parseFloat(z)), parseFloat(near)), (until - Date.now()) / 1000)
      ok(res, { why, moved: Math.round(flat(from, steed.position)), pos: bot.entity.position, aboard: bot.vehicle === steed, ...about })
    } catch (e) {
      bot.physicsEnabled = !bot.vehicle
      err(res, e)
    }
  })
}
