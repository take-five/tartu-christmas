import { clipHalfPlane, distanceToSegment, edge, isConvex } from './polygon.js'

export const FINE_GRID = 0.7
export const COARSE_GRID = 2.1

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
      if (cell.length) faces.push({ edge: -2, points: cell.map(([px, pz]) => [px, roofHeight(ring, free, slope, cap, px, pz), pz]) })
    }
  }
  return faces
}
