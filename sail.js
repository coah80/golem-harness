const { Vec3 } = require('vec3')
const { goals } = require('mineflayer-pathfinder')

const TICK = 50
const PUSH = 0.04
const DRAG = 0.9
const HALF_WIDTH = 0.72
const LOOK_AHEAD = 2.4
const RIDER_DROP = 0.41
const BENDS = [0, 12, -12, 25, -25, 40, -40, 60, -60, 85, -85].map(d => d * Math.PI / 180)
const WET = new Set(['water', 'kelp', 'kelp_plant', 'seagrass', 'tall_seagrass', 'bubble_column'])
const isBoat = e => e && /_(boat|raft)$/.test(e.name || '')

module.exports = (app, bot, { ok, err, swim }) => {
  const rest = ms => new Promise(resolve => setTimeout(resolve, ms))
  const water = p => WET.has((bot.blockAt(p) || {}).name)
  const input = keys => bot._client.write('player_input', { inputs: { forward: false, backward: false, left: false, right: false, jump: false, shift: false, sprint: false, ...keys } })

  let corrected = null
  bot._client.on('vehicle_move', p => {
    if (isBoat(bot.vehicle)) corrected = new Vec3(p.x, p.y, p.z)
  })

  bot._client.on('set_passengers', ({ entityId, passengers }) => {
    const boat = bot.vehicle
    if (!boat || boat.id !== entityId || passengers.includes(bot.entity.id)) return
    bot.vehicle = null
    bot.emit('dismount', boat)
  })

  function fits (x, y, z) {
    for (const dx of [-HALF_WIDTH, HALF_WIDTH]) {
      for (const dz of [-HALF_WIDTH, HALF_WIDTH]) {
        const cell = new Vec3(x + dx, y + 0.1, z + dz).floored()
        const block = bot.blockAt(cell)
        if (!block || block.boundingBox === 'block') return false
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
    const item = bot.inventory.items().find(i => /_(boat|raft)$/.test(i.name))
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
    await bot.activateEntity(boat)
    for (let i = 0; i < 20 && !bot.vehicle; i++) await rest(100)
    if (!isBoat(bot.vehicle)) throw new Error('could not get in')
  }

  async function ashore () {
    const boat = bot.vehicle
    input({ shift: true })
    await rest(200)
    input({})
    bot.physicsEnabled = true
    for (let i = 0; i < 10 && bot.vehicle; i++) await rest(100)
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
    return bot.inventory.items().some(i => /_(boat|raft)$/.test(i.name))
  }

  async function row (x, z, seconds) {
    const boat = bot.vehicle
    const until = Date.now() + seconds * 1000
    let speed = 0
    let why = 'time'
    let due = Date.now()
    let at = boat.position.clone()
    corrected = null
    bot.physicsEnabled = false
    while (Date.now() < until) {
      if (bot.vehicle !== boat) { why = 'thrown out'; break }
      if (corrected) {
        at = corrected
        corrected = null
        speed = 0
      }
      if (Math.hypot(x - at.x, z - at.z) < 2) { why = 'there'; break }
      const heading = openHeading(at, Math.atan2(z - at.z, x - at.x))
      if (heading === undefined) { why = 'land ahead'; break }
      speed = speed * DRAG + PUSH
      at.set(at.x + Math.cos(heading) * speed, at.y, at.z + Math.sin(heading) * speed)
      const yaw = heading * 180 / Math.PI - 90
      input({ forward: true })
      bot._client.write('steer_boat', { leftPaddle: true, rightPaddle: true })
      bot._client.write('vehicle_move', { x: at.x, y: at.y, z: at.z, yaw, pitch: 0, onGround: false })
      bot.entity.position.set(at.x, at.y - RIDER_DROP, at.z)
      bot.entity.velocity.set(0, 0, 0)
      bot.entity.yaw = Math.PI - (yaw * Math.PI / 180)
      due = Math.max(due + TICK, Date.now() - 4 * TICK)
      if (due > Date.now()) await rest(due - Date.now())
    }
    boat.position.update(at)
    input({})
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

  bot.on('dismount', () => { bot.physicsEnabled = true })

  return { getOut: async () => { if (bot.vehicle) await ashore() } }
}
