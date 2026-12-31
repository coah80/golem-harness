const { Vec3 } = require('vec3')

const FULL_DRAW_SPEED = 3
const DRAG = 0.99
const GRAVITY = 0.05
const LONGEST_FLIGHT = 80
const HALF = 6
const FASTEST_TURN = 0.2
const PACKET_LAG = 1
const TICKS_TO_DRAW = 22
const TICKS_TO_HOLD = 160
const TICKS_TO_WAIT = 30
const SHULKER_LID = 17

const FLYERS = new Set(['phantom', 'ghast', 'happy_ghast', 'blaze', 'vex', 'wither', 'ender_dragon', 'bee', 'parrot', 'bat', 'allay', 'breeze'])

const shellIsShut = entity => entity.name === 'shulker' && !entity.metadata?.[SHULKER_LID]

function flight (pitch, flat) {
  let x = 0; let y = 0
  let vx = Math.cos(pitch) * FULL_DRAW_SPEED
  let vy = Math.sin(pitch) * FULL_DRAW_SPEED
  for (let tick = 1; tick <= LONGEST_FLIGHT; tick++) {
    if (x + vx >= flat) {
      const part = (flat - x) / vx
      return { height: y + vy * part, ticks: tick - 1 + part }
    }
    x += vx; y += vy
    vx *= DRAG
    vy = vy * DRAG - GRAVITY
  }
  return { height: -Infinity, ticks: LONGEST_FLIGHT }
}

function solve (from, to) {
  const flat = Math.hypot(to.x - from.x, to.z - from.z)
  const rise = to.y - from.y
  let low = -Math.PI / 2 + 0.01
  let high = Math.PI / 4 + Math.atan2(rise, flat) / 2
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2
    if (flight(middle, flat).height < rise) low = middle
    else high = middle
  }
  return { pitch: high, ticks: flight(high, flat).ticks }
}

function leadShot (bow, target, travel) {
  let ticks = target.distanceTo(bow) / FULL_DRAW_SPEED
  let spot = target
  let shot
  for (let i = 0; i < 6; i++) {
    spot = target.plus(travel(ticks + PACKET_LAG))
    shot = solve(bow, spot)
    ticks = shot.ticks
  }
  const yaw = Math.atan2(spot.z - bow.z, spot.x - bow.x)
  return { spot, direction: directionOf(yaw, shot.pitch) }
}

const directionOf = (yaw, pitch) =>
  new Vec3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch))

function arcIsClear (bot, from, to) {
  const { pitch, ticks } = solve(from, to)
  const velocity = directionOf(Math.atan2(to.z - from.z, to.x - from.x), pitch).scaled(FULL_DRAW_SPEED)
  let at = from.clone()
  for (let tick = 0; tick < ticks; tick++) {
    const step = velocity.scaled(Math.min(1, ticks - tick))
    if (bot.world.raycast(at, step.unit(), step.norm())) return false
    at = at.plus(step)
    velocity.scale(DRAG)
    velocity.y -= GRAVITY
  }
  return true
}

const bowOf = bot => bot.entity.position.offset(0, 1.52, 0)

function openMark (bot, target) {
  const height = target.height || 1.8
  const side = (target.width || 0.6) * 0.3
  return [0.55, 0.75, 0.3, 0.9, 0.1]
    .flatMap(up => [[0, 0], [side, 0], [-side, 0], [0, side], [0, -side]].map(([x, z]) => new Vec3(x, height * up, z)))
    .find(mark => arcIsClear(bot, bowOf(bot), target.position.plus(mark)))
}

const turned = (v, angle) => new Vec3(
  v.x * Math.cos(angle) - v.z * Math.sin(angle), v.y, v.x * Math.sin(angle) + v.z * Math.cos(angle))

const angleBetween = (a, b) => Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z)

function motionTracker (entity) {
  const seen = []
  const drift = (from, to) => to.minus(from).scaled(1 / HALF)
  const pace = () => {
    const last = seen.length - 1
    if (last < HALF) return { velocity: new Vec3(0, 0, 0), turn: 0 }
    const late = drift(seen[last - HALF], seen[last])
    if (last < 2 * HALF) return { velocity: late, turn: 0 }
    const early = drift(seen[last - 2 * HALF], seen[last - HALF])
    const steady = Math.min(early.norm(), late.norm()) > 0.1
    const turn = steady ? Math.max(-FASTEST_TURN, Math.min(FASTEST_TURN, angleBetween(early, late) / HALF)) : 0
    return { velocity: turned(late, turn * HALF / 2), turn }
  }
  return {
    sample () {
      seen.push(entity.position.clone())
      if (seen.length > 2 * HALF + 1) seen.shift()
    },
    travel (ticks) {
      const { velocity, turn } = pace()
      if (!FLYERS.has(entity.name)) velocity.y = 0
      const way = new Vec3(0, 0, 0)
      for (let t = 0; t < ticks; t++) way.add(turned(velocity, turn * t).scaled(Math.min(1, ticks - t)))
      return way
    }
  }
}

async function loose (bot, target, mark) {
  const motion = motionTracker(target)
  const aim = async () => {
    motion.sample()
    const eye = bot.entity.position.offset(0, 1.62, 0)
    const { spot, direction } = leadShot(bowOf(bot), target.position.plus(mark), motion.travel)
    await bot.lookAt(eye.plus(direction.scaled(10)), true)
    return spot
  }
  let spot = await aim()
  await bot.waitForTicks(2)
  bot.activateItem()
  const longest = shellIsShut(target) ? TICKS_TO_HOLD : TICKS_TO_DRAW + TICKS_TO_WAIT
  for (let drawn = 0; drawn < longest; drawn++) {
    if (drawn >= TICKS_TO_DRAW && !shellIsShut(target) && arcIsClear(bot, bowOf(bot), spot)) break
    await bot.waitForTicks(1)
    if (!bot.entities[target.id]) break
    spot = await aim()
  }
  await bot.waitForTicks(1)
  bot.deactivateItem()
  return true
}

module.exports = { loose, openMark }
