const { Vec3 } = require('vec3')

const HALF_CHARGED = 0.848
const REACH = 2.95
const SIGHT = 96
const PATIENCE = 120
const BOW_RANGE = [9, 70]
const USING_ITEM = 1
const HAND_STATE = 8

module.exports = (app, bot, tools) => {
  const { ok, err, inView, bestSword, mayHit, claimLane, releaseLane, safeStop, goals, drawAndLoose } = tools

  const itemNamed = pattern => bot.inventory.items().find(item => pattern.test(item.name))
  const label = foe => foe.username || foe.name
  const distance = e => e.position.distanceTo(bot.entity.position)
  const find = name => {
    const near = Object.values(bot.entities)
      .filter(e => e !== bot.entity && e.position && [e.name, e.username].includes(name) && distance(e) < SIGHT)
      .sort((a, b) => distance(a) - distance(b))
    return near.find(inView) || near[0]
  }
  const creeperClose = () => Object.values(bot.entities).some(e => e.name === 'creeper' && e.position && distance(e) < 5 && inView(e))

  const isBlocking = foe => !!(foe.metadata?.[HAND_STATE] & USING_ITEM) && foe.equipment?.some(item => item?.name === 'shield')

  function nearestPoint (foe) {
    const eye = bot.entity.position.offset(0, 1.62, 0)
    const half = (foe.width || 0.6) / 2
    const clamp = (value, low, high) => Math.max(low, Math.min(value, high))
    return new Vec3(
      clamp(eye.x, foe.position.x - half, foe.position.x + half),
      clamp(eye.y, foe.position.y, foe.position.y + (foe.height || 1.8)),
      clamp(eye.z, foe.position.z - half, foe.position.z + half))
  }

  function safeStep (dx, dz) {
    return [0.7, 1.4].every(far => {
      const feet = bot.entity.position.offset(dx * far, 0.1, dz * far).floored()
      const at = up => bot.blockAt(feet.offset(0, up, 0))
      const deadly = block => /lava|fire|magma|cactus|powder_snow/.test(block?.name || '')
      if ([1, 0, -1, -2, -3].some(up => deadly(at(up)))) return false
      return [0, -1, -2, -3].some(up => at(up)?.boundingBox === 'block')
    })
  }

  const press = keys => {
    for (const key of ['forward', 'back', 'left', 'right', 'jump', 'sprint']) bot.setControlState(key, !!keys[key])
  }

  async function duel (name, seconds, floor) {
    const sword = bestSword()
    const cooldown = 20 / 1.6
    let foe = find(name)
    let since = 0; let sinceHurt = 99; let lost = 0; let outOfReach = 0; let closest = SIGHT; let side = 'left'; let sideFor = 12
    let chasing = false; let opened = false; let why = 'time'
    const tally = { swings: 0, crits: 0, sprintHits: 0, shieldsBroken: 0, arrows: 0 }
    const healthBefore = bot.health
    const onHurt = entity => { if (entity === bot.entity) sinceHurt = 0 }
    const onDead = entity => { if (entity === foe) why = 'won' }
    bot.on('entityHurt', onHurt)
    bot.on('entityDead', onDead)
    const stopChase = () => { if (chasing) safeStop(); chasing = false }

    try {
      safeStop()
      await bot.equip(sword, 'hand')
      const deadline = Date.now() + seconds * 1000
      while (Date.now() < deadline && why !== 'won') {
        await bot.waitForTicks(1)
        since++; sinceHurt++; sideFor--
        if (bot.health < floor) { why = 'hurt'; break }
        if (creeperClose()) { why = 'creeper'; break }

        foe = foe && bot.entities[foe.id] ? foe : find(name)
        if (!foe) {
          stopChase(); press({})
          if (++lost > 60) { why = 'gone'; break }
          continue
        }
        lost = 0

        const me = bot.entity
        const point = nearestPoint(foe)
        const reach = point.distanceTo(me.position.offset(0, 1.62, 0))
        const seen = inView(foe)
        const quiver = bot.inventory.items().some(item => item.name === 'arrow')
        if (seen && quiver && reach > BOW_RANGE[0] && reach < BOW_RANGE[1] && me.onGround) {
          stopChase(); press({})
          if (await drawAndLoose(foe)) tally.arrows++
          since = 0; outOfReach = 0
          if (bot.entities[foe.id] && distance(foe) < BOW_RANGE[0]) await bot.equip(sword, 'hand')
          continue
        }
        if (bot.heldItem?.name !== sword.name) { await bot.equip(sword, 'hand'); since = 0 }
        if (reach > 5 || !seen) {
          if (!chasing) bot.pathfinder.setGoal(new goals.GoalFollow(foe, 1.5), true)
          chasing = true; opened = false
          if (reach < closest - 1) { closest = reach; outOfReach = 0 }
          if (++outOfReach > PATIENCE) { why = 'out of reach'; break }
          continue
        }
        outOfReach = 0; closest = SIGHT
        stopChase()

        const flat = Math.hypot(foe.position.x - me.position.x, foe.position.z - me.position.z) || 1
        const dx = (foe.position.x - me.position.x) / flat
        const dz = (foe.position.z - me.position.z) / flat
        await bot.lookAt(foe.position.offset(0, (foe.height || 1.8) * 0.6, 0), true)

        const axe = isBlocking(foe) && itemNamed(/_axe$/)
        if (axe && reach <= REACH) {
          await bot.equip(axe, 'hand')
          bot.attack(foe)
          tally.shieldsBroken++; tally.swings++
          await bot.equip(sword, 'hand')
          since = 0
          continue
        }

        const charge = Math.min(1, (since + 0.5) / cooldown)
        const falling = !me.onGround && me.velocity.y < -0.1
        const ready = charge >= HALF_CHARGED && reach <= REACH
        const sprinting = bot.getControlState('sprint')
        const waitForFall = opened && !me.onGround && !falling
        if (ready && !waitForFall) {
          bot.attack(foe)
          tally.swings++
          if (falling && !sprinting) tally.crits++
          else if (sprinting) tally.sprintHits++
          since = 0; opened = true
          press({})
          continue
        }

        if (sideFor <= 0) { side = side === 'left' ? 'right' : 'left'; sideFor = 8 + Math.floor(Math.random() * 14) }
        const turn = side === 'left' ? 1 : -1
        const strafe = reach < 3.6 && safeStep(dz * turn, -dx * turn)
        const ahead = safeStep(dx, dz)
        const tooClose = reach < 2 && since < 9
        press({
          forward: ahead && !tooClose && reach > 2.3,
          back: tooClose && safeStep(-dx, -dz),
          left: strafe && side === 'left',
          right: strafe && side === 'right',
          sprint: ahead && (reach > 3.4 || !opened),
          jump: me.onGround && (sinceHurt === 1 || (opened && reach < 3.6 && since >= 4 && since <= 7) || (reach > 4 && ahead))
        })
      }
    } finally {
      bot.off('entityHurt', onHurt)
      bot.off('entityDead', onDead)
      stopChase()
      press({})
    }
    return { why, foe: name, ...tally, healthBefore: +healthBefore.toFixed(1), health: +bot.health.toFixed(1) }
  }

  const swordFight = async (name, seconds, floor) => {
    claimLane('strike', seconds * 1000 + 2000)
    try { return await duel(name, seconds, floor) } finally { releaseLane() }
  }

  app.get('/duel', async (req, res) => {
    const name = req.query.name
    const foe = name && find(name)
    if (!foe) return err(res, new Error(`no ${name || 'name='} within ${SIGHT}`))
    if (/creeper/.test(foe.name)) return err(res, new Error('creepers get arrows, not a sword'))
    if (!mayHit(foe)) return err(res, new Error(`${label(foe)} is not in war.json and has not hit me in the last 5 minutes`))
    if (!bestSword()) return err(res, new Error('no sword in inventory'))
    const seconds = Math.min(40, parseFloat(req.query.seconds || '20'))
    try {
      ok(res, await swordFight(name, seconds, parseFloat(req.query.floor || '7')))
    } catch (e) { err(res, e) }
  })

  return swordFight
}
