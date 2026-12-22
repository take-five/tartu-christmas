import { rgb } from '../../geo/MeshBuilder.js'

/** Paint on a bridge lies this far above the asphalt, in metres. From 100 m away the depth buffer still tells them apart. */
const LIFT = 0.012
const PIECE = 1
/** Two ends of a piece with a larger step lie on different bridges. */
const STEP = 0.3
const COLOUR = rgb('#aeb1b3')
const UP = [0, 1, 0]
const HIGHEST = 1e3

/** A bridge has no ground shader, so its markings are flat shapes. Its pieces are short because the slope of a bridge changes. */
export function addDeckMarks(ctx, { a, b, w0, w1, on, period, phase }, { walk }) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  const spans = []
  const split = (from, to, n = Math.ceil((to - from) / PIECE)) => {
    for (let i = 0; i < n; i++) spans.push([from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n])
  }
  if (period) for (let s = -phase; s < length; s += period) split(Math.max(0, s), Math.min(length, s + on))
  else split(0, length)
  const corner = (s, side) => {
    const w = (w0 + ((w1 - w0) * s) / length) * side
    const [x, z] = [a[0] + dx * s - dz * w, a[1] + dz * s + dx * w]
    return [x, walk(x, z, HIGHEST) + LIFT, z]
  }
  for (const [from, to] of spans) {
    if (to - from < 0.02) continue
    const ring = [corner(from, -1), corner(to, -1), corner(to, 1), corner(from, 1)]
    const heights = ring.map((p) => p[1])
    if (Math.max(...heights) - Math.min(...heights) < STEP) ctx.snow.poly(ring, UP, COLOUR)
  }
}
