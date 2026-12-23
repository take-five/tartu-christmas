import { rgb, wallFrame } from '../geo/MeshBuilder.js'

const SNOW = rgb('#c9d2e0')

/** Half of a pointed arch: two circles for a steep arch, an ellipse for a flat one. */
function archHeight(x, a, rise) {
  if (!rise || x >= a) return 0
  if (rise <= a) return rise * Math.sqrt(1 - (x / a) ** 2)
  const R = (a * a + rise * rise) / (2 * a)
  return Math.sqrt(Math.max(0, R * R - (x + R - a) ** 2))
}

/** Half width of the opening at height `v` above the start of the arch. */
function archWidth(v, a, rise) {
  if (v <= 0) return a
  if (v >= rise) return 0
  if (rise <= a) return a * Math.sqrt(1 - (v / rise) ** 2)
  const R = (a * a + rise * rise) / (2 * a)
  return Math.sqrt(R * R - v * v) - R + a
}

/**
 * An opening is { s, w, y, h, rise }: middle, width, sill, height of the straight
 * part and height of the arch above it.
 */
const arcSteps = (o) => (o.rise ? o.arc ?? 10 : 0)
/** Upper edge of an opening at the place `s` along the wall. */
export const topAt = (o, s) => o.y + o.h + archHeight(Math.abs(s - o.s), o.w / 2, o.rise)

export function outline(o) {
  const n = arcSteps(o)
  const points = [[o.s - o.w / 2, o.y], [o.s - o.w / 2, o.y + o.h]]
  for (let k = 1; k < n; k++) {
    const s = o.s - (o.w / 2) * Math.cos((k / n) * Math.PI)
    points.push([s, topAt(o, s)])
  }
  points.push([o.s + o.w / 2, o.y + o.h], [o.s + o.w / 2, o.y])
  return points
}

/** Moves a wall frame by `d` along its normal. */
export const shifted = (wall, d) => ({ ...wall, at: (s, y, e = 0) => wall.at(s, y, d + e) })

/** Wall face with any number of openings. `y1` can be a function of s, with its corners in `breaks`. */
export function pierced(builder, wall, [s0, s1], [y0, y1], openings, colour, breaks = []) {
  const top = typeof y1 === 'function' ? y1 : () => y1
  const cuts = [s0, s1, ...breaks, ...openings.flatMap((o) => outline(o).map((p) => p[0]))]
    .filter((s) => s >= s0 && s <= s1).sort((a, b) => a - b)
  const out = [wall.n[0], 0, wall.n[1]]
  const e = 1e-5
  for (let k = 1; k < cuts.length; k++) {
    const [a, b] = [cuts[k - 1], cuts[k]]
    if (b - a < 1e-3) continue
    const m = (a + b) / 2
    let low = [y0, y0]
    const fill = (ha, hb) => {
      if (Math.max(ha - low[0], hb - low[1]) > 0.005) builder.poly([wall.at(a, low[0]), wall.at(b, low[1]), wall.at(b, Math.max(hb, low[1])), wall.at(a, Math.max(ha, low[0]))], out, colour)
    }
    for (const o of openings.filter((o) => Math.abs(m - o.s) < o.w / 2).sort((p, q) => p.y - q.y)) {
      fill(o.y, o.y)
      low = [topAt(o, a), topAt(o, b)]
    }
    fill(top(a + e), top(b - e))
  }
}

/** The faces between the front of a wall and `depth` behind it. */
export function reveal(builder, wall, o, depth, colour, { sill = o.y > 0.3, archBuilder = builder, archColour = colour } = {}) {
  const points = outline(o)
  for (let k = 1; k < points.length; k++) {
    const [p, q] = [points[k - 1], points[k]]
    const length = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (length < 1e-4) continue
    const [ns, ny] = [(q[1] - p[1]) / length, -(q[0] - p[0]) / length]
    const straight = k === 1 || k === points.length - 1
    ;(straight ? builder : archBuilder).poly([wall.at(...p), wall.at(...q), wall.at(...q, -depth), wall.at(...p, -depth)], [wall.r[0] * ns, ny, wall.r[1] * ns], straight ? colour : archColour)
  }
  if (sill) builder.poly([wall.at(o.s - o.w / 2, o.y), wall.at(o.s + o.w / 2, o.y), wall.at(o.s + o.w / 2, o.y, -depth), wall.at(o.s - o.w / 2, o.y, -depth)], [0, 1, 0], colour)
}

export const shrink = (o, k) => ({ ...o, w: o.w - 2 * k, rise: o.rise ? Math.max(0.05, o.rise - k * 1.2) : 0, h: o.h })

/** The step between an opening and a narrower one in the same plane. */
export function band(builder, wall, outer, inner, colour) {
  const [p, q] = [outline(outer), outline(inner)]
  for (let k = 1; k < p.length; k++) builder.poly([wall.at(...p[k - 1]), wall.at(...p[k]), wall.at(...q[k]), wall.at(...q[k - 1])], [wall.n[0], 0, wall.n[1]], colour)
}

/** Closes an opening with a flat face. */
export const infill = (builder, wall, o, colour) => builder.poly(outline(o).map((p) => wall.at(...p)), [wall.n[0], 0, wall.n[1]], colour)

/** `steps` narrower frames, each `depth` deeper. Returns the last opening and its frame. */
export function stepped(builder, wall, o, colour, { steps = 2, inset = 0.16, depth = 0.2 } = {}) {
  let [at, inner] = [wall, o]
  for (let k = 0; k < steps; k++) {
    reveal(builder, at, inner, depth, colour)
    at = shifted(at, -depth)
    const next = shrink(inner, inset)
    band(builder, at, inner, next, colour)
    inner = next
  }
  return { o: inner, wall: at }
}

/** Glass with a wooden frame. `bars` is [mullions, transoms]. */
export function glazing(ctx, wall, o, light, seed, { bars = [1, 3], colour = rgb('#e9e6df'), frame = true, bar = 0.05 } = {}) {
  const points = outline(o)
  const [l, height] = [o.s - o.w / 2, o.h + (o.rise ?? 0)]
  ctx.window.poly(points.map((p) => wall.at(...p)), [wall.n[0], 0, wall.n[1]], [1, 1, 1], points.map(([s, y]) => [(s - l) / o.w, (y - o.y) / height]), [o.w, height, seed, light])
  if (!frame) return
  band(ctx.paint, shifted(wall, 0.06), o, shrink(o, bar * 1.6), colour)
  for (let k = 1; k <= bars[0]; k++) {
    const s = l + (o.w * k) / (bars[0] + 1)
    ctx.paint.box(wall, s - bar / 2, s + bar / 2, o.y, topAt(o, s) - 0.03, 0, 0.06, colour)
  }
  for (let k = 0; k <= bars[1]; k++) {
    const y = o.y + (height * k) / (bars[1] + 1)
    const a = archWidth(y - o.y - o.h, o.w / 2, o.rise)
    if (a > 0.1) ctx.paint.box(wall, o.s - a, o.s + a, y, y + bar, 0, 0.06, colour)
  }
}

/** Snow that lies on a sill or on top of a wall. */
export const snowOn = (ctx, wall, s0, s1, y, d0, d1, thick = 0.09) => ctx.snow.box(wall, s0, s1, y, y + thick, d0, d1, SNOW, { back: d0 !== 0 })

/** Axes of a building: `east` and `north` unit vectors from `origin`, in local metres [s, t]. */
export function axes(origin, angle, base = 0) {
  const E = [Math.cos(angle), Math.sin(angle)]
  const N = [E[1], -E[0]]
  const flip = (v) => [-v[0], -v[1]]
  const point = (s, t) => [origin[0] + E[0] * s + N[0] * t, origin[1] + E[1] * s + N[1] * t]
  return {
    E, N, base, point,
    at: (s, t, y) => {
      const [x, z] = point(s, t)
      return [x, base + y, z]
    },
    // The position along a wall is its s or t in these axes, so windows need no conversion.
    south: (t) => wallFrame(point(0, t), E, flip(N), base),
    north: (t) => wallFrame(point(0, t), E, N, base),
    west: (s) => wallFrame(point(s, 0), N, flip(E), base),
    east: (s) => wallFrame(point(s, 0), N, E, base),
    direction: (s, t, y = 0) => [E[0] * s + N[0] * t, y, E[1] * s + N[1] * t],
    ring: (s0, s1, t0, t1) => [point(s0, t1), point(s1, t1), point(s1, t0), point(s0, t0)],
  }
}

/** Upright block from s0..s1 and t0..t1 without a bottom. */
export function block(builder, f, [s0, s1], [t0, t1], [y0, y1], colour, topColour = colour) {
  const out = (w) => [w.n[0], 0, w.n[1]]
  for (const [wall, a, b] of [[f.south(t0), s0, s1], [f.north(t1), s0, s1], [f.west(s0), t0, t1], [f.east(s1), t0, t1]]) {
    builder.poly([wall.at(a, y0), wall.at(b, y0), wall.at(b, y1), wall.at(a, y1)], out(wall), colour)
  }
  builder.poly([f.at(s0, t0, y1), f.at(s1, t0, y1), f.at(s1, t1, y1), f.at(s0, t1, y1)], [0, 1, 0], topColour)
}
