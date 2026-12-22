import * as THREE from 'three'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { area, edge, offset } from '../geo/polygon.js'
import { moulding } from '../city/facade.js'
import { glazing, pierced, reveal, shifted, snowOn } from './gothic.js'

const SNOW = rgb('#c9d2e0')

/** Colour for painted boards. The wood texture is dark, so the tint is raised by `k`. */
export const stain = (hex, k = 2.2) => rgb(hex).map((v) => v * k)

/** Same direction as the footprints, because edge normals depend on it. */
export const wound = (ring) => (area(ring) > 0 ? ring : ring.toReversed())

/** Regular polygon around `c`. */
export const ngon = ([x, z], r, n, phase = 0) => wound(Array.from({ length: n }, (_, k) => {
  const a = phase + (k / n) * Math.PI * 2
  return [x + Math.cos(a) * r, z + Math.sin(a) * r]
}))

/** Wall frame and length of edge `i`, with y measured from `base`. */
export function side(ring, i, base) {
  const e = edge(ring, i)
  return { ...wallFrame(e.a, e.dir, e.normal, base), length: e.length }
}

/** Highest and lowest ground along a ring. A building stands on the first and reaches below the second. */
export function footing(site, ring = site.ring) {
  const heights = ring.flatMap((p, i) => {
    const q = ring[(i + 1) % ring.length]
    return [0, 0.25, 0.5, 0.75].map((t) => site.ground(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
  })
  return { base: Math.max(...heights), low: Math.min(...heights) - 0.4 }
}

/** Flat face with a normal from its own points, turned up, or down with `up` = -1. */
export function slope(builder, points, colour, up = 1) {
  const [a, b, c] = points.map((p) => new THREE.Vector3(...p))
  const n = b.sub(a).cross(c.sub(a)).normalize()
  if (!n.lengthSq()) return
  if (n.y * up < 0) n.negate()
  builder.poly(points, n.toArray(), colour)
}

/** Closed band between two rings with the same number of points. */
export function skirt(builder, ring0, y0, ring1, y1, colour) {
  for (let i = 0; i < ring0.length; i++) {
    const j = (i + 1) % ring0.length
    const { normal } = edge(ring0, i)
    const mid = (r) => [(r[i][0] + r[j][0]) / 2, (r[i][1] + r[j][1]) / 2]
    const [m0, m1] = [mid(ring0), mid(ring1)]
    const out = (m1[0] - m0[0]) * normal[0] + (m1[1] - m0[1]) * normal[1]
    const l = Math.hypot(out, y1 - y0) || 1
    builder.poly([[ring0[i][0], y0, ring0[i][1]], [ring0[j][0], y0, ring0[j][1]], [ring1[j][0], y1, ring1[j][1]], [ring1[i][0], y1, ring1[i][1]]],
      [normal[0] * (y1 - y0) / l, -out / l, normal[1] * (y1 - y0) / l], colour)
  }
}

export const lid = (builder, ring, y, colour, up = 1) => builder.poly(ring.map(([x, z]) => [x, y, z]), [0, up, 0], colour)

/** Middles of `n` equal bays. */
export const bays = (length, n, margin = 0) => Array.from({ length: n }, (_, k) => margin + ((length - 2 * margin) * (k + 0.5)) / n)

/**
 * Plaster wall with windows. The far version has the same panes with the same light,
 * but flat on the wall. `openings` are { s, w, y, h, rise?, bars?, door? }.
 */
export function facade(ctx, wall, [s0, s1], [y0, y1], openings, { colour, frame, trim, lit = 0.4, near, random, breaks, builder = ctx.plaster, depth = 0.2, hood = false }) {
  const panes = openings.map((o) => ({ o, seed: random(), light: random() < lit ? 0.4 + random() * 0.4 : 0.05 }))
  if (!near) {
    pierced(builder, wall, [s0, s1], [y0, y1], [], colour, breaks)
    for (const { o, seed, light } of panes) {
      const flat = { arc: 4, ...o }
      if (o.door) ctx.wood.box(wall, o.s - o.w / 2, o.s + o.w / 2, o.y, o.y + o.h, 0, 0.03, o.door)
      else glazing(ctx, shifted(wall, 0.03), flat, light, seed, { frame: false })
    }
    return
  }
  pierced(builder, wall, [s0, s1], [y0, y1], openings, colour, breaks)
  for (const { o, seed, light } of panes) {
    reveal(builder, wall, o, depth, colour, { sill: true })
    const back = shifted(wall, -depth)
    if (o.door) door(ctx, back, o)
    else glazing(ctx, back, o, light, seed, { bars: o.bars ?? [1, 2], colour: frame })
    if (!trim || o.door) continue
    const [l, r, t] = [o.s - o.w / 2, o.s + o.w / 2, o.y + o.h]
    if (!o.rise) {
      ctx.plaster.box(wall, l - 0.14, l, o.y, t, 0, 0.04, trim)
      ctx.plaster.box(wall, r, r + 0.14, o.y, t, 0, 0.04, trim)
      ctx.plaster.box(wall, l - 0.14, r + 0.14, t, t + 0.15, 0, 0.05, trim)
    }
    ctx.plaster.box(wall, l - 0.2, r + 0.2, o.y - 0.12, o.y, 0, 0.14, trim)
    snowOn(ctx, wall, l - 0.17, r + 0.17, o.y, 0, 0.12, 0.05)
    if (!hood) continue
    ctx.plaster.box(wall, l - 0.3, r + 0.3, t + 0.34, t + 0.46, 0, 0.2, trim)
    snowOn(ctx, wall, l - 0.28, r + 0.28, t + 0.46, 0, 0.18, 0.05)
  }
}

/** Two leaves with sunk panels. */
export function door(ctx, wall, o) {
  const [l, r] = [o.s - o.w / 2, o.s + o.w / 2]
  ctx.wood.box(wall, l, r, o.y, o.y + o.h, -0.02, 0, o.door)
  for (const [a, b] of [[l, o.s - 0.02], [o.s + 0.02, r]]) for (const [low, high] of [[0.06, 0.36], [0.4, 0.94]]) {
    ctx.wood.box(wall, a + 0.1, b - 0.1, o.y + o.h * low, o.y + o.h * high, 0, 0.05, o.door)
  }
}

/** Projecting cornice under the eaves with a gutter line. */
export function cornice(ctx, ring, y, colour, { out = 0.45, high = 0.5, near = true, skip } = {}) {
  const profile = near
    ? [[0, y - high], [0.08, y - high], [0.1, y - high * 0.55], [out * 0.6, y - high * 0.4], [out, y - high * 0.28], [out, y]]
    : [[0, y - high], [out, y - high * 0.28], [out, y]]
  moulding(ctx.plaster, ring, profile, colour, skip)
}

/** Narrow band around the building. */
export const course = (ctx, ring, y, high, out, colour, skip) => moulding(ctx.plaster, ring, [[0, y], [out, y], [out, y + high], [0, y + high]], colour, skip)

/** Rustic stone joints as thin sunk lines, drawn as slightly raised courses. */
export function rustic(ctx, wall, [s0, s1], [y0, y1], openings, colour, step = 0.42) {
  for (let y = y0; y < y1 - 0.1; y += step) {
    const top = Math.min(y + step - 0.05, y1)
    const holes = openings.filter((o) => o.y < top && o.y + o.h + (o.rise ?? 0) > y).sort((a, b) => a.s - b.s)
    let from = s0
    for (const o of [...holes, null]) {
      const to = o ? o.s - o.w / 2 - 0.04 : s1
      if (to - from > 0.1) ctx.plaster.box(wall, from, to, y, top, 0, 0.05, colour)
      if (o) from = o.s + o.w / 2 + 0.04
    }
  }
}

/** Hipped roof on a four-sided ring with the ridge along edges 0 and 2. */
export function hipRoof(ctx, ring, y, rise, colour, { hips = [1, 1], over = 0.45 } = {}) {
  const [a, b, c, d] = offset(ring, over)
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
  const [left, right] = [mix(a, d, 0.5), mix(b, c, 0.5)]
  const length = Math.hypot(right[0] - left[0], right[1] - left[1])
  const half = Math.hypot(d[0] - a[0], d[1] - a[1]) / 2
  const [m, n] = [mix(left, right, (hips[0] * half) / length), mix(right, left, (hips[1] * half) / length)]
  const p = ([x, z], h) => [x, y + h, z]
  slope(ctx.roof, [p(a, 0), p(b, 0), p(n, rise), p(m, rise)], colour)
  slope(ctx.roof, [p(c, 0), p(d, 0), p(m, rise), p(n, rise)], colour)
  if (hips[0]) slope(ctx.roof, [p(d, 0), p(a, 0), p(m, rise)], colour)
  if (hips[1]) slope(ctx.roof, [p(b, 0), p(c, 0), p(n, rise)], colour)
}

/** Chimney with a cap and snow. */
export function chimney(ctx, [x, z], y0, y1, colour, w = 0.7) {
  const ring = ngon([x, z], w * 0.71, 4, Math.PI / 4)
  const cap = offset(ring, 0.09)
  skirt(ctx.plaster, ring, y0, ring, y1, colour)
  skirt(ctx.plaster, cap, y1 - 0.2, cap, y1, colour)
  lid(ctx.snow, cap, y1 + 0.02, SNOW)
}

/** Sloping white edge of a gable from (s, y) up to (m, peak), with its underside. */
export function verge(ctx, wall, [s, y], [m, peak], colour, { out = 0.42, thick = 0.3 } = {}) {
  ctx.plaster.poly([wall.at(s, y, out), wall.at(m, peak, out), wall.at(m, peak + thick, out), wall.at(s, y + thick, out)], [wall.n[0], 0, wall.n[1]], colour)
  slope(ctx.plaster, [wall.at(s, y, out), wall.at(m, peak, out), wall.at(m, peak, -0.02), wall.at(s, y, -0.02)], colour, -1)
}
