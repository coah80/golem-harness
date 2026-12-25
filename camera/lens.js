const { Vec3 } = require('vec3')

const DEG = Math.PI / 180
const EYES = 1.62
const VIEWER_EYES = 1.6
const FROM_WALL = 0.3

module.exports = (bot, { back, orbit, tilt, drop }) => () => {
  const yaw = bot.entity.yaw + orbit * DEG
  const pitch = -tilt * DEG
  const flat = Math.cos(pitch)
  const behind = new Vec3(Math.sin(yaw) * flat, -Math.sin(pitch), Math.cos(yaw) * flat)
  const subject = bot.entity.position.offset(0, EYES - drop, 0)
  let wall = null
  bot.world.raycast(subject, behind, back, (block, ray) => {
    wall = block.boundingBox === 'block' && ray.intersect(block.shapes, block.position)
    return !!wall
  })
  const room = wall ? Math.max(1, wall.pos.distanceTo(subject) - FROM_WALL) : back
  return { position: subject.plus(behind.scaled(room)).offset(0, -VIEWER_EYES, 0), yaw, pitch }
}
