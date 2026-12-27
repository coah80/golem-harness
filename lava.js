const EDGE_COST = 40
const BESIDE = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]

module.exports = bot => {
  const { minStateId, maxStateId } = bot.registry.blocksByName.lava
  const isLava = spot => {
    const state = bot.world.getBlockStateId(spot)
    return state >= minStateId && state <= maxStateId
  }
  const edgeCost = ({ position }) => {
    if (!position) return 0
    for (const down of [0, -1]) {
      for (const [x, z] of BESIDE) if (isLava(position.offset(x, down, z))) return EDGE_COST
    }
    return 0
  }
  return moves => {
    moves.exclusionAreasStep.push(edgeCost)
    return moves
  }
}
