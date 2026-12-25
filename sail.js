const { Vec3 } = require('vec3')
const { goals } = require('mineflayer-pathfinder')
const seatOn = require('./seats')

const PUSH = 0.04
const DRAG = 0.9
const HALF_WIDTH = 0.72
const LOOK_AHEAD = 2.4
const BENDS = [0, 12, -12, 25, -25, 40, -40, 60, -60, 85, -85].map(d => d * Math.PI / 180)
const WET = new Set(['water', 'kelp', 'kelp_plant', 'seagrass', 'tall_seagrass', 'bubble_column'])
const BOAT = /(^|_)(boat|raft)$/
const isBoat = e => e && BOAT.test(e.name || '')

module.exports = (app, bot, { ok, err, swim, wire, ride: { rest, mount, dismount, steer } }) => {
  const water = p => WET.has((bot.blockAt(p) || {}).name)

  function fits (x, y, z) {
    for (const dx of [-HALF_WIDTH, HALF_WIDTH]) {
      for (const dz of [-HALF_WIDTH, HALF_WIDTH]) {
        const cell = new Vec3(x + dx, y + 0.1, z + dz).floored()
        const block = bot.blockAt(cell)
        const over = bot.blockAt(cell.offset(0, 1, 0))
        if (!block || !over || block.boundingBox === 'block' || over.boundingBox === 'block') return false
        if (!water(cell) && !water(cell.offset(0, -1, 0))) return false
      }
    }
    return true
  }

  function openHeading (from, wish) {
    return BENDS.map(b => wish + b).find(h => {
      for (let d = 0.4; d <= LOOK_AHEAD; d += 0.4) if (!fits(from.x + Math.cos(h) * d, from.y, from.z + Math.sin(h) * d)) return false
      return true
    })
  }

  async function drop (turn, nearBoat) {
    const item = bot.inventory.items().find(i => BOAT.test(i.name))
    if (!item) throw new Error('no boat in my bag')
    await bot.equip(item, 'hand')
    const eye = () => bot.entity.position.offset(0, 1.62, 0)
    if (bot.entity.isInWater) bot.setControlState('jump', true)
    try {
      for (let i = 0; i < 60 && water(eye()); i++) await rest(50)
      const here = bot.entity.position.clone()
      const reach = eye()
      const spots = bot.findBlocks({ matching: b => b.name === 'water', maxDistance: 5, count: 200, useExtraInfo: false })
        .filter(p => !water(p.offset(0, 1, 0)) && fits(p.x + 0.5, p.y + 0.5, p.z + 0.5) && reach.distanceTo(p.offset(0.5, 0.9, 0.5)) < 4.3)
        .sort((a, b) => here.distanceTo(a) - here.distanceTo(b))
      if (!spots.length) throw new Error('no open water within reach')
      const spot = spots[Math.min(turn * 3 + 2, spots.length - 1)].offset(0.5, 0.9, 0.5)
      await bot.lookAt(spot, true)
      await rest(120)
      for (let i = 0; i < 40 && water(eye()); i++) await rest(25)
      await bot.lookAt(spot, true)
      bot.activateItem()
      for (let i = 0; i < 12; i++) {
        await rest(100)
        if (nearBoat()) return nearBoat()
      }
      return null
    } finally {
      try { bot.deactivateItem() } catch (e) {}
      bot.setControlState('jump', false)
    }
  }

  async function launch () {
    const nearBoat = () => bot.nearestEntity(e => isBoat(e) && e.position.distanceTo(bot.entity.position) < 4.5)
    let boat = nearBoat()
    for (let turn = 0; turn < 4 && !boat; turn++) boat = await drop(turn, nearBoat)
    if (!boat) throw new Error('the boat would not go in after four tries')
    if (boat.position.distanceTo(bot.entity.position) > 3) await bot.pathfinder.goto(new goals.GoalNear(boat.position.x, boat.position.y, boat.position.z, 2)).catch(() => {})
    await mount(boat)
  }

  async function ashore () {
    const boat = bot.vehicle
    await dismount()
    bot.physicsEnabled = true
    if (!isBoat(boat)) return false
    const blade = bot.inventory.items().find(i => /_sword$/.test(i.name)) || bot.inventory.items().find(i => /_(axe|pickaxe)$/.test(i.name))
    if (blade) await bot.equip(blade, 'hand')
    for (let i = 0; i < 12 && bot.entities[boat.id]; i++) {
      await bot.lookAt(boat.position.offset(0, 0.3, 0), true)
      bot.attack(boat)
      await rest(350)
    }
    await rest(600)
    const drop = bot.nearestEntity(e => e.name === 'item' && e.position.distanceTo(bot.entity.position) < 6)
    if (drop && water(drop.position)) await swim(drop.position, 0.5, 5)
    else if (drop) await bot.pathfinder.goto(new goals.GoalNear(drop.position.x, drop.position.y, drop.position.z, 0)).catch(() => {})
    return bot.inventory.items().some(i => BOAT.test(i.name))
  }

  async function row (x, z, seconds) {
    let speed = 0
    const why = await steer((at, pushedBack) => {
      if (Math.hypot(x - at.x, z - at.z) < 2) return { why: 'there' }
      const heading = openHeading(at, Math.atan2(z - at.z, x - at.x))
      if (heading === undefined) return { why: 'land ahead' }
      speed = (pushedBack ? 0 : speed) * DRAG + PUSH
      const to = at.offset(Math.cos(heading) * speed, 0, Math.sin(heading) * speed)
      bot._client.write('steer_boat', { leftPaddle: true, rightPaddle: true })
      return { at: to, yaw: heading * 180 / Math.PI - 90, keys: { forward: true }, seat: seatOn(bot.vehicle, to, -heading - Math.PI / 2) }
    }, seconds)
    bot._client.write('steer_boat', { leftPaddle: false, rightPaddle: false })
    return why
  }

  app.get('/sail', async (req, res) => {
    try {
      if (req.query.off) {
        if (!bot.vehicle) return err(res, new Error('not in a boat'))
        return ok(res, { ashore: true, boatBack: await ashore(), pos: bot.entity.position })
      }
      const [x, z] = [parseFloat(req.query.x), parseFloat(req.query.z)]
      if (![x, z].every(Number.isFinite)) return err(res, new Error('x and z, or off=1'))
      if (!wire.hasBoats()) return err(res, new Error('rowing needs Minecraft 1.9 or newer'))
      if (!isBoat(bot.vehicle)) {
        bot.pathfinder.setGoal(null)
        await launch()
      }
      const from = bot.vehicle.position.clone()
      const why = await row(x, z, Math.min(60, parseFloat(req.query.seconds || '10')))
      ok(res, { why, moved: Math.round(from.distanceTo(bot.entity.position)), pos: bot.entity.position, aboard: !!bot.vehicle })
    } catch (e) {
      bot.setControlState('jump', false)
      bot.physicsEnabled = true
      err(res, e)
    }
  })

  return { getOut: async () => { if (isBoat(bot.vehicle)) await ashore() } }
}
