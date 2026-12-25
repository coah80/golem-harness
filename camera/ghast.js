const { box, boxFaces, moved, part, standing } = require('./meshes')
const { around, url, QUARTER } = require('./blockmodels')

const SHEET = { sheet: [64, 64] }
const GROWN = 4
const BABY = GROWN * 0.2375
const SQUEEZE = 0.9375
const MIDDLE = 8
const CURL = 0.4

const HIDE = box([-8, 0, -8], [16, 16, 16], [0, 0], SHEET)
const INNER = box([-8, 0, -8], [16, 16, 16], [0, 32], { ...SHEET, grow: -0.5 })
const GOGGLES = box([-8, -2.5, -2.5], [16, 5, 5], [0, 32], { ...SHEET, grow: 0.15 })
const TENTACLES = [
  [-3.75, 5, 5], [1.25, 5, 7], [6.25, 5, 4],
  [-6.25, 0, 5], [-1.25, 0, 5], [3.75, 0, 7],
  [-3.75, -5, 8], [1.25, -5, 8], [6.25, -5, 5]
]

const sized = by => p => p.map(n => n * by)
const tentacle = ([x, z, length], i) => moved(
  boxFaces(box([x - 1, 1 - length, z - 1], [2, length, 2], [0, 0], SHEET)),
  around('x', 0.2 * Math.sin(i) + CURL, [x, 1, z])
)
const squeezed = ([x, y, z]) => [x * SQUEEZE, MIDDLE + (y - MIDDLE) * SQUEEZE, z * SQUEEZE]

function goggles (ridden) {
  const [height, tilt] = ridden ? [10, 0] : [15, QUARTER / 2]
  const tip = around('x', tilt, [0, 0, 0])
  return moved(boxFaces(GOGGLES), p => {
    const [x, y, z] = tip(p)
    return [x, y + height, z + 5.5]
  })
}

module.exports = function ghastParts (entity, { baby, harness, ridden }) {
  const stand = standing(entity.position, entity.yaw || 0)
  const grow = sized(baby ? BABY : GROWN)
  const place = p => stand(grow(p))
  const skin = [HIDE, ...(baby ? [INNER] : [])].flatMap(boxFaces).concat(TENTACLES.flatMap(tentacle))
  const parts = [part(url(`entity/ghast/happy_ghast${baby ? '_baby' : ''}`), harness ? moved(skin, squeezed) : skin, place)]
  if (harness) parts.push(part(url(`entity/equipment/happy_ghast_body/${harness}`), [...boxFaces(HIDE), ...goggles(ridden)], place))
  return parts
}
