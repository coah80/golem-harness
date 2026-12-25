const LOW = /(boat|raft|minecart)$/
const LOW_UP = -0.41
const SHARED = [0.2, -0.6]
const GHAST = { out: 1.7, up: 3.4 }
const SHINS = 0.6
const SADDLES = {
  horse: 1.44375,
  donkey: 1.1125,
  mule: 1.2125,
  skeleton_horse: 1.31875,
  zombie_horse: 1.31875,
  camel: 2,
  camel_husk: 2,
  pig: 0.86875,
  nautilus: 1.1375,
  zombie_nautilus: 1.1375
}

module.exports = function seatOn (mount, at, yaw, index = 0) {
  const { name, height, passengers = [] } = mount
  const spots =
    name === 'happy_ghast'
      ? { ...GHAST, way: yaw - (index * Math.PI) / 2 }
      : LOW.test(name)
        ? { out: passengers.length > 1 ? SHARED[index] || 0 : 0, up: LOW_UP, way: yaw }
        : { out: 0, up: (SADDLES[name] ?? height) - SHINS, way: yaw }
  return at.offset(-Math.sin(spots.way) * spots.out, spots.up, -Math.cos(spots.way) * spots.out)
}
