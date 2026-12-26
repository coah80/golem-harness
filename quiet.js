const LOUD_UNDERFOOT = new Set(['sculk_sensor', 'calibrated_sculk_sensor', 'sculk_shrieker'])

module.exports = (app, bot, { ok }) => {
  let quiet = false
  let steer
  bot.once('spawn', () => {
    steer = bot.setControlState
    bot.setControlState = (control, on) => {
      if (quiet && control === 'sneak') return
      steer(control, quiet && control === 'sprint' ? false : on)
    }
    bot.on('physicsTick', creep)
  })

  let path = []
  bot.on('path_update', result => {
    path = result.path
  })

  const pastEdge = ({ position }) => bot.blockAt(position.offset(0, -0.3, 0))?.boundingBox !== 'block'
  const goesDown = ({ position }) => bot.pathfinder.isMoving() && path[0]?.y < position.y - 0.5
  const creep = () => {
    if (!quiet) return
    const me = bot.entity
    const down = me.onGround && goesDown(me)
    if (down) steer('forward', true)
    steer('sneak', !(down && pastEdge(me)))
  }

  const loud = spot => LOUD_UNDERFOOT.has(bot.blockAt(spot)?.name)
  const avoidLoud = ({ position }) => quiet && (loud(position) || loud(position.offset(0, -1, 0))) ? 100 : 0
  const wearing = new WeakSet()
  function soften () {
    const legs = bot.pathfinder.movements
    legs.allowSprinting = legs.allowParkour = !quiet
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
