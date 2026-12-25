const WHITE = 0xffffff
const FACING = { down: 0, up: 1, north: 2, south: 3, west: 4, east: 5 }
const HANGING = {
  0: [[1, 0, 0], [0, 0, 1], [0, -1, 0]],
  1: [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  2: [[-1, 0, 0], [0, 1, 0], [0, 0, -1]],
  3: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  4: [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
  5: [[0, 0, -1], [0, 1, 0], [1, 0, 0]]
}

const cuboid = ([x0, y0, z0], [x1, y1, z1]) => ({
  south: { normal: [0, 0, 1], corners: [[x0, y1, z1], [x1, y1, z1], [x0, y0, z1], [x1, y0, z1]] },
  north: { normal: [0, 0, -1], corners: [[x1, y1, z0], [x0, y1, z0], [x1, y0, z0], [x0, y0, z0]] },
  west: { normal: [-1, 0, 0], corners: [[x0, y1, z0], [x0, y1, z1], [x0, y0, z0], [x0, y0, z1]] },
  east: { normal: [1, 0, 0], corners: [[x1, y1, z1], [x1, y1, z0], [x1, y0, z1], [x1, y0, z0]] },
  up: { normal: [0, 1, 0], corners: [[x0, y1, z0], [x1, y1, z0], [x0, y1, z1], [x1, y1, z1]] },
  down: { normal: [0, -1, 0], corners: [[x0, y0, z1], [x1, y0, z1], [x0, y0, z0], [x1, y0, z0]] }
})

const uvBox = (left, top, right, bottom) => [[left, top], [right, top], [left, bottom], [right, bottom]]

const box = (at, size, uv, more = {}) => ({ at, size, uv, grow: 0, sheet: [64, 32], ...more })

function boxFaces ({ at, size: [w, h, d], uv: [u, v], grow, sheet, mirror }) {
  const sides = cuboid(at.map(n => n - grow), [at[0] + w + grow, at[1] + h + grow, at[2] + d + grow])
  const [west, east] = mirror ? [u + d + w, u] : [u, u + d + w]
  const spots = {
    south: [u + d, v + d, w, h],
    north: [u + 2 * d + w, v + d, w, h],
    west: [west, v + d, d, h],
    east: [east, v + d, d, h],
    up: [u + d, v, w, d],
    down: [u + d + w, v, w, d]
  }
  return Object.entries(spots).map(([side, [left, top, wide, tall]]) => {
    const [a, b] = mirror ? [left + wide, left] : [left, left + wide]
    return { ...sides[side], uvs: uvBox(a, top, b, top + tall).map(([s, t]) => [s / sheet[0], t / sheet[1]]) }
  })
}

const stamped = b => boxFaces(b).map(f => ({ ...f, uvs: uvBox(0, 0, 1, 1) }))
const moved = (faces, move) => faces.map(f => ({ ...f, corners: f.corners.map(move), normal: move(f.normal).map((n, i) => n - move([0, 0, 0])[i]) }))

function part (texture, faces, place, color = WHITE) {
  const out = { texture, color, positions: [], normals: [], uvs: [], indices: [] }
  for (const { corners, normal, uvs } of moved(faces, place)) {
    const first = out.positions.length / 3
    for (const corner of corners) {
      out.positions.push(...corner)
      out.normals.push(...normal.map(n => n * 16))
    }
    out.uvs.push(...uvs.flat())
    out.indices.push(first, first + 2, first + 1, first + 2, first + 3, first + 1)
  }
  return out
}

function standing ({ x, y, z }, yaw) {
  const [cos, sin] = [Math.cos(yaw) / 16, Math.sin(yaw) / 16]
  return ([left, up, front]) => [x - left * cos - front * sin, y + up / 16, z + left * sin - front * cos]
}

function hanging (cell, direction) {
  const [across, up, out] = HANGING[direction]
  const wall = [cell.x, cell.y, cell.z].map((n, i) => Math.floor(n) + 0.5 - out[i] / 2)
  return ([a, b, c]) => wall.map((n, i) => n + (across[i] * a + up[i] * b + out[i] * c) / 16)
}

const inCell = ({ x, y, z }) => ([a, b, c]) => [x + a / 16, y + b / 16, z + c / 16]

module.exports = { FACING, WHITE, box, boxFaces, cuboid, hanging, inCell, moved, part, stamped, standing, uvBox }
