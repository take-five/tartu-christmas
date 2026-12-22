import { ShapeUtils, Vector2 } from 'three'
import { clipHalfPlane, distanceToSegment, edge, isConvex } from './polygon.js'

export const FINE_GRID = 0.7
export const COARSE_GRID = 2.1
// A wall can stand exactly on the edge of a roof face, and the cut is then made just inside.
const INSIDE = 0.002

/** Height above the eaves. Only `free` edges have eaves. A wall shared with a neighbour does not. */
export function roofHeight(ring, free, slope, cap, x, z) {
  let d = Infinity
  for (const i of free) d = Math.min(d, distanceToSegment(x, z, ring[i], ring[(i + 1) % ring.length]))
  return Math.min(cap, d * slope)
}

/** Equal-pitch roof as flat faces: { points: [x, y, z][], edge: index | -1 for the flat top }. */
export function roofFaces(ring, free, slope, cap, grid = FINE_GRID) {
  if (!free.length) return [{ points: ring.map(([x, z]) => [x, cap, z]), edge: -1 }]
  return isConvex(ring) ? convexFaces(ring, free, slope, cap) : gridFaces(ring, free, slope, cap, grid)
}

function convexFaces(ring, free, slope, cap) {
  const run = cap / slope
  // Distance from edge i as a linear function: d = c - n·p
  const planes = free.map((i) => {
    const { a, normal } = edge(ring, i)
    return { i, n: normal, c: normal[0] * a[0] + normal[1] * a[1] }
  })
  const faces = []
  for (const p of planes) {
    let part = clipHalfPlane(ring, -p.n[0], -p.n[1], run - p.c)
    for (const q of planes) {
      if (q !== p && part.length) part = clipHalfPlane(part, q.n[0] - p.n[0], q.n[1] - p.n[1], q.c - p.c)
    }
    if (part.length) {
      faces.push({ edge: p.i, points: part.map(([x, z]) => [x, Math.max(0, (p.c - p.n[0] * x - p.n[1] * z) * slope), z]) })
    }
  }
  let top = ring
  for (const p of planes) if (top.length) top = clipHalfPlane(top, p.n[0], p.n[1], p.c - run)
  if (top.length) faces.push({ edge: -1, points: top.map(([x, z]) => [x, cap, z]) })
  return faces
}

// Concave footprints have no simple closed form. A fine grid is enough because
// snow hides the small steps along the hips.
function gridFaces(ring, free, slope, cap, grid) {
  const xs = ring.map((p) => p[0])
  const zs = ring.map((p) => p[1])
  const faces = []
  for (let x = Math.min(...xs); x < Math.max(...xs); x += grid) {
    const column = clipHalfPlane(clipHalfPlane(ring, 1, 0, x + grid), -1, 0, -x)
    if (!column.length) continue
    for (let z = Math.min(...zs); z < Math.max(...zs); z += grid) {
      const cell = clipHalfPlane(clipHalfPlane(column, 0, 1, z + grid), 0, -1, -z)
      if (!cell.length) continue
      const points = cell.map(([px, pz]) => [px, roofHeight(ring, free, slope, cap, px, pz), pz])
      if (isConvex(cell)) faces.push({ edge: -2, points })
      // A cell at an inner corner of the house is an L, and a fan of triangles would miss a part of it.
      else for (const t of ShapeUtils.triangulateShape(cell.map((p) => new Vector2(...p)), [])) faces.push({ edge: -2, points: t.map((i) => points[i]) })
    }
  }
  return faces
}

/**
 * The wall under a roof along one wall line: pieces { s0, s1, y0, y1 }. They come from the drawn faces,
 * because a coarse roof lies up to half a metre lower than the exact one.
 */
export function gableUnder(faces, wall) {
  const [ox, , oz] = wall.at(0, 0)
  const pieces = []
  // A grid cell is not flat. It is drawn as triangles, and each of them is cut.
  const triangles = faces.flatMap(({ points, edge }) => (edge === -2 ? points.slice(2).map((p, i) => [points[0], points[i + 1], p]) : [points]))
  for (const points of triangles) {
    const local = points.map(([x, y, z]) => [(x - ox) * wall.r[0] + (z - oz) * wall.r[1], y, (x - ox) * wall.n[0] + (z - oz) * wall.n[1] + INSIDE])
    const cuts = local.flatMap(([s, y, d], i) => {
      const [t, h, e] = local[(i + 1) % local.length]
      return d * e < 0 ? [[s + ((t - s) * d) / (d - e), y + ((h - y) * d) / (d - e)]] : []
    }).sort((p, q) => p[0] - q[0])
    for (let k = 1; k < cuts.length; k += 2) {
      const [[a, ya], [b, yb]] = [cuts[k - 1], cuts[k]]
      const [s0, s1] = [Math.max(0, a), Math.min(wall.length, b)]
      if (s1 - s0 < 1e-3) continue
      const at = (s) => ya + ((yb - ya) * (s - a)) / (b - a)
      pieces.push({ s0, s1, y0: at(s0), y1: at(s1) })
    }
  }
  return pieces
}
