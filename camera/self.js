const { box, boxFaces, moved, part, standing } = require('./meshes')
const { around, url, QUARTER } = require('./blockmodels')

const SHEET = { sheet: [64, 64] }
const PLAYER = 0.9375
const HIPS = 12
const LIMBS = {
  head: { at: [-4, 24, -4], size: [8, 8, 8], skin: [[0, 0], [32, 0]], joint: [0, 24, 0] },
  body: { at: [-4, 12, -2], size: [8, 12, 4], skin: [[16, 16], [16, 32]], joint: [0, HIPS, 0] },
  rightArm: { at: [-8, 12, -2], size: [4, 12, 4], skin: [[40, 16], [40, 32]], joint: [-5, 22, 0] },
  leftArm: { at: [4, 12, -2], size: [4, 12, 4], skin: [[32, 48], [48, 48]], joint: [5, 22, 0] },
  rightLeg: { at: [-4, 0, -2], size: [4, 12, 4], skin: [[0, 16], [0, 32]], joint: [-2, HIPS, 0] },
  leftLeg: { at: [0, 0, -2], size: [4, 12, 4], skin: [[16, 48], [0, 48]], joint: [2, HIPS, 0] }
}
const COATS = [0, 0.25]
const ARMOUR = {
  helmet: { layer: 'humanoid', grow: 1, covers: { head: [0, 0] } },
  chestplate: { layer: 'humanoid', grow: 1, covers: { body: [16, 16], rightArm: [40, 16], leftArm: [40, 16] } },
  leggings: { layer: 'humanoid_leggings', grow: 0.5, covers: { body: [16, 16], rightLeg: [0, 16], leftLeg: [0, 16] } },
  boots: { layer: 'humanoid', grow: 0.9, covers: { rightLeg: [0, 16], leftLeg: [0, 16] } }
}

const still = p => p
const swing = (forward, apart = 0) => limb => {
  const { joint } = LIMBS[limb]
  const [up, out] = [around('x', -forward, joint), around('y', Math.sign(joint[0]) * apart, joint)]
  return p => out(up(p))
}
const RIDING = { rightLeg: swing(QUARTER * 0.9, QUARTER * 0.2), leftLeg: swing(QUARTER * 0.9, QUARTER * 0.2), rightArm: swing(QUARTER * 0.4), leftArm: swing(QUARTER * 0.4) }

module.exports = function selfParts (entity, { skin, worn, riding }) {
  const stand = standing(entity.position, entity.yaw)
  const place = p => stand(p.map(n => n * PLAYER))
  const nod = around('x', -entity.pitch, LIMBS.head.joint)
  const pose = limb => limb === 'head' ? nod : (riding && RIDING[limb]?.(limb)) || still
  const shape = (limb, uv, more) => moved(boxFaces(box(LIMBS[limb].at, LIMBS[limb].size, uv, more)), pose(limb))

  const bare = Object.keys(LIMBS).flatMap(limb => LIMBS[limb].skin.flatMap((uv, coat) => shape(limb, uv, { ...SHEET, grow: COATS[coat] })))
  const parts = skin ? [part(skin, bare, place)] : []
  for (const name of worn) {
    const [, stuff, piece] = name.match(/^(.+)_(helmet|chestplate|leggings|boots)$/) || []
    if (!piece) continue
    const { layer, grow, covers } = ARMOUR[piece]
    const faces = Object.entries(covers).flatMap(([limb, uv]) => shape(limb, uv, { grow, mirror: limb.startsWith('left') }))
    parts.push(part(url(`entity/equipment/${layer}/${stuff.replace('golden', 'gold')}`), faces, place))
  }
  return parts
}
