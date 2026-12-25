const { part, uvBox } = require('./meshes')
const { url } = require('./blockmodels')

const LINKS = 16
const THICK = 0.045
const ROPES = [0x8a6a4a, 0x6e5338]
const RIBBONS = [([x, y, z], [ax, az]) => [[x + az * THICK, y, z - ax * THICK], [x - az * THICK, y, z + ax * THICK]], ([x, y, z]) => [[x, y + THICK, z], [x, y - THICK, z]]]

function along (from, to) {
  const [dx, dy, dz] = to.map((n, i) => n - from[i])
  const sag = t => dy > 0 ? dy * t * t : dy - dy * (1 - t) * (1 - t)
  return [...Array(LINKS + 1).keys()].map(i => i / LINKS).map(t => [from[0] + dx * t, from[1] + sag(t), from[2] + dz * t])
}

function leadParts (from, to) {
  const flat = Math.hypot(to[0] - from[0], to[2] - from[2]) || 1
  const across = [(to[0] - from[0]) / flat, (to[2] - from[2]) / flat]
  const points = along(from, to)
  const links = points.slice(1).map((end, i) => RIBBONS.flatMap(ribbon => {
    const [[a, b], [c, d]] = [ribbon(points[i], across), ribbon(end, across)]
    return [[a, b, c, d], [b, a, d, c]].map(corners => ({ corners, normal: [0, 1, 0], uvs: uvBox(0, 0, 0.1, 0.1) }))
  }))
  return ROPES.map((color, odd) => part(url('block/white_wool'), links.filter((_, i) => i % 2 === odd).flat(), p => p, color))
}

module.exports = bot => {
  const holders = new Map()
  bot._client.on('attach_entity', ({ entityId, vehicleId }) => {
    if (vehicleId > 0) holders.set(entityId, vehicleId)
    else holders.delete(entityId)
  })
  bot.on('entityGone', entity => holders.delete(entity.id))
  const grip = ({ position: { x, y, z }, height }, share) => [x, y + (height || 1) * share, z]
  return () => [...holders].map(([led, holder]) => [bot.entities[led], bot.entities[holder]])
    .filter(pair => pair.every(e => e?.position))
    .map(([led, holder]) => ({ id: `lead${led.id}`, parts: leadParts(grip(holder, 0.5), grip(led, 0.8)) }))
}
