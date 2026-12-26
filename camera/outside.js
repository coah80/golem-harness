const { Vec3 } = require('vec3')

const DEG = Math.PI / 180
const EYES = 1.62
const FROM_WALL = 0.3
const CLOSEST = 1

module.exports = function placeOutside (bot, { back, orbit, tilt, drop }) {
  const [turn, pitch] = [orbit * DEG, -tilt * DEG]
  const yaw = bot.entity.yaw + turn
  const behind = new Vec3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
  const subject = bot.entity.position.offset(0, (bot.entity.eyeHeight || EYES) - drop, 0)
  const wall = bot.world.raycast(subject, behind, back, block => block.boundingBox === 'block')
  const reach = wall?.intersect ? wall.intersect.distanceTo(subject) - FROM_WALL : 0
  const room = wall ? Math.max(CLOSEST, reach) : back
  return { back: room, turn, pitch, drop }
}
