import { edge } from '../../geo/polygon.js'

/** The same wall, `depth` metres further back. Positions along it stay the same. */
export const recessed = (wall, depth) => ({ ...wall, at: (s, y, d = 0) => wall.at(s, y, d - depth) })

/** Each side of the ring moves in by its own depth. */
export function inset(ring, depths) {
  const lines = ring.map((_, i) => {
    const { a, normal: n } = edge(ring, i)
    return [n[0], n[1], a[0] * n[0] + a[1] * n[1] - depths[i]]
  })
  return ring.map((_, i) => {
    const [[a, b, c], [p, q, r]] = [lines.at(i - 1), lines[i]]
    const k = a * q - b * p
    return [(c * q - b * r) / k, (a * r - c * p) / k]
  })
}

/** Disc, or a ring with an `inner` radius, between two angles in degrees. 0 is along the wall and 90 is up. */
export function disc(builder, wall, { s, y, r, inner = 0, from = 0, to = 360, d = 0, colour, parts = 24 }) {
  const n = Math.max(2, Math.ceil((Math.abs(to - from) / 360) * parts))
  const at = (k, radius) => {
    const a = ((from + ((to - from) * k) / n) * Math.PI) / 180
    return wall.at(s + Math.cos(a) * radius, y + Math.sin(a) * radius, d)
  }
  for (let k = 0; k < n; k++) {
    const outer = [at(k, r), at(k + 1, r)]
    builder.poly(inner ? [...outer, at(k + 1, inner), at(k, inner)] : [...outer, wall.at(s, y, d)], [wall.n[0], 0, wall.n[1]], colour)
  }
}

const NIGHT = [0.03, 0.09, 0.3]
const TREE = [0.05, 0.5, 0.2]
const STAR = [1.3, 1, 0.35]
const FLAKE = [0.7, 0.75, 0.85]
const RED = [0.9, 0.07, 0.06]

/** Lit picture without any brand: a tree, a ball or snow in front of a dark blue sky. */
export function poster(ctx, wall, { s0, s1, y0, y1, d = 0, depth = 0.15, picture = 'tree', back = false }) {
  const [w, h, m] = [s1 - s0, y1 - y0, (s0 + s1) / 2]
  const front = d + depth
  const n = [wall.n[0], 0, wall.n[1]]
  const fill = (points, colour, e) => ctx.glow.poly(points.map(([s, y]) => wall.at(s, y, front + e)), n, colour)
  ctx.metal.box(wall, s0 - 0.08, s1 + 0.08, y0 - 0.08, y1 + 0.08, d, front, [0.03, 0.03, 0.035], { back })
  fill([[s0, y0], [s1, y0], [s1, y1], [s0, y1]], NIGHT, 0.01)
  fill([[s0, y0], [s1, y0], [s1, y0 + h * 0.1], [s0, y0 + h * 0.16]], FLAKE, 0.02)
  const k = Math.min(w, h * 0.7)
  if (picture === 'tree') {
    for (let i = 0; i < 3; i++) {
      const [foot, half] = [y0 + h * (0.14 + i * 0.19), k * (0.4 - i * 0.09)]
      fill([[m - half, foot], [m + half, foot], [m, foot + h * 0.32]], TREE.map((v) => v * (0.7 + i * 0.25)), 0.03 + i * 0.01)
    }
    disc(ctx.glow, wall, { s: m, y: y0 + h * 0.86, r: k * 0.07, d: front + 0.07, colour: STAR, parts: 8 })
  } else if (picture === 'ball') {
    disc(ctx.glow, wall, { s: m, y: y0 + h * 0.45, r: k * 0.34, d: front + 0.03, colour: RED })
    disc(ctx.glow, wall, { s: m, y: y0 + h * 0.45, r: k * 0.24, inner: k * 0.17, d: front + 0.05, colour: STAR })
    fill([[m - 0.03, y0 + h * 0.45 + k * 0.34], [m + 0.03, y0 + h * 0.45 + k * 0.34], [m + 0.03, y1], [m - 0.03, y1]], STAR, 0.03)
  }
  for (let i = 0; i < 12; i++) {
    const [u, v] = [(i * 0.618 + 0.13) % 1, (i * 0.381 + 0.27) % 1]
    disc(ctx.glow, wall, { s: s0 + w * (0.06 + 0.88 * u), y: y0 + h * (0.24 + 0.7 * v), r: k * (0.012 + 0.012 * (i % 3)), d: front + 0.02, colour: FLAKE, parts: 6 })
  }
}

/** Floor that follows the ground, for a place below a roof where no snow falls. `d0` and `d1` are distances from the wall. */
export function paving(builder, wall, { s0, s1, d0, d1, ground, lift = 0.04, step = 3, colour, cut = (piece) => [piece] }) {
  const [along, out] = [Math.ceil((s1 - s0) / step), Math.ceil((d1 - d0) / step)]
  const at = (i, k) => {
    const [x, , z] = wall.at(s0 + ((s1 - s0) * i) / along, 0, d0 + ((d1 - d0) * k) / out)
    return [x, z]
  }
  for (let i = 0; i < along; i++) for (let k = 0; k < out; k++) {
    for (const piece of cut([at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)])) builder.poly(piece.map(([x, z]) => [x, ground(x, z) + lift, z]), [0, 1, 0], colour)
  }
}
