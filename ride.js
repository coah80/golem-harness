const { Vec3 } = require('vec3')

const TICK = 50
const ADRIFT = 4
const DEG = Math.PI / 180
const WATER = /^(water|kelp|kelp_plant|seagrass|tall_seagrass|bubble_column)$/

const isWater = block => WATER.test(block.name)

module.exports = (bot, wire) => {
  const rest = ms => new Promise(resolve => setTimeout(resolve, ms))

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

  const letOff = (mount, staying) => {
    const riders = mount.passengers || []
    mount.passengers = riders.filter(({ id }) => staying.includes(id))
    for (const rider of riders) if (!staying.includes(rider.id) && rider.vehicle === mount) rider.vehicle = null
    if (bot.vehicle !== mount || staying.includes(bot.entity.id)) return
    bot.vehicle = null
    bot.emit('dismount', mount)
  }

  bot._client.on('set_passengers', ({ entityId, passengers }) => {
    const mount = bot.entities[entityId]
    if (mount) letOff(mount, passengers)
  })
  bot.on('entityGone', mount => letOff(mount, []))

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

  const saddled = steed => (steed.equipment || []).some(i => i && i.name === 'saddle')

  async function hold (name) {
    if ([bot.heldItem, bot.inventory.slots[45]].some(i => i && i.name === name)) return
    const item = bot.inventory.items().find(i => i.name === name)
    if (!item) throw new Error(`that needs a ${name}`)
    await bot.equip(item, 'hand')
  }

  async function saddle (steed) {
    if (saddled(steed)) return
    await hold('saddle')
    await bot.activateEntity(steed)
    for (let i = 0; i < 20 && !saddled(steed); i++) await rest(100)
    if (!saddled(steed)) throw new Error('the saddle did not go on')
  }

  async function dismount () {
    wire.steer({ leave: true })
    await rest(200)
    wire.steer({})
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
      wire.steer(next.keys)
      bot._client.write('vehicle_move', { x: at.x, y: at.y, z: at.z, yaw: next.yaw, pitch: next.pitch || 0, onGround: next.onGround || false })
      bot.entity.position.set(next.seat.x, next.seat.y, next.seat.z)
      bot.entity.velocity.set(0, 0, 0)
      bot.entity.yaw = Math.PI - next.yaw * DEG
      due = Math.max(due + TICK, Date.now() - 4 * TICK)
      if (due > Date.now()) await rest(due - Date.now())
    }
    steed.position.update(corrected || at)
    ridden = null
    wire.steer({})
    return why
  }

  return { isWater, rest, hold, saddle, mount, dismount, steer }
}
