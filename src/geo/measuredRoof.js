import { boxOf } from './Lookup.js'
import { distanceToSegment, inside } from './polygon.js'
import { roofWalls } from './roofWalls.js'

// A wall and the roof edge above it can be this far apart, because the outline has fewer corners.
const NEAR = 0.2
const SHORT = 0.05
// Deep enough to reach the ground of a courtyard that lies below the base of the house.
const FOOT = -3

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

/** The roof with other heights at some corners, where the survey is wrong. Each corner is { at: [x, z], y }. */
export const withCorners = (roof, corners = []) => ({
  ...roof, points: roof.points.map(([x, y, z]) => [x, corners.find(({ at }) => Math.hypot(at[0] - x, at[1] - z) < NEAR)?.y ?? y, z]),
})

/** Roof faces from the laser scan model. Heights are metres above the base of the building. */
export function measuredRoof({ points, faces }) {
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
  return { faces: shapes, ...roofWalls(shapes), height }
}

/** The part of a wall below one edge of the roof, or null when the edge does not lie on the wall. */
function onWall({ a, b, ya, yb, normal }, wall) {
  if (normal[0] * wall.n[0] + normal[1] * wall.n[1] < 0.7) return null
  const [ox, , oz] = wall.at(0, 0)
  const place = ([x, z]) => [(x - ox) * wall.r[0] + (z - oz) * wall.r[1], (x - ox) * wall.n[0] + (z - oz) * wall.n[1]]
  const [[sa, da], [sb, db]] = [place(a), place(b)]
  if (Math.max(Math.abs(da), Math.abs(db)) > NEAR || Math.min(sa, sb) < -NEAR || Math.max(sa, sb) > wall.length + NEAR) return null
  return sa < sb ? { s0: sa, s1: sb, y0: ya, y1: yb } : { s0: sb, s1: sa, y0: yb, y1: ya }
}

/** The upper edge of a wall where it meets the roof: straight pieces { s0, s1, y0, y1 } along the wall. */
export function wallTop(roof, wall) {
  const found = roof.rims.map((rim) => onWall(rim, wall)).filter((p) => p && p.s1 - p.s0 > SHORT)
  // Where a narrow part of the roof ends in a point, the edge of a lower part is also close to the wall.
  const covers = (p, q) => q.s0 < p.s0 + SHORT && q.s1 > p.s1 - SHORT && q.y0 + q.y1 > p.y0 + p.y1
  const pieces = found.filter((p) => !found.some((q) => covers(p, q))).sort((p, q) => p.s0 - q.s0)
  // The corners of the outline and of the roof differ by a few centimetres. The pieces share their ends.
  const out = []
  for (const piece of pieces) {
    const s0 = out.at(-1)?.s1 ?? 0
    if (piece.s1 - s0 > SHORT) out.push({ ...piece, s0 })
  }
  if (out.length) out.at(-1).s1 = wall.length
  return out
}

/** Walls around a courtyard: they stand under the roof edges that are not on the outline. */
export function courtWalls(roof, walls) {
  const outside = ({ a, b }) => walls.some((w) => distanceToSegment((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ...[0, w.length].map((s) => [w.at(s, 0)[0], w.at(s, 0)[2]])) < 0.5)
  return roof.rims.filter((rim) => !outside(rim))
    .map(({ a, b, ya, yb, normal }) => ({ points: [[a[0], FOOT, a[1]], [b[0], FOOT, b[1]], [b[0], yb, b[1]], [a[0], ya, a[1]]], normal: [normal[0], 0, normal[1]] }))
}
