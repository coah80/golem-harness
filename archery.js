const { Vec3 } = require('vec3')

const FULL_DRAW_SPEED = 3
const DRAG = 0.99
const GRAVITY = 0.05
const LONGEST_FLIGHT = 80
const SAMPLES = 5
const TICKS_TO_DRAW = 22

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
  let high = Math.PI / 4
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2
    if (flight(middle, flat).height < rise) low = middle
    else high = middle
  }
  return { pitch: high, ticks: flight(high, flat).ticks }
}

function leadShot (bow, target, velocity) {
  let ticks = target.distanceTo(bow) / FULL_DRAW_SPEED
  let spot = target
  let shot
  for (let i = 0; i < 4; i++) {
    spot = target.plus(velocity.scaled(ticks))
    shot = solve(bow, spot)
    ticks = shot.ticks
  }
  const yaw = Math.atan2(spot.z - bow.z, spot.x - bow.x)
  return new Vec3(Math.cos(yaw) * Math.cos(shot.pitch), Math.sin(shot.pitch), Math.sin(yaw) * Math.cos(shot.pitch))
}

function motionTracker (entity) {
  const seen = []
  return {
    sample () {
      seen.push(entity.position.clone())
      if (seen.length > SAMPLES) seen.shift()
    },
    velocity () {
      if (seen.length < 2) return new Vec3(0, 0, 0)
      const step = seen[seen.length - 1].minus(seen[0]).scaled(1 / (seen.length - 1))
      return new Vec3(step.x, 0, step.z)
    }
  }
}

async function loose (bot, target) {
  const motion = motionTracker(target)
  const aim = () => {
    motion.sample()
    const eye = bot.entity.position.offset(0, 1.62, 0)
    const chest = target.position.offset(0, (target.height || 1.8) * 0.55, 0)
    return bot.lookAt(eye.plus(leadShot(eye.offset(0, -0.1, 0), chest, motion.velocity()).scaled(10)), true)
  }
  await aim()
  await bot.waitForTicks(2)
  bot.activateItem()
  for (let drawn = 0; drawn < TICKS_TO_DRAW; drawn++) {
    await bot.waitForTicks(1)
    if (!bot.entities[target.id]) break
    await aim()
  }
  await bot.waitForTicks(1)
  bot.deactivateItem()
  return true
}

module.exports = { loose }
