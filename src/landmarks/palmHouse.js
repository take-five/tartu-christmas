import { faceNormal } from '../city/building.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { SNOW, axisFrame, inset, lowest, plain, wallsOf } from './masonry.js'

export const ids = [30222487]

const STEEL = rgb('#a9b3b5')
const WALL = rgb('#cfc8b8')
const PINK = rgb('#d6a690')
const PLINTH = rgb('#77746c')

// Glass parts from the LOD2 model. `s` runs east along the south front, `d` to
// the north, `y` is the scene height. `front` is the foot of the south glass.
const HOUSES = [
  { s0: 0, s1: 34.1, front: 0, eave: { d: 3.9, y: 15.1 }, ridge: { d: 15.3, y: 20.5 }, palms: 9 },
  { s0: 34.1, s1: 51, front: 5.7, eave: { d: 6.6, y: 10.7 }, ridge: { d: 12.8, y: 13.1 }, palms: 4 },
  { s0: 51, s1: 75.8, front: 5.8, eave: { d: 6.6, y: 9.9 }, ridge: { d: 13, y: 12.1 }, palms: 6 },
]

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const near = !site.far
  const c = { ctx, near, random: rng(site.id), low: lowest(site), frame: axisFrame([-100.7, -447.9], [0.977, -0.211], 0) }
  HOUSES.forEach((house, i) => greenhouse(c, house, HOUSES[i + 1]))
  workrooms(c)
  // Light that falls through the glass onto the snow.
  for (const [s, y, d, power] of [[6, 3, -3, 20], [17, 3.5, -3.5, 24], [28, 3, -3, 20], [43, 2, 0.5, 14], [58, 1, 2, 14], [71, 0, 2, 14], [-3, 4, 8, 16], [8, 4, 18.5, 14], [23, 4, 18.5, 14]]) ctx.field.add(...c.frame.at(s, y, d), '#ffd9a0', power, 14)
}

const lerp = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t)

/**
 * One glass surface. The real glass is frosted, so the inside shows only as
 * warm light with the shadows of plants on it.
 */
function glass({ ctx, near, random }, [bl, br, tr, tl], { bright, columns, rows }) {
  const n = faceNormal([bl, br, tr, tl])
  const point = (u, v, lift) => lerp(lerp(bl, br, u), lerp(tl, tr, u), v).map((p, k) => p + n[k] * lift)
  // Two by two panes share one tone. The light is strongest near the plants.
  const [nu, nv] = [Math.ceil(columns / 2), Math.ceil(rows / 2)]
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const level = bright * (1 - 0.7 * ((j + 0.5) / nv)) * (0.85 + 0.15 * Math.cos((i / nu) * 19)) * random.range(0.9, 1.08)
    ctx.glow.poly([point(i / nu, j / nv, 0), point((i + 1) / nu, j / nv, 0), point((i + 1) / nu, (j + 1) / nv, 0), point(i / nu, (j + 1) / nv, 0)], n, [level, level * 0.72, level * 0.36])
  }
  ctx.pane.poly([point(0, 0, 0.08), point(1, 0, 0.08), point(1, 1, 0.08), point(0, 1, 0.08)], n, [1, 1, 1])
  const [width, height] = [Math.hypot(...br.map((v, k) => v - bl[k])), Math.hypot(...tl.map((v, k) => v - bl[k]))]
  const bar = (u0, u1, v0, v1) => ctx.paint.poly([point(u0, v0, 0.12), point(u1, v0, 0.12), point(u1, v1, 0.12), point(u0, v1, 0.12)], n, STEEL)
  const [across, up] = near ? [columns, rows] : [Math.ceil(columns / 4), Math.ceil(rows / 4)]
  for (let i = 0; i <= across; i++) {
    const w = (i % 4 ? 0.035 : 0.09) / width
    const u = Math.min(1 - w, Math.max(w, i / across))
    bar(u - w, u + w, 0, 1)
  }
  for (let j = 0; j <= up; j++) {
    const h = (j % 4 ? 0.03 : 0.08) / height
    const v = Math.min(1 - h, Math.max(h, j / up))
    bar(0, 1, v - h, v + h)
  }
  return { point, width, height, n }
}

function greenhouse(c, { s0, s1, front, eave, ridge, palms }, next) {
  const { ctx, frame, low, near } = c
  const sill = low + 2.6
  const columns = Math.round((s1 - s0) / 1.1)
  const span = (a, b) => [frame.at(s0, a.y, a.d), frame.at(s1, a.y, a.d), frame.at(s1, b.y, b.d), frame.at(s0, b.y, b.d)]
  const south = { r: frame.r, n: [-frame.n[0], -frame.n[1]], at: (s, y, out = 0) => frame.at(s, y, front - out) }
  plain(ctx.plaster, south, s0, s1, low, sill, PLINTH)

  const wall = glass(c, span({ d: front, y: sill }, eave), { bright: 0.42, columns, rows: Math.round((eave.y - sill) / 1.1) })
  plants(c, wall, palms)
  glass(c, span(eave, ridge), { bright: 0.12, columns, rows: 10 })
  const back = [frame.at(s1, sill, ridge.d), frame.at(s0, sill, ridge.d), frame.at(s0, ridge.y, ridge.d), frame.at(s1, ridge.y, ridge.d)]
  plants(c, glass(c, back, { bright: 0.34, columns, rows: Math.round((ridge.y - sill) / 1.1) }), palms)
  ctx.plaster.poly([frame.at(s0, low, ridge.d), frame.at(s1, low, ridge.d), frame.at(s1, sill, ridge.d), frame.at(s0, sill, ridge.d)], [frame.n[0], 0, frame.n[1]], PLINTH)

  gable(c, s0, -1, { front, eave, ridge }, sill, s0 > 0)
  if (s0 === 0) {
    const [width, height] = [ridge.d - eave.d, eave.y - sill]
    plants(c, { width, height, n: [-frame.r[0], 0, -frame.r[1]], point: (u, v, lift) => frame.at(s0 - lift, sill + v * height, ridge.d - u * width) }, 3)
  }
  gable(c, s1, 1, { front, eave, ridge }, sill, false, next)
  if (!near) return
  // Gutter and ridge.
  for (const { d, y } of [eave, ridge]) ctx.paint.box(south, s0, s1, y - 0.08, y + 0.14, front - d - 0.12, front - d + 0.16, STEEL)
}

/** Glass end of a house. A lower house covers its bottom part. */
function gable(c, s, sign, { front, eave, ridge }, sill, hidden, next) {
  if (hidden) return
  const { ctx, frame, low, near } = c
  const out = [frame.r[0] * sign, 0, frame.r[1] * sign]
  const roof = (d) => d < eave.d ? sill + ((eave.y - sill) * (d - front)) / Math.max(0.01, eave.d - front) : eave.y + ((ridge.y - eave.y) * (d - eave.d)) / (ridge.d - eave.d)
  const floor = (d) => next && d > next.eave.d && d < next.ridge.d ? next.eave.y + ((next.ridge.y - next.eave.y) * (d - next.eave.d)) / (next.ridge.d - next.eave.d) : sill
  const at = (d, y, lift = 0) => frame.at(s + sign * lift, y, d)
  ctx.plaster.poly([at(front, low), at(ridge.d, low), at(ridge.d, sill), at(front, sill)], out, PLINTH)
  const stops = [...new Set([front, eave.d, ...(next ? [next.ridge.d] : []), ...[1, 2, 3, 4, 5].map((k) => eave.d + ((ridge.d - eave.d) * k) / 5)])].sort((a, b) => a - b)
  for (let k = 1; k < stops.length; k++) {
    const [a, b] = [stops[k - 1] + 1e-4, stops[k] - 1e-4]
    // The points must turn one way, also where the front edge has no height.
    const points = [at(a, floor(a)), at(b, floor(b)), at(b, roof(b)), at(a, roof(a))].filter((p, i, all) => Math.hypot(...p.map((v, q) => v - all[(i + 1) % all.length][q])) > 0.01)
    if (points.length < 3) continue
    ctx.glow.poly(points, out, [0.13, 0.093, 0.046])
    ctx.pane.poly(points.map((p) => [p[0] + out[0] * 0.08, p[1], p[2] + out[2] * 0.08]), out, [1, 1, 1])
  }
  const step = near ? 1.1 : 3.3
  for (let d = front + 0.6; d < ridge.d; d += step) ctx.paint.poly([at(d - 0.04, floor(d), 0.12), at(d + 0.04, floor(d), 0.12), at(d + 0.04, roof(d), 0.12), at(d - 0.04, roof(d), 0.12)], out, STEEL)
  if (near) for (let y = sill + 1; y < ridge.y; y += 1.1) {
    const from = y < eave.y ? front + ((eave.d - front) * (y - sill)) / (eave.y - sill) : eave.d + ((ridge.d - eave.d) * (y - eave.y)) / (ridge.y - eave.y)
    if (!next || y > next.ridge.y) ctx.paint.poly([at(from, y - 0.03, 0.12), at(ridge.d, y - 0.03, 0.12), at(ridge.d, y + 0.03, 0.12), at(from, y + 0.03, 0.12)], out, STEEL)
  }
}

/** Shadows of palms and bushes on the frosted glass. Plants further from the glass are paler. */
function plants({ ctx, random }, { point, width, height, n }, count) {
  const layers = [{ tone: 0.13, lift: 0.03 }, { tone: 0.045, lift: 0.05 }]
  for (const { tone, lift } of layers) {
    const shape = (points) => ctx.glow.poly(points.map(([x, y]) => point(Math.min(1, Math.max(0, x / width)), Math.min(0.98, Math.max(0, y / height)), lift)), n, [tone, tone * 0.85, tone * 0.42])
    for (let i = 0; i < count; i++) {
      const [x, top, size] = [((i + random.range(0, 1)) / count) * width, height * random.range(0.2, 0.62), random.range(1.8, 3.4)]
      const lean = random.range(-0.7, 0.7)
      shape([[x - 0.14, 0], [x + 0.14, 0], [x + lean + 0.08, top], [x + lean - 0.08, top]])
      const fronds = 9
      for (let k = 0; k < fronds; k++) {
        const a = -0.6 + (k / (fronds - 1)) * (Math.PI + 1.2) + random.range(-0.2, 0.2)
        const reach = size * random.range(0.75, 1.1)
        // Each leaf rises from the crown and then hangs down.
        const [mx, my] = [x + lean + Math.cos(a) * reach * 0.6, top + Math.sin(a) * reach * 0.6 + 0.3]
        const [ex, ey] = [x + lean + Math.cos(a) * reach * 1.05, my - reach * 0.35 + Math.sin(a) * 0.3]
        shape([[x + lean, top], [mx + 0.08, my - 0.28], [mx, my + 0.16]])
        shape([[mx + 0.08, my - 0.28], [ex, ey], [mx, my + 0.16]])
      }
    }
    for (let x = random(); x < width; x += random.range(0.9, 2)) {
      const [h, w] = [random.range(0.8, 3.4), random.range(0.6, 1.4)]
      shape([[x - w, 0], [x + w, 0], [x + w * 1.1, h * 0.5], [x + w * 0.4, h * 0.95], [x - w * 0.2, h], [x - w * 0.9, h * 0.6]])
    }
  }
}

/** Pink rooms along the north side, with the rows of windows that aerial photos show. */
function workrooms({ ctx, frame, near, low, random }) {
  for (const [s0, s1, d0, d1, top] of [[34.1, 79, 12.9, 16.2, 6.4], [31, 44.6, 15.2, 20.6, 7.4]]) {
    const ring = [[s0, d1], [s1, d1], [s1, d0], [s0, d0]].map(([s, d]) => {
      const [x, , z] = frame.at(s, 0, d)
      return [x, z]
    })
    for (const wall of wallsOf(ring, 0)) {
      plain(ctx.plaster, wall, 0, wall.length, low, top, PINK)
      plain(ctx.paint, wall, 0, wall.length, top - 0.05, top + 0.2, STEEL, 0.06)
      if (wall.length < 5) continue
      for (let s = 2; s < wall.length - 1.5; s += 3) for (const y of [0.9, 3.9]) inset(ctx, wall, { s, y, w: 1.3, h: 1.6 }, { light: random() < 0.3 ? 0.5 : 0.03, seed: random(), rim: WALL, width: 0.14, depth: 0.1, near })
    }
    const roof = ring.map(([x, z]) => [x, top + 0.18, z])
    ctx.snow.poly(roof, [0, 1, 0], SNOW)
  }
}
