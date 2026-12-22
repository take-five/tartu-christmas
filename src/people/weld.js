import { Lookup, boxOf } from '../geo/Lookup.js'
import { closestOnSegment } from '../geo/polygon.js'

/** Ends that are this near to another line belong to it, in metres. */
const NEAR = 0.3

/** The point where two segments cross, with its share of each, or null. */
function crossing(a, b, c, d) {
  const [rx, rz, sx, sz] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]]
  const size = rx * sz - rz * sx
  if (Math.abs(size) < 1e-9) return null
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / size
  const u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / size
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { t, u, p: [a[0] + rx * t, a[1] + rz * t] } : null
}

/**
 * Gives lines { line, bridge } a common point wherever they meet. The map of the town leaves out points on
 * straight streets, and cuts its lines at the borders of the files, so the common points are lost there.
 */
export function weld(lines) {
  const segments = new Lookup()
  lines.forEach(({ line, bridge }, k) => line.slice(1).forEach((b, i) => segments.add({ k, i, a: line[i], b, bridge }, boxOf([line[i], b], NEAR))))
  const added = lines.map(() => [])
  const moved = lines.map(({ line }) => [...line])
  const isNear = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < NEAR
  const add = (k, i, t, p) => added[k].push({ i, t, p })

  // First the ends: they take the place of a point nearby, or become a new point of the other line.
  lines.forEach(({ line }, k) => [0, line.length - 1].forEach((end) => {
    const p = moved[k][end]
    for (const s of segments.at(...p, 0)) {
      if (s.k === k) continue
      const corner = [s.i, s.i + 1].find((c) => isNear(moved[s.k][c], p))
      if (corner !== undefined) {
        moved[k][end] = moved[s.k][corner]
        return
      }
      const [x, z] = closestOnSegment(...p, s.a, s.b)
      if (!isNear([x, z], p)) continue
      add(s.k, s.i, Math.hypot(x - s.a[0], z - s.a[1]) / Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), p)
      return
    }
  }))
  // Then the crossings. A bridge does not meet the paths below it.
  lines.forEach(({ line, bridge }, k) => line.slice(1).forEach((b, i) => {
    const a = line[i]
    for (const s of segments.near(boxOf([a, b]))) {
      if (s.k <= k || Boolean(s.bridge) !== Boolean(bridge)) continue
      const found = crossing(a, b, s.a, s.b)
      if (!found || [a, b, s.a, s.b].some((q) => isNear(q, found.p))) continue
      add(k, i, found.t, found.p)
      add(s.k, s.i, found.u, found.p)
    }
  }))
  return lines.map((item, k) => {
    const more = added[k].sort((a, b) => a.i - b.i || a.t - b.t)
    const line = moved[k].flatMap((p, i) => [p, ...more.filter((m) => m.i === i).map((m) => m.p)])
    return { ...item, line: line.filter((p, i) => !i || p[0] !== line[i - 1][0] || p[1] !== line[i - 1][1]) }
  }).filter(({ line }) => line.length > 1)
}
