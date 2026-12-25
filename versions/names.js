const nbt = require('prismarine-nbt')
const { Vec3 } = require('vec3')
const DYES = require('./dyes')
const legacyNames = require('./legacy')

function modernNames (registry) {
  const Block = require('prismarine-block')(registry)
  const block = state => {
    const known = Block.fromStateId(state, 0)
    const props = Object.fromEntries(
      Object.entries(known.getProperties()).map(([key, value]) => [key, String(value)])
    )
    const { lights, shades, minStateId } = registry.blocksByStateId[state] || {}
    return {
      id: known.name,
      props,
      shapes: known.shapes || [],
      glow: lights?.[state - minStateId],
      murk: shades?.[state - minStateId]
    }
  }
  return { block, dye: color => DYES[color], falling: block, item: item => item.name }
}

module.exports = function openNames (bot) {
  const { settle, ...names } = bot.registry.version['<']('1.13')
    ? legacyNames(bot.registry)
    : modernNames(bot.registry)

  const stateAt = (x, y, z) => bot.world.getBlockStateId(new Vec3(x, y, z)) || 0
  const storedAt = (x, y, z) => {
    const kept = bot.world.getColumn(x >> 4, z >> 4)?.blockEntities?.[`${x & 15},${y},${z & 15}`]
    return kept && nbt.simplify(kept)
  }
  const settled = (state, x, y, z) =>
    settle
      ? settle(
          state,
          (dx, dy, dz) => stateAt(x + dx, y + dy, z + dz),
          () => storedAt(x, y, z)
        )
      : state

  return {
    ...names,
    joins: Boolean(settle),
    settled,
    stateAt,
    at: ({ x, y, z }) => names.block(settled(stateAt(x, y, z), x, y, z))
  }
}
