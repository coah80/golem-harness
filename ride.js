const { Vec3 } = require('vec3')

const TICK = 50
const ADRIFT = 4
const DEG = Math.PI / 180
const STILL = { forward: false, backward: false, left: false, right: false, jump: false, shift: false, sprint: false }

module.exports = bot => {
  const rest = ms => new Promise(resolve => setTimeout(resolve, ms))
  const input = keys => bot._client.write('player_input', { inputs: { ...STILL, ...keys } })

  bot.once('spawn', () => {
    const walkTicks = bot.waitForTicks
    bot.waitForTicks = ticks => bot.vehicle ? rest(ticks * TICK) : walkTicks(ticks)
  })

  let corrected = null
  let ridden = null
  bot._client.on('vehicle_move', p => {
    if (bot.vehicle) corrected = new Vec3(p.x, p.y, p.z)
  })
  bot._client.on('sync_entity_position', ({ entityId, x, y, z }) => {
    if (bot.vehicle?.id !== entityId) return
    const real = new Vec3(x, y, z)
    if (!ridden || real.distanceTo(ridden) > ADRIFT) corrected = real
  })

  bot._client.on('set_passengers', ({ entityId, passengers }) => {
    const mount = bot.vehicle
    if (!mount || mount.id !== entityId || passengers.includes(bot.entity.id)) return
    mount.passengers = (mount.passengers || []).filter(rider => rider.id !== bot.entity.id)
    bot.vehicle = null
    bot.emit('dismount', mount)
  })

  bot.on('dismount', () => { bot.physicsEnabled = true })

  const heading = { onGround: false, flags: { onGround: false, hasHorizontalCollision: undefined } }
  setInterval(() => {
    if (!bot.vehicle || !bot.entity) return
    const [yaw, pitch] = [(Math.PI - bot.entity.yaw) / DEG, -bot.entity.pitch / DEG]
    if (heading.yaw !== yaw || heading.pitch !== pitch) bot._client.write('look', Object.assign(heading, { yaw, pitch }))
    bot.emit('move', bot.entity.position)
  }, 2 * TICK)

  async function mount (entity) {
    await bot.activateEntity(entity)
    for (let i = 0; i < 20 && !bot.vehicle; i++) await rest(100)
    if (bot.vehicle !== entity) throw new Error('could not get on')
  }

  async function dismount () {
    input({ shift: true })
    await rest(200)
    input({})
    for (let i = 0; i < 10 && bot.vehicle; i++) await rest(100)
    return !bot.vehicle
  }

  async function steer (step, seconds) {
    const steed = bot.vehicle
    const until = Date.now() + seconds * 1000
    let why = 'time'
    let due = Date.now()
    let at = steed.position.clone()
    corrected = null
    bot.physicsEnabled = false
    while (Date.now() < until) {
      if (bot.vehicle !== steed) { why = 'thrown out'; break }
      const pushedBack = corrected
      corrected = null
      const next = step(pushedBack || at, !!pushedBack)
      if (next.why) { why = next.why; break }
      at = ridden = next.at
      input(next.keys)
      bot._client.write('vehicle_move', { x: at.x, y: at.y, z: at.z, yaw: next.yaw, pitch: next.pitch || 0, onGround: false })
      bot.entity.position.set(next.seat.x, next.seat.y, next.seat.z)
      bot.entity.velocity.set(0, 0, 0)
      bot.entity.yaw = Math.PI - next.yaw * DEG
      due = Math.max(due + TICK, Date.now() - 4 * TICK)
      if (due > Date.now()) await rest(due - Date.now())
    }
    steed.position.update(corrected || at)
    ridden = null
    input({})
    return why
  }

  return { rest, input, mount, dismount, steer }
}
