const { Vec3 } = require('vec3')

const FULL_BREATH = 20
const TURN_BACK = 7
const SNEAK_SINK = 0.04

module.exports = (app, bot, { ok, err }) => {
  let sinking = false
  bot.on('physicsTick', () => {
    if (sinking && bot.entity.isInWater) bot.entity.velocity.y -= SNEAK_SINK
  })

  const rest = ms => new Promise(resolve => setTimeout(resolve, ms))
  const breath = () => bot.oxygenLevel ?? FULL_BREATH
  const submerged = () => (bot.blockAt(bot.entity.position.offset(0, 1.62, 0)) || {}).name !== 'air'

  const wet = b => b && b.boundingBox !== 'block' && b.name !== 'air'
  const open = b => b && b.boundingBox !== 'block'

  function shaftUp (x, y, z) {
    for (let up = 0; up < 40; up++) {
      const b = bot.blockAt(new Vec3(x, y + up, z))
      if (!open(b)) return false
      if (b.name === 'air' || b.name === 'cave_air') return true
    }
    return false
  }

  function vent () {
    const from = bot.entity.position.floored()
    const queue = [[from, null]]
    const seen = new Set([`${from}`])
    for (let i = 0; i < queue.length && i < 4000; i++) {
      const [cell, first] = queue[i]
      if (shaftUp(cell.x, cell.y, cell.z)) return first || cell
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) {
        const next = cell.offset(dx, dy, dz)
        const key = `${next}`
        if (seen.has(key) || !wet(bot.blockAt(next)) || !open(bot.blockAt(next.offset(0, 1, 0)))) continue
        seen.add(key)
        queue.push([next, first || next])
      }
    }
    return null
  }

  let surfacing = null
  const surface = seconds => (surfacing ||= rise(seconds).finally(() => { surfacing = null }))

  async function rise (seconds = 14) {
    sinking = false
    bot.setControlState('forward', false)
    for (let i = 0; i < seconds * 20 && (submerged() || breath() < FULL_BREATH - 1); i++) {
      const at = bot.entity.position
      const way = submerged() ? vent() : null
      const flat = way ? Math.hypot(way.x + 0.5 - at.x, way.z + 0.5 - at.z) : 0
      if (flat > 0.15) await bot.lookAt(new Vec3(way.x + 0.5, at.y + 1.62, way.z + 0.5), true)
      bot.setControlState('forward', flat > 0.15)
      bot.setControlState('jump', !way || way.y >= Math.floor(at.y))
      sinking = !!way && way.y < Math.floor(at.y)
      await rest(50)
    }
    sinking = false
    bot.setControlState('forward', false)
    bot.setControlState('jump', false)
  }

  async function swim (to, near, seconds) {
    const until = Date.now() + seconds * 1000
    while (Date.now() < until) {
      const at = bot.entity.position
      const flat = Math.hypot(to.x - at.x, to.z - at.z)
      if (flat <= near && Math.abs(to.y - at.y) <= Math.max(near, 0.8)) return 'there'
      if (submerged() && breath() < TURN_BACK && to.y < at.y + 2) {
        await surface()
        return 'out of breath'
      }
      await bot.lookAt(new Vec3(to.x, at.y + 1.62, to.z), true)
      bot.setControlState('forward', flat > Math.min(near, 0.4))
      bot.setControlState('jump', at.y < to.y - 0.3)
      sinking = at.y > to.y + 0.3
      await rest(50)
    }
    return 'time'
  }

  app.get('/swim', async (req, res) => {
    try {
      bot.pathfinder.setGoal(null)
      const q = req.query
      let why
      if (q.up) {
        await surface()
        why = submerged() ? 'still under' : 'surfaced'
      } else {
        const to = new Vec3(parseFloat(q.x) + 0.5, parseFloat(q.y), parseFloat(q.z) + 0.5)
        if (![to.x, to.y, to.z].every(Number.isFinite)) return err(res, new Error('x, y and z, or up=1'))
        why = await swim(to, parseFloat(q.range || '1'), Math.min(40, parseFloat(q.seconds || '15')))
      }
      ok(res, { why, pos: bot.entity.position, breath: breath() })
    } catch (e) { err(res, e) } finally {
      sinking = false
      bot.setControlState('forward', false)
      if (!submerged()) bot.setControlState('jump', false)
    }
  })

  return { surface, swim }
}
