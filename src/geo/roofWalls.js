import { inside } from './polygon.js'

const BESIDE = 0.06
const FLAT = 0.03

/** Where the segment a-b meets the edges of other faces, as sorted parts of its length. */
function cutsOf(a, b, normal, faces) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
  const length = Math.hypot(dx, dz)
  const cuts = [0, 1]
  for (const { ring, box } of faces) {
    if (Math.max(a[0], b[0]) < box[0] - 0.2 || Math.min(a[0], b[0]) > box[1] + 0.2 || Math.max(a[1], b[1]) < box[2] - 0.2 || Math.min(a[1], b[1]) > box[3] + 0.2) continue
    // The line where the neighbour is sampled runs beside the edge.
    const local = ring.map(([x, z]) => [((x - a[0]) * dx + (z - a[1]) * dz) / length, (x - a[0]) * normal[0] + (z - a[1]) * normal[1] - BESIDE])
    local.forEach(([s, d], i) => {
      const [t, e] = local[(i + 1) % local.length]
      if (Math.abs(d) < 2 * BESIDE) cuts.push(s / length)
      if (d * e < 0) cuts.push((s + ((t - s) * d) / (d - e)) / length)
    })
  }
  return cuts.filter((t) => t >= 0 && t <= 1).sort((p, q) => p - q).filter((t, i, all) => !i || (t - all[i - 1]) * length > 0.02 || t === 1)
}

/**
 * The upright faces that close a roof, made from the edges of the roof faces themselves. The model has its own
 * steps, but some are missing. `steps` stand between two roof levels: { points, normal }. `rims` are the
 * edges with no roof beside them: { a, b, ya, yb, normal }.
 */
export function roofWalls(faces) {
  const [steps, rims] = [[], []]
  const level = ({ normal: n, plane }, [x, z]) => (plane - n[0] * x - n[2] * z) / n[1]
  const highest = (x, z) => {
    let best = null
    for (const face of faces) {
      const { ring, box } = face
      if (x < box[0] || x > box[1] || z < box[2] || z > box[3] || !inside(ring, x, z)) continue
      if (!best || level(face, [x, z]) > level(best, [x, z])) best = face
    }
    return best
  }
  for (const face of faces) {
    const { points } = face
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length]
      const [a, b] = [[p[0], p[2]], [q[0], q[2]]]
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (length < 0.02) return
      let normal = [(b[1] - a[1]) / length, (a[0] - b[0]) / length]
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      if (inside(face.ring, mid[0] + normal[0] * 0.01, mid[1] + normal[1] * 0.01)) normal = normal.map((v) => -v)
      const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      const own = (t) => p[1] + (q[1] - p[1]) * t
      const cuts = cutsOf(a, b, normal, faces)
      for (let k = 1; k < cuts.length; k++) {
        const [s, e] = [cuts[k - 1], cuts[k]]
        const m = (s + e) / 2
        const [x, z] = at(m)
        const over = highest(x - normal[0] * BESIDE, z - normal[1] * BESIDE)
        // Another part of the roof covers this edge.
        if (over && over !== face && level(over, [x, z]) > own(m) + FLAT) continue
        const beside = highest(x + normal[0] * BESIDE, z + normal[1] * BESIDE)
        if (!beside) {
          rims.push({ a: at(s), b: at(e), ya: own(s), yb: own(e), normal })
          continue
        }
        let [from, to] = [s, e]
        const gap = (t) => own(t) - level(beside, at(t))
        const [g0, g1] = [gap(s), gap(e)]
        if (Math.max(g0, g1) < FLAT) continue
        // The two slopes cross here, and the other face closes the rest.
        if (g0 < 0) from = s + ((e - s) * g0) / (g0 - g1)
        if (g1 < 0) to = s + ((e - s) * g0) / (g0 - g1)
        const corner = (t, y) => [at(t)[0], y, at(t)[1]]
        const low = (t) => Math.min(own(t), level(beside, at(t)))
        steps.push({ points: [corner(from, low(from)), corner(to, low(to)), corner(to, own(to)), corner(from, own(from))], normal: [normal[0], 0, normal[1]] })
      }
    })
  }
  return { steps, rims }
}
