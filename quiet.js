const LOUD_UNDERFOOT = new Set(['sculk_sensor', 'calibrated_sculk_sensor', 'sculk_shrieker'])
const REACH = 0.45

module.exports = (app, bot, { ok }) => {
  let quiet = false
  let steer
  bot.once('spawn', () => {
    steer = bot.setControlState
    bot.setControlState = (control, on) => {
      if (quiet && control === 'sneak') return
      steer(control, quiet && control === 'sprint' ? false : on)
    }
  })

  const holds = spot => bot.blockAt(spot)?.boundingBox === 'block'
  const atEdge = () => {
    const { position, yaw, onGround } = bot.entity
    const ahead = position.offset(-Math.sin(yaw) * REACH, -0.3, -Math.cos(yaw) * REACH)
    return onGround && bot.getControlState('forward') && !holds(ahead)
  }
  bot.on('physicsTick', () => {
    if (quiet) steer('sneak', !atEdge())
  })

  const loud = spot => LOUD_UNDERFOOT.has(bot.blockAt(spot)?.name)
  const avoidLoud = ({ position }) => quiet && (loud(position) || loud(position.offset(0, -1, 0))) ? 100 : 0
  const wearing = new WeakSet()
  function soften () {
    const legs = bot.pathfinder.movements
    legs.allowSprinting = !quiet
    if (!wearing.has(legs)) {
      wearing.add(legs)
      legs.exclusionAreasStep.push(avoidLoud)
    }
  }

  app.get('/quiet', (req, res) => {
    if (req.query.on != null) {
      quiet = req.query.on === '1'
      soften()
      steer('sneak', quiet)
      steer('sprint', false)
    }
    ok(res, { quiet })
  })
}
