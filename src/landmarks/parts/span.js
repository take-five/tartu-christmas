import { wallFrame } from '../../geo/MeshBuilder.js'
import { edge, simplify } from '../../geo/polygon.js'

/** The river surface in scene metres, from the 1 m ground model. */
export const WATER = -7.7

export const waterOf = (site) => site.water ?? WATER

export const lerp = (a, b, t) => a + (b - a) * t

/** Evenly spaced numbers from a to b, both included. */
export const steps = (a, b, count) => Array.from({ length: count + 1 }, (_, i) => lerp(a, b, i / count))

/**
 * Local frame of a bridge: s runs from the old town bank to the other bank,
 * d is positive to the right of a person who walks that way.
 * The ends meet the banks, and `camber` raises the middle of the deck.
 */
export function spanOf(site, { camber, half }) {
  const ring = simplify(site.ring, 0.5)
  const long = ring.map((_, i) => edge(ring, i)).reduce((a, b) => (b.length > a.length ? b : a))
  const r = long.dir[0] < 0 ? long.dir.map((c) => -c) : long.dir
  const n = [-r[1], r[0]]
  const along = site.ring.map(([x, z]) => x * r[0] + z * r[1])
  const across = site.ring.map(([x, z]) => x * n[0] + z * n[1])
  const from = Math.min(...along)
  const length = Math.max(...along) - from
  const middle = (Math.min(...across) + Math.max(...across)) / 2
  const start = [r[0] * from + n[0] * middle, r[1] * from + n[1] * middle]
  const frame = wallFrame(start, r, n)
  // The ground model is cut away under a bridge, so the banks are read a little further back.
  const bank = (s, away) => Math.max(...[1, 4, 7].map((k) => {
    const [x, , z] = frame.at(s + away * k, 0)
    return site.ground(x, z)
  }))
  const [a, b] = [bank(0, -1), bank(length, 1)]
  const height = (s) => {
    const t = Math.max(0, Math.min(1, s / length))
    return lerp(a, b, t) + camber * 4 * t * (1 - t)
  }
  const corner = (s, d) => {
    const [x, , z] = frame.at(s, 0, d)
    return [x, z]
  }
  return {
    ...frame, length, half, height,
    deck: {
      ring: [corner(0, -half), corner(length, -half), corner(length, half), corner(0, half)],
      height: (x, z) => height((x - start[0]) * r[0] + (z - start[1]) * r[1]),
    },
  }
}

/**
 * Extrudes a band along a path of [s, y] points in the plane of a wall frame.
 * `below` and `above` are the thickness on each side of the path, measured at
 * right angles to it. Both may be functions of the point index.
 */
export function sweep(builder, frame, path, { below = 0, above = 0, d0, d1, colour, top = colour, caps = true }) {
  const value = (v, i) => (typeof v === 'function' ? v(i) : v)
  const points = path.map(([s, y], i) => {
    const [p, q] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]]
    const k = Math.hypot(q[0] - p[0], q[1] - p[1])
    const n = [-(q[1] - p[1]) / k, (q[0] - p[0]) / k]
    const move = (t) => [s + n[0] * t, y + n[1] * t]
    return { low: move(-value(below, i)), high: move(value(above, i)), n }
  })
  const { r, n } = frame
  const at = ([s, y], d) => frame.at(s, y, d)
  const side = [n[0], 0, n[1]]
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    const [ns, ny] = [(a.n[0] + b.n[0]) / 2, (a.n[1] + b.n[1]) / 2]
    const up = [r[0] * ns, ny, r[1] * ns]
    builder.poly([at(a.high, d0), at(b.high, d0), at(b.high, d1), at(a.high, d1)], up, top)
    builder.poly([at(a.low, d0), at(b.low, d0), at(b.low, d1), at(a.low, d1)], up.map((c) => -c), colour)
    builder.poly([at(a.low, d1), at(b.low, d1), at(b.high, d1), at(a.high, d1)], side, colour)
    builder.poly([at(a.low, d0), at(b.low, d0), at(b.high, d0), at(a.high, d0)], side.map((c) => -c), colour)
  }
  if (!caps) return
  for (const [p, sign] of [[points[0], -1], [points.at(-1), 1]]) {
    builder.poly([at(p.low, d0), at(p.low, d1), at(p.high, d1), at(p.high, d0)], [r[0] * sign * p.n[1], -p.n[0] * sign, r[1] * sign * p.n[1]], colour)
  }
}

/** Stops people beside or below a bridge at a block of concrete, but not people on the deck above it. */
export function blockBelow(ctx, frame, s0, s1, half, top) {
  const corner = (s, d) => [frame.at(s, 0, d)[0], frame.at(s, 0, d)[2]]
  ctx.colliders.push({ ring: [corner(s0, -half), corner(s1, -half), corner(s1, half), corner(s0, half)], y1: top - 0.8 })
}

/** Square bar between two [x, y, z] points, for cables and thin arms. */
export function bar(builder, a, b, radius, colour) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const k = Math.hypot(...d)
  const w = d.map((c) => c / k)
  const pick = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
  const u = cross(w, pick)
  const h = Math.hypot(...u)
  const side = u.map((c) => c / h)
  const up = cross(side, w)
  const corner = (p, i) => p.map((c, j) => c + (side[j] * [-1, 1, 1, -1][i] + up[j] * [-1, -1, 1, 1][i]) * radius)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    const n = [up.map((c) => -c), side, up, side.map((c) => -c)][i]
    builder.poly([corner(a, i), corner(b, i), corner(b, j), corner(a, j)], n, colour)
  }
}
