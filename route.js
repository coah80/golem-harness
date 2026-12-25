const { Vec3 } = require('vec3')

const GREED = 1.4
const STEP_COST = 1
const LEAP_COST = 4
const DROP_COST = 0.5
const WET_COST = 5
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]

function heap () {
  const items = []
  const up = i => {
    while (i > 0) {
      const above = (i - 1) >> 1
      if (items[above].rank <= items[i].rank) return
      ;[items[above], items[i]] = [items[i], items[above]]
      i = above
    }
  }
  const down = i => {
    while (true) {
      let least = i
      for (const below of [2 * i + 1, 2 * i + 2]) if (below < items.length && items[below].rank < items[least].rank) least = below
      if (least === i) return
      ;[items[least], items[i]] = [items[i], items[least]]
      i = least
    }
  }
  return {
    get size () { return items.length },
    push (item) { up(items.push(item) - 1) },
    pop () {
      const top = items[0]
      const last = items.pop()
      if (items.length) {
        items[0] = last
        down(0)
      }
      return top
    }
  }
}

module.exports = function route (world, { wide, tall, rise, drop, harmful, isWater }, from, goal, near, shunned, budget) {
  const cells = Math.ceil(wide)
  const middle = cells / 2
  const head = Math.ceil(tall)
  const at = new Vec3(0, 0, 0)

  const kinds = new Map()
  function kind (x, y, z) {
    at.x = x; at.y = y; at.z = z
    const block = world.getBlock(at)
    const id = block.stateId
    if (id !== undefined && kinds.has(id)) return kinds.get(id)
    const top = block.shapes.reduce((most, s) => Math.max(most, s[4]), 0)
    const found = harmful.test(block.name) ? 'harm' : isWater(block) ? 'water' : top > 1 ? 'tall' : /leaves$/.test(block.name) ? 'leafy' : top > 0.5 || block.floor ? 'full' : 'free'
    if (id !== undefined) kinds.set(id, found)
    return found
  }

  function roomToSit (x, z, y) {
    for (let dx = 0; dx < cells; dx++) for (let dz = 0; dz < cells; dz++) if (!/free|leafy/.test(kind(x + dx, y, z + dz))) return false
    return true
  }

  function stand (x, z, level) {
    let clear = 0
    for (let y = level + rise + head - 1; y >= level - drop - 1; y--) {
      let [solid, wet, harm, high] = [false, false, false, false]
      for (let dx = 0; dx < cells; dx++) {
        for (let dz = 0; dz < cells; dz++) {
          const found = kind(x + dx, y, z + dz)
          if (found === 'harm') harm = true
          else if (found === 'water') wet = true
          else if (found === 'tall') high = solid = true
          else if (found !== 'free') solid = true
        }
      }
      const up = y + (high ? 2 : 1)
      if ((solid || wet) && !harm && clear >= head + up - y - 1 && up <= level + rise && roomToSit(x, z, up + head)) return { y: up, wet: wet && !solid }
      clear = solid || wet || harm ? 0 : clear + 1
      if (harm && y < level) return null
    }
    return null
  }

  const key = (x, z) => x * 67108864 + z
  const left = (x, z) => Math.max(0, Math.hypot(x + middle - goal.x, z + middle - goal.z) - near)
  const start = { x: Math.floor(from.x - middle + 0.5), z: Math.floor(from.z - middle + 0.5), y: Math.round(from.y), cost: 0, back: null }
  start.left = left(start.x, start.z)
  start.rank = start.left * GREED
  const best = new Map([[key(start.x, start.z), 0]])
  const open = heap()
  open.push(start)
  let closest = start
  for (let spent = 0; open.size && spent < budget; spent++) {
    const here = open.pop()
    if (here.cost > best.get(key(here.x, here.z))) continue
    if (here.left < closest.left) closest = here
    if (here.left === 0) break
    const reached = []
    for (const [i, [dx, dz]] of SIDES.entries()) {
      if (i > 3 && !(reached[dx > 0 ? 0 : 1] && reached[dz > 0 ? 2 : 3])) continue
      const [x, z] = [here.x + dx, here.z + dz]
      const spot = stand(x, z, here.y)
      if (!spot) continue
      const climb = spot.y - here.y
      reached[i] = climb <= 1
      const cost = here.cost + Math.hypot(dx, dz) * (spot.wet ? WET_COST : 1) + (shunned.get(key(x, z)) || 0) +
        (climb > 1 ? LEAP_COST : climb === 1 ? STEP_COST : -climb * DROP_COST)
      const id = key(x, z)
      if (cost >= (best.get(id) ?? Infinity)) continue
      best.set(id, cost)
      const far = left(x, z)
      open.push({ x, z, y: spot.y, cost, left: far, rank: cost + far * GREED, back: here })
    }
  }
  const way = []
  for (let node = closest; node; node = node.back) way.unshift(new Vec3(node.x + middle, node.y, node.z + middle))
  const shun = (spot, much) => {
    const [cx, cz] = [Math.floor(spot.x - middle + 0.5), Math.floor(spot.z - middle + 0.5)]
    for (let x = cx - 1; x <= cx + 1; x++) for (let z = cz - 1; z <= cz + 1; z++) shunned.set(key(x, z), (shunned.get(key(x, z)) || 0) + much)
  }
  return { way, whole: closest.left === 0, shun }
}
