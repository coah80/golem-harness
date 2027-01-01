const CLOUD_BERTH = 7.5
const FIREBALL_BERTH = 9
const STOREYS = 5
const HEADINGS = 16
const LOOKAHEAD = [1, 2, 3, 4]
const DEEPEST_DROP = 3
const LONGEST_RUN_TICKS = 100

module.exports = (bot, { beforeRun, afterRun }) => {
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  const berth = e => e.name === 'dragon_fireball' ? FIREBALL_BERTH : CLOUD_BERTH
  const clouds = within => Object.values(bot.entities).filter(e =>
    /^(area_effect_cloud|dragon_fireball)$/.test(e.name) &&
    Math.abs(e.position.y - bot.entity.position.y) < (e.name === 'dragon_fireball' ? 20 : STOREYS) &&
    flat(e.position, bot.entity.position) < berth(e) + within)

  const solid = at => bot.blockAt(at)?.boundingBox === 'block'
  const walkable = at => {
    if (solid(at.offset(0, 2, 0)) || (solid(at) && solid(at.offset(0, 1, 0)))) return false
    for (let down = 0; down <= DEEPEST_DROP; down++) {
      const ground = bot.blockAt(at.offset(0, -down, 0))
      if (/lava|end_portal/.test(ground?.name)) return false
      if (ground?.boundingBox === 'block') return true
    }
    return false
  }

  const wayOut = danger => {
    const here = bot.entity.position
    let best = null
    for (let i = 0; i < HEADINGS; i++) {
      const angle = i * 2 * Math.PI / HEADINGS
      const dx = Math.cos(angle), dz = Math.sin(angle)
      if (!LOOKAHEAD.every(k => walkable(here.offset(dx * k, 0, dz * k)))) continue
      const there = here.offset(dx * 4, 0, dz * 4)
      const room = Math.min(...danger.map(e => flat(e.position, there) - berth(e)))
      if (!best || room > best.room) best = { dx, dz, room }
    }
    return best
  }

  return {
    name: 'breath', on: true, active: false,
    check: () => clouds(0).length > 0,
    async act () {
      beforeRun()
      bot.deactivateItem()
      const started = bot.health
      try {
        for (let tick = 0; tick < LONGEST_RUN_TICKS; tick += 2) {
          const danger = clouds(1.5)
          const way = danger.length && wayOut(danger)
          if (!way) break
          await bot.look(Math.atan2(-way.dx, -way.dz), 0, true)
          bot.setControlState('forward', true)
          bot.setControlState('sprint', true)
          bot.setControlState('jump', solid(bot.entity.position.offset(way.dx, 0.2, way.dz)))
          await bot.waitForTicks(2)
        }
      } finally {
        for (const key of ['forward', 'sprint', 'jump']) bot.setControlState(key, false)
        afterRun(started)
      }
    }
  }
}
