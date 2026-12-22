import { boxOf } from './Lookup.js'
import { inside } from './polygon.js'

const EPS = 0.03
const IN = 0.12

function normalOf(points) {
  const n = [0, 0, 0]
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]
    n[0] += (p[1] - q[1]) * (p[2] + q[2])
    n[1] += (p[2] - q[2]) * (p[0] + q[0])
    n[2] += (p[0] - q[0]) * (p[1] + q[1])
  })
  const length = Math.hypot(...n)
  return length < 1e-6 ? null : n.map((v) => v / length)
}

/** Roof faces from the laser scan model. Heights are metres above the base of the building. */
export function measuredRoof({ points, faces, walls }) {
  const shapes = []
  for (const face of faces) {
    const corners = face.map((i) => points[i])
    const normal = normalOf(corners)
    if (!normal || Math.abs(normal[1]) < 0.02) continue
    const n = normal[1] < 0 ? normal.map((v) => -v) : normal
    const ring = corners.map(([x, , z]) => [x, z])
    shapes.push({ points: corners, normal: n, ring, box: boxOf(ring), plane: n[0] * corners[0][0] + n[1] * corners[0][1] + n[2] * corners[0][2] })
  }
  /** Height of the highest face over a point, or null beside the roof. */
  const height = (x, z) => {
    let best = null
    for (const { ring, box, normal: n, plane } of shapes) {
      if (x < box[0] || x > box[1] || z < box[2] || z > box[3] || !inside(ring, x, z)) continue
      const y = (plane - n[0] * x - n[2] * z) / n[1]
      if (best === null || y > best) best = y
    }
    return best
  }
  const steps = walls.map((wall) => {
    const corners = wall.map((i) => points[i])
    const normal = normalOf(corners)
    if (!normal) return null
    // A step between two levels faces the lower one.
    const [cx, cz] = [0, 2].map((k) => corners.reduce((sum, p) => sum + p[k], 0) / corners.length)
    const side = (k) => height(cx + normal[0] * k, cz + normal[2] * k) ?? 0
    return { points: corners, normal: side(0.3) > side(-0.3) ? normal.map((v) => -v) : normal }
  }).filter(Boolean)
  return { faces: shapes, steps, height, points }
}

/** The upper edge of a wall where it meets the roof: straight pieces { s0, s1, y0, y1 } along the wall. */
export function wallTop(roof, wall) {
  const cuts = [0, wall.length]
  for (const [x, , z] of roof.points) {
    const [dx, dz] = [x - wall.at(0, 0)[0], z - wall.at(0, 0)[2]]
    const s = dx * wall.r[0] + dz * wall.r[1]
    if (Math.abs(dx * wall.n[0] + dz * wall.n[1]) < 0.35 && s > 0.1 && s < wall.length - 0.1) cuts.push(s)
  }
  cuts.sort((a, b) => a - b)
  const pieces = []
  for (let i = 1; i < cuts.length; i++) {
    const [s0, s1] = [cuts[i - 1], cuts[i]]
    if (s1 - s0 < 2 * EPS) continue
    const at = (s) => {
      const [x, , z] = wall.at(s, 0, -IN)
      return roof.height(x, z)
    }
    const [y0, y1] = [at(s0 + EPS), at(s1 - EPS)]
    if (y0 === null && y1 === null) continue
    pieces.push({ s0, s1, y0: y0 ?? y1, y1: y1 ?? y0 })
  }
  return pieces
}
