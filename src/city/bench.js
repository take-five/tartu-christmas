import { rgb } from '../geo/MeshBuilder.js'

const SNOW = rgb('#c9d2e0')
const IRON = rgb('#1d2022')
const PLANK = rgb('#b8895a')
/** Middle of the back at its lower and upper end, as [d, y]. It leans away from the seat. */
const BACK = [[-0.235, 0.46], [-0.33, 0.9]]
const along = ([a, b], t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/** A bar from s0 to s1 with the convex cross-section `outline`, as points [d, y]. */
export function extruded(builder, frame, s0, s1, outline, colour) {
  const middle = [0, 1].map((k) => outline.reduce((sum, p) => sum + p[k], 0) / outline.length)
  const at = (s, [d, y]) => frame.at(s, y, d)
  const way = (from, to) => { const v = to.map((q, k) => q - from[k]), l = Math.hypot(...v); return v.map((q) => q / l) }
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]
    const [ed, ey] = [b[0] - a[0], b[1] - a[1]]
    const side = Math.sign(ey * (a[0] - middle[0]) - ed * (a[1] - middle[1]))
    builder.poly([at(s0, a), at(s1, a), at(s1, b), at(s0, b)], way(at(0, [0, 0]), at(0, [ey * side, -ed * side])), colour)
  })
  for (const [s, other] of [[s0, s1], [s1, s0]]) builder.poly(outline.map((p) => at(s, p)), way(at(other, middle), at(s, middle)), colour)
}

/** The cross-section of a straight bar from `a` to `b`, `wa` and `wb` thick at its ends. A `bevel` takes off its corners. */
export function section(a, b, wa, wb = wa, bevel = 0) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [u, v] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
  const corner = (t, w) => [a[0] + u * t - v * w, a[1] + v * t + u * w]
  if (!bevel) return [corner(0, -wa / 2), corner(long, -wb / 2), corner(long, wb / 2), corner(0, wa / 2)]
  const [h, g] = [wa / 2, bevel]
  return [[g, -h], [long - g, -h], [long, g - h], [long, h - g], [long - g, h], [g, h], [0, h - g], [0, g - h]].map((p) => corner(...p))
}

/** Snow with round edges and an uneven top, on a flat place from s0 to s1 and d0 to d1. */
export function pillow(builder, frame, [s0, s1], [d0, d1], y, high, [across, deep] = [10, 5]) {
  const at = (i, k) => {
    // The steps are short at the edges, where the snow is round.
    const [a, b] = [-Math.cos((i / across) * Math.PI), -Math.cos((k / deep) * Math.PI)]
    const round = Math.sqrt(Math.max(0, (1 - a ** 8) * (1 - b ** 4)))
    return [s0 + ((s1 - s0) * (a + 1)) / 2, y + high * round * (0.85 + 0.15 * Math.sin(i * 1.9 + k * 1.3)), d0 + ((d1 - d0) * (b + 1)) / 2]
  }
  for (let i = 0; i < across; i++) for (let k = 0; k < deep; k++) {
    const [a, b, c, d] = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)]
    const [u, v] = [c.map((q, j) => q - a[j]), d.map((q, j) => q - b[j])]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const l = Math.hypot(...n) * Math.sign(n[1])
    const [ns, ny, nd] = n.map((q) => q / l)
    const [from, to] = [frame.at(0, 0, 0), frame.at(ns, ny, nd)]
    builder.poly([a, b, c, d].map((p) => frame.at(...p)), to.map((q, j) => q - from[j]), SNOW)
  }
}

/**
 * Planks on two iron frames whose legs lean out, as the bench beside the art museum on Raekoja plats.
 * `frame` has its origin at the middle of the bench, on the ground.
 */
export function benchForm(ctx, frame, colour = PLANK) {
  for (const s of [-0.72, 0.72]) {
    const iron = (outline) => extruded(ctx.metal, frame, s - 0.025, s + 0.025, outline, IRON)
    iron(section([0.27, 0], [0.19, 0.42], 0.035, 0.06))
    iron(section([-0.31, 0], [-0.21, 0.42], 0.035, 0.06))
    iron(section([-0.24, 0.4], [0.22, 0.42], 0.05))
    iron(section([BACK[0][0] - 0.03, BACK[0][1] - 0.06], [BACK[1][0] - 0.03, BACK[1][1] - 0.03], 0.055, 0.03))
    for (const d of [0.27, -0.31]) iron(section([d - 0.04, 0.006], [d + 0.04, 0.006], 0.012))
  }
  for (let i = 0; i < 4; i++) {
    const d = -0.19 + i * 0.115
    extruded(ctx.wood, frame, -0.95, 0.95, section([d, 0.462 + i * 0.002], [d + 0.1, 0.464 + i * 0.002], 0.035, 0.035, 0.008), colour)
  }
  for (const [t0, t1] of [[0.18, 0.55], [0.6, 0.98]]) extruded(ctx.wood, frame, -0.95, 0.95, section(along(BACK, t0), along(BACK, t1), 0.03, 0.03, 0.008), colour)
  pillow(ctx.snow, frame, [-0.93, 0.93], [-0.2, 0.25], 0.478, 0.055)
  pillow(ctx.snow, frame, [-0.94, 0.94], [-0.355, -0.305], 0.885, 0.035)
}

/** A bench that stops the player. A far one has no form. */
export function bench(ctx, frame, near = true) {
  if (near) benchForm(ctx, frame)
  const [x, y, z] = frame.at(0, 0, 0)
  // Some mapped benches are below a bridge, and people walk over them.
  ctx.colliders.push({ x, z, r: 0.75, y1: y + 1 })
}
