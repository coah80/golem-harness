const TRACK_WITHIN = 40
const SWING_WITHIN = 4.6
const SWINGS = 4
const THRUST = 0.1
const DRAG = 0.95

module.exports = (bot, { isOn, onSwing }) => {
  const flights = new Map()

  const follow = ball => {
    const flight = flights.get(ball.id)
    if (!flight) {
      const fresh = { heard: ball.position.clone(), at: ball.position.clone(), speed: ball.velocity.clone(), age: 0, swings: 0 }
      flights.set(ball.id, fresh)
      return fresh
    }
    flight.age++
    if (ball.position.equals(flight.heard)) {
      const heading = flight.speed.norm() ? flight.speed.unit().scaled(THRUST) : flight.speed
      flight.speed = flight.speed.plus(heading).scaled(DRAG)
      flight.at = flight.at.plus(flight.speed)
    } else {
      flight.speed = ball.position.minus(flight.heard).scaled(1 / flight.age)
      flight.heard = ball.position.clone()
      flight.at = ball.position.clone()
      flight.age = 0
    }
    return flight
  }

  bot.on('physicsTick', () => {
    if (!isOn()) return
    const eye = bot.entity.position.offset(0, bot.entity.height, 0)
    for (const ball of Object.values(bot.entities)) {
      if (ball.name !== 'fireball') continue
      const flight = follow(ball)
      const centre = flight.at.offset(0, 0.5, 0)
      const gap = centre.distanceTo(eye)
      const incoming = eye.minus(centre).dot(flight.speed) > 0
      if (!incoming || gap > TRACK_WITHIN || flight.swings >= SWINGS) continue
      bot.lookAt(centre, true)
      if (gap > SWING_WITHIN) return
      bot.attack(ball)
      if (!flight.swings++) onSwing(gap)
      return
    }
  })
  bot.on('entityGone', gone => flights.delete(gone.id))
}
