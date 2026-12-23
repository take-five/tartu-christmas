import { faceNormal } from '../city/building.js'
import { ROOF, surfaceValue } from '../city/wallSurfaces.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { SNOW, axisFrame, band, bars, finial, hipRoof, inset, loft, lowest, plain, wallsOf } from './masonry.js'
import { ahead, eightAt, eightWalls, pyramid, sidesOf } from './parts/church.js'
import { plainSeed } from './parts/building.js'
import { disc } from './parts/shapes.js'
import { steps } from './parts/span.js'

/** Püha Georgi kirik from 1870, the pink Orthodox church on Narva maantee. Photos show the tower and both long sides. The end with the altar is a guess. */
export const ids = [719258]

const PINK = rgb('#e0a6a4')
const DEEP = rgb('#c98784')
const WHITE = rgb('#d8d4cc')
const TIN = rgb('#5f6b76')
const STEEL = rgb('#9fabb5')
const SHUTTER = rgb('#4b302a')
const DOOR = rgb('#4a2c22')
const GREEN = rgb('#2f6048')
const DARK = rgb('#26201f')

// Metres along the church from its front, and to the left of the axis, which is the side of the street. Outlines and the
// heights of the roofs come from the 3D building model. The parts of the tower and the domes are measured on photos.
const BASE = -3.25
const EAVE = 7.8
const AXIS = -0.1
const TOWER = { s: 3, r: 3.35, waist: 10.9, top: 12.7 }
const TENT = { s: 20.2, half: 4.5, top: 12.4 }
const TURRETS = [14.6, 26]
/** Middle of the arched gables over the doors in both long sides. */
const GABLE = { s: 20.2, r: 2.9 }
/** Fence along the street, from the gate at the south end. */
const FENCE = [[-9.4, 7.6], [35.1, 23.5]]
const GATE = [0.6, 4.4]

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const near = !site.far
  const frame = axisFrame([273.6, -768.7], [0.4545, -0.8908], BASE)
  const c = { ctx, near, site, random: rng(site.id), low: lowest(site) - BASE, frame, ...sidesOf(frame) }
  ctx.roof.surface = surfaceValue(ROOF.tin, 0.5)
  walls(c)
  front(c)
  tower(c)
  for (const side of [c.left, c.right]) longSide(c, side)
  roofs(c)
  for (const s of TURRETS) for (const d of [5.1, -5.5]) turret(c, s, d)
  altar(c)
  fence(c)
  floodlights(c)
  ctx.roof.surface = 0
}

const sign = ({ left }, wall) => (wall === left ? 1 : -1)

function walls({ ctx, near, site, low }) {
  for (const wall of wallsOf(site.ring, BASE)) plain(ctx.plaster, wall, 0, wall.length, low, EAVE, PINK, -0.02)
  band(ctx.plaster, site.ring, BASE, [[0, 1.95], [0.14, 2], [0.14, 2.12], [0, 2.2]], WHITE)
  band(ctx.plaster, site.ring, BASE, [[0, EAVE - 0.4], [0.12, EAVE - 0.35], [0.35, EAVE - 0.05], [0.35, EAVE + 0.1], [-0.5, EAVE + 0.1]], WHITE)
  if (near) for (const h of [0.55, 0.95, 1.35, 1.7]) band(ctx.plaster, site.ring, BASE, [[0, h], [0.03, h], [0.03, h + 0.05], [0, h + 0.05]], WHITE)
  if (near) band(ctx.plaster, site.ring, BASE, [[0, EAVE - 1], [0.07, EAVE - 0.97], [0.07, EAVE - 0.72], [0, EAVE - 0.7]], WHITE)
}

/** Arch with a point on its top, as over the doors and windows of the church. */
function keel({ ctx, near }, wall, s, y, inner, outer, point, depth, colour = WHITE) {
  const n = near ? 20 : 8
  const at = (k, r) => [s + Math.cos((k / n) * Math.PI) * r, y + Math.sin((k / n) * Math.PI) * r + (r === outer ? point * Math.max(0, 1 - Math.abs(k / n - 0.5) * 6) ** 1.4 : 0)]
  for (let k = 0; k < n; k++) {
    const [a, b, p, q] = [at(k, inner), at(k + 1, inner), at(k + 1, outer), at(k, outer)]
    ctx.plaster.poly([a, b, p, q].map((v) => wall.at(...v, depth)), [wall.n[0], 0, wall.n[1]], colour)
    if (!near) continue
    const edge = [wall.at(...q, 0), wall.at(...p, 0), wall.at(...p, depth), wall.at(...q, depth)]
    const up = faceNormal(edge)
    ctx.plaster.poly(edge, up[1] < 0 ? up.map((v) => -v) : up, colour)
  }
}

function arched(c, wall, s, y, w, h, light = c.random.range(0.35, 0.6)) {
  const { ctx, near, random } = c
  const o = { s, y, w, h, kind: 'round' }
  // The wall of the map stands up to 3 cm in front of this one.
  inset(ctx, wall, o, { light, seed: plainSeed(random, false), near, lift: 0.045 })
  keel(c, wall, s, y + h, w / 2, w / 2 + 0.32, 0.22, 0.13)
  for (const k of [-1, 1]) ctx.plaster.box(wall, s + k * (w / 2 + 0.16) - 0.16, s + k * (w / 2 + 0.16) + 0.16, y - 0.1, y + h, 0, 0.13, WHITE)
  if (!near) return
  bars(ctx, wall, o, DARK, 3, Math.round(h / 0.55), 0.045)
  ctx.plaster.box(wall, s - w / 2 - 0.42, s + w / 2 + 0.42, y - 0.24, y - 0.08, 0, 0.24, WHITE, { topColour: SNOW })
}

function entrance(c, wall, s, w, h) {
  const { ctx, near } = c
  inset(ctx, wall, { s, y: 0.25, w, h, kind: 'round' }, { fill: DOOR, builder: ctx.wood, near })
  keel(c, wall, s, 0.25 + h, w / 2, w / 2 + 0.45, 0.4, 0.22)
  for (const k of [-1, 1]) ctx.plaster.box(wall, s + k * (w / 2 + 0.22) - 0.22, s + k * (w / 2 + 0.22) + 0.22, 2, 0.25 + h, 0, 0.22, WHITE)
  ctx.plaster.box(wall, s - w / 2 - 0.4, s + w / 2 + 0.4, c.low, 0.24, 0, 0.9, WHITE, { topColour: SNOW })
  if (near) ctx.paint.box(wall, s - 0.03, s + 0.03, 0.25, 0.25 + h + w / 2, 0.03, 0.07, DARK)
}

const panel = ({ ctx }, wall, s, half, y0, y1, d = 0.03) => plain(ctx.plaster, wall, s - half, s + half, y0, y1, WHITE, d)

/** West front below the tower, with the main door. */
function front(c) {
  const { ctx, near } = c
  const wall = ahead(c.front, 0.12)
  const m = AXIS
  entrance(c, wall, m, 1.7, 2.5)
  // White ribs frame the middle field, and small arches hang below the cornice.
  for (const k of [-1, 1]) {
    ctx.plaster.box(wall, m + k * 2.12 - 0.09, m + k * 2.12 + 0.09, 2.2, EAVE - 1, 0, 0.1, WHITE)
    for (const e of [2.72, 3.85]) {
      ctx.plaster.box(wall, m + k * e - 0.48, m + k * e + 0.48, 2.2, EAVE - 1, 0, 0.1, PINK)
      panel(c, wall, m + k * e, 0.29, 2.6, EAVE - 1.35, 0.12)
      if (near) panel(c, wall, m + k * e, 0.24, 0.6, 1.75, 0.05)
    }
  }
  plain(ctx.plaster, wall, m - 2.05, m + 2.05, EAVE - 1.3, EAVE - 0.7, WHITE, 0.06)
  if (near) for (const s of steps(m - 1.6, m + 1.6, 4)) {
    plain(ctx.plaster, wall, s - 0.24, s + 0.24, EAVE - 1.95, EAVE - 1.3, DEEP, 0.07)
    disc(ctx.plaster, wall, { s, y: EAVE - 1.3, r: 0.24, from: 0, to: 180, d: 0.075, colour: DEEP, parts: 12 })
  }
  // An icon hangs in the middle arch.
  plain(ctx.paint, wall, m - 0.17, m + 0.17, EAVE - 1.9, EAVE - 1.35, DARK, 0.1)
  if (near) for (const k of [-1, 1]) {
    ctx.metal.box(wall, m + k * 4.2 - 0.05, m + k * 4.2 + 0.05, 0.1, EAVE, 0.05, 0.15, STEEL)
  }
}

function tower(c) {
  const { ctx, near, frame, front: west } = c
  const { s, r, waist, top } = TOWER
  hipRoof(ctx, c.site.ring.filter((p) => along(c, p) < 6.2), BASE + EAVE + 0.1, 0.22, TIN, { over: 0.35 })
  const ringOf = (radius, h) => eightAt(frame, s, AXIS, radius, h)
  loft(ctx.plaster, [ringOf(r, EAVE - 0.2), ringOf(r, waist)], PINK)
  loft(ctx.plaster, [ringOf(r + 0.05, waist - 0.3), ringOf(r + 0.35, waist - 0.05), ringOf(r + 0.35, waist + 0.05)], WHITE)
  loft(ctx.roof, [ringOf(r + 0.38, waist + 0.05), ringOf(r - 0.35, waist + 0.35)], TIN)
  loft(ctx.plaster, [ringOf(r - 0.3, waist + 0.2), ringOf(r - 0.3, top)], PINK)
  loft(ctx.roof, [ringOf(r + 0.05, top - 0.05), ringOf(0.95, top + 0.75)], TIN)
  eightWalls(frame, s, AXIS, r).forEach((wall, i) => {
    const m = wall.length / 2
    // Eight-cornered openings alternate with white fields.
    panel(c, wall, m, 0.92, EAVE + 0.9, waist - 0.5)
    if (i % 2 === 0) return
    for (const [q, colour, d] of [[0.72, PINK, 0.06], [0.44, DARK, 0.09]]) disc(ctx.plaster, wall, { s: m, y: (EAVE + waist) / 2 + 0.2, r: q, from: 22.5, to: 382.5, d, colour, parts: 8 })
  })
  eightWalls(frame, s, AXIS, r - 0.3).forEach((wall, i) => {
    const m = wall.length / 2
    if (i % 2 === 0) return panel(c, wall, m, 0.75, waist + 0.75, top - 0.45)
    // Wooden dormers in front of the bells.
    ctx.wood.box(wall, m - 0.75, m + 0.75, waist + 0.45, top - 0.1, 0, 0.12, SHUTTER)
    ctx.wood.poly([wall.at(m - 0.8, top - 0.1, 0.12), wall.at(m + 0.8, top - 0.1, 0.12), wall.at(m, top + 0.5, 0.12)], [wall.n[0], 0, wall.n[1]], SHUTTER)
    for (const k of [-1, 1]) {
      const slope = [wall.at(m + k * 0.95, top - 0.2, 0.3), wall.at(m, top + 0.55, 0.3), wall.at(m, top + 0.55, -1.2), wall.at(m + k * 0.95, top - 0.2, -1.2)]
      ctx.roof.poly(slope, faceNormal(slope), TIN)
    }
  })
  // Stepped metal base, a narrow neck, and a flat dome.
  loft(ctx.paint, [ringOf(0.9, top + 0.6), ringOf(0.8, top + 1.4), ringOf(0.62, top + 1.45), ringOf(0.5, top + 2.1)], STEEL)
  onion(c, s, AXIS, top + 2.1, 0.36, 0.62, west)
}

const along = ({ frame }, [x, z]) => {
  const [ox, , oz] = frame.at(0, 0)
  return (x - ox) * frame.r[0] + (z - oz) * frame.r[1]
}

/** Metal drum with an onion dome and a cross. */
function onion({ ctx, near, frame }, s, d, y, drum, r, face, neck = 0.9) {
  const sides = near ? 16 : 8
  const ring = (radius, h) => Array.from({ length: sides }, (_, k) => frame.at(s + Math.cos((k / sides) * Math.PI * 2) * radius, h, d + Math.sin((k / sides) * Math.PI * 2) * radius))
  loft(ctx.paint, [[drum, 0], [drum, neck], [r * 0.95, neck + r * 0.25], [r, neck + r * 0.6], [r * 0.8, neck + r], [r * 0.35, neck + r * 1.4], [0.05, neck + r * 1.8]].map(([q, h]) => ring(q, y + h)), STEEL)
  const [x, h, z] = frame.at(s, y + neck + r * 1.75, d)
  finial(ctx, x, h, z, 0.1, Math.max(1, r * 1.7), Math.atan2(face.n[0], face.n[1]))
}

/** Both long sides have windows, a door in the middle and an arched gable above it. */
function longSide(c, side) {
  const { ctx, near, site, low } = c
  const k = sign(c, side)
  const at = (s) => k * s
  const out = (d) => ahead(side, d)
  const narrow = out(k > 0 ? 4.3 : 4.42)
  for (const s of [8.1, 11.5]) arched(c, narrow, at(s), 2.75, 1.05, 2.5)
  arched(c, out(k > 0 ? 5.95 : 5.7), at(3), 2.75, 1.05, 2.5)
  const wide = out(k > 0 ? 5.6 : 6.15)
  arched(c, wide, at(27.6), 2.75, 1, 2.4)
  const { s, r } = GABLE
  entrance(c, wide, at(s), 1.5, 1.75)
  for (const e of [-0.78, 0.78]) arched(c, wide, at(s + e), 5, 0.95, 2.6, 0.55)
  for (const e of [-3.2, 3.2]) panel(c, wide, at(s + e), 0.3, 2.6, EAVE - 1.3)
  // The gable is a half circle, with a barrel roof that runs back to the tent.
  const n = near ? 20 : 8
  const [y, back] = [EAVE - 0.1, -3]
  disc(ctx.plaster, wide, { s: at(s), y, r, from: 0, to: 180, d: 0.02, colour: PINK, parts: n * 2 })
  keel(c, wide, at(s), y, r - 0.5, r + 0.02, 0.35, 0.2)
  for (let i = 0; i < n; i++) {
    const p = (q) => [at(s) + Math.cos((q / n) * Math.PI) * (r + 0.12), y + Math.sin((q / n) * Math.PI) * (r + 0.12)]
    const slope = [wide.at(...p(i), 0.3), wide.at(...p(i + 1), 0.3), wide.at(...p(i + 1), back), wide.at(...p(i), back)]
    const up = faceNormal(slope)
    ctx.roof.poly(slope, up[1] < 0 ? up.map((v) => -v) : up, TIN)
  }
  if (near) disc(ctx.plaster, wide, { s: at(s), y: y + r * 0.62, r: 0.42, inner: 0.2, d: 0.05, colour: WHITE, parts: 4 })
  if (low < 0) plain(ctx.plaster, wide, ...(k > 0 ? [13.8, 28.4] : [-28.4, -14.7]), low, 0.3, DEEP, 0.08)
}

function roofs(c) {
  const { ctx, frame, back } = c
  const slab = (points) => {
    const up = faceNormal(points)
    ctx.roof.poly(points, up[1] < 0 ? up.map((v) => -v) : up, TIN)
  }
  for (const k of [-1, 1]) slab([frame.at(4.5, EAVE + 0.05, AXIS + k * 4.8), frame.at(14.6, EAVE + 0.05, AXIS + k * 4.8), frame.at(14.6, 9.7, AXIS), frame.at(4.5, 9.7, AXIS)])
  const box = [[13.75, -6.1], [28.5, -6.1], [28.5, 5.6], [13.75, 5.6]].map(([s, d]) => {
    const [x, , z] = frame.at(s, 0, d)
    return [x, z]
  })
  hipRoof(ctx, box, BASE + EAVE + 0.05, 0.3, TIN, { over: 0.35 })
  const { s, half, top } = TENT
  const ring = (q, h) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => frame.at(s + a * q, h, AXIS - 0.15 + b * q))
  loft(ctx.roof, [ring(half, EAVE + 0.3), ring(half * 0.52, EAVE + 3.2), ring(0.85, top)], TIN)
  loft(ctx.paint, [ring(0.95, top - 0.1), ring(0.95, top + 0.35), ring(0.75, top + 0.4)], STEEL)
  onion(c, s, AXIS - 0.15, top + 0.3, 0.72, 0.98, back, 2.1)
}

/** Square corner pier with a tapered turret. */
function turret(c, s, d) {
  const { ctx, near, frame, left, right, low, front: west, back } = c
  const half = 0.95
  ctx.plaster.box(frame, s - half, s + half, low, EAVE + 0.3, d - half, d + half, PINK, { back: true })
  ctx.plaster.box(frame, s - half - 0.2, s + half + 0.2, EAVE - 0.1, EAVE + 0.15, d - half - 0.2, d + half + 0.2, WHITE, { back: true, topColour: SNOW })
  const outer = d > 0 ? ahead(left, d + half) : ahead(right, -d + half)
  panel(c, outer, d > 0 ? s : -s, 0.42, 2.6, EAVE - 1.1)
  const [y0, y1] = [EAVE + 0.15, EAVE + 2.9]
  const ring = (q, h) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => frame.at(s + a * q, h, d + b * q))
  loft(ctx.plaster, [ring(0.78, y0), ring(0.5, y1)], PINK)
  ctx.plaster.box(frame, s - 0.6, s + 0.6, y1 - 0.05, y1 + 0.12, d - 0.6, d + 0.6, WHITE, { back: true, topColour: SNOW })
  for (const wall of near ? [ahead(left, d + 0.66), ahead(right, 0.66 - d), ahead(west, 0.66 - s), ahead(back, s + 0.66)] : []) {
    const u = wall.n === left.n ? s : wall.n === right.n ? -s : wall.n === west.n ? d : -d
    disc(ctx.plaster, wall, { s: u, y: y0 + 1.2, r: 0.3, d: 0.02, colour: WHITE, parts: 4 })
    pyramid(ctx.plaster, frame, s, d, 0.55, y1 + 0.1, 0.6, WHITE)
  }
  loft(ctx.plaster, [eightAt(frame, s, d, 0.34, y1), eightAt(frame, s, d, 0.3, y1 + 1)], PINK)
  onion(c, s, d, y1 + 1, 0.3, 0.42, west, 0.12)
}

/** Three-sided end with the altar. The outline is measured, and its windows are a guess. */
function altar(c) {
  const { ctx, site, frame } = c
  wallsOf(site.ring, BASE).filter((_, i) => along(c, site.ring[i]) > 28.7 && along(c, site.ring[(i + 1) % site.ring.length]) > 28.7).forEach((wall) => {
    const L = wall.length
    if (L > 2.4) arched(c, wall, L / 2, 2.75, 0.9, 2.2)
    const slope = [wall.at(-0.1, EAVE + 0.1, 0.3), wall.at(L + 0.1, EAVE + 0.1, 0.3), frame.at(27.5, 9.3, -0.7)]
    ctx.roof.poly(slope, faceNormal(slope), TIN)
  })
  // Upright pieces close the gap between this roof and the lower roof in front of it.
  for (const [s, d, out] of [[29.2, 5.7, 1], [28.7, -4.3, -1]]) {
    ctx.roof.poly([frame.at(s, EAVE - 0.1, d), frame.at(27.5, 9.3, -0.7), frame.at(27.5, EAVE - 0.1, -0.7)], [frame.n[0] * out, 0, frame.n[1] * out], TIN)
  }
}

/** Pink posts with white crosses, green bars, and an open gate in front of the tower. */
function fence(c) {
  const { ctx, near, site, frame } = c
  const [a, b] = FENCE.map(([s, d]) => frame.at(s, 0, d))
  const L = Math.hypot(b[0] - a[0], b[2] - a[2])
  const r = [(b[0] - a[0]) / L, (b[2] - a[2]) / L]
  const wall = { r, n: [r[1], -r[0]], at: (s, y, d = 0) => [a[0] + r[0] * s + r[1] * d, y, a[2] + r[1] * s - r[0] * d] }
  const soil = (s) => site.ground(a[0] + r[0] * s, a[2] + r[1] * s)
  const place = (s) => [a[0] + r[0] * s, a[2] + r[1] * s]
  const post = (s, high, half) => {
    const y = soil(s)
    ctx.plaster.box(wall, s - half, s + half, y - 0.4, y + high, -half * 0.8, half * 0.8, PINK, { back: true, topColour: SNOW })
    disc(ctx.plaster, wall, { s, y: y + high, r: half, from: 0, to: 180, d: half * 0.8, colour: PINK, parts: near ? 16 : 6 })
    disc(ctx.plaster, { ...wall, n: wall.n.map((v) => -v) }, { s, y: y + high, r: half, from: 0, to: 180, d: -half * 0.8, colour: PINK, parts: near ? 16 : 6 })
    for (let k = 0; k < 6; k++) {
      const p = (q) => [s + Math.cos((q / 6) * Math.PI) * half, y + high + Math.sin((q / 6) * Math.PI) * half]
      const top = [wall.at(...p(k), -half * 0.8), wall.at(...p(k + 1), -half * 0.8), wall.at(...p(k + 1), half * 0.8), wall.at(...p(k), half * 0.8)]
      const up = faceNormal(top)
      ctx.snow.poly(top, up[1] < 0 ? up.map((v) => -v) : up, SNOW)
    }
    for (const [w, d] of near ? [[wall, 1], [{ ...wall, n: wall.n.map((v) => -v) }, -1]] : []) for (const [u, v] of [[0.6, 0.18], [0.18, 0.6]]) {
      plain(ctx.plaster, w, s - half * u, s + half * u, y + high - half * v, y + high + half * v, WHITE, d * (half * 0.8 + 0.015))
    }
  }
  const [g0, g1] = GATE
  for (const s of [g0 - 0.45, g1 + 0.45]) {
    post(s, 1.55, 0.42)
    const [x, z] = place(s)
    ctx.colliders.push({ x, z, r: 0.5 })
  }
  const spots = steps(g1 + 0.9, L, 10)
  ctx.colliders.push({ from: place(g1 + 0.9), to: place(L), r: 0.2 })
  const strip = (builder, s0, s1, low, high, d, colour) => {
    for (const k of [-1, 1]) builder.poly([wall.at(s0, soil(s0) + low, d * k), wall.at(s1, soil(s1) + low, d * k), wall.at(s1, soil(s1) + high, d * k), wall.at(s0, soil(s0) + high, d * k)], [wall.n[0] * k, 0, wall.n[1] * k], colour)
  }
  spots.forEach((s, i) => {
    if (i) post(s, 1.1, 0.24)
    if (i === spots.length - 1) return
    const [p, q] = [s, spots[i + 1]]
    strip(ctx.plaster, p, q, -0.4, 0.4, 0.14, PINK)
    for (const h of [0.55, 1.15]) strip(ctx.metal, p, q, h, h + 0.05, 0.02, GREEN)
    if (near) for (let u = p + 0.3; u < q - 0.2; u += 0.22) strip(ctx.metal, u, u + 0.03, 0.4, 1.35, 0.01, GREEN)
  })
  // Both leaves of the gate stand open to the yard. Their tops rise in a curve to the post in the middle.
  for (const [s, k] of [[g0, -1], [g1, 1]]) {
    const y = soil(s)
    const leaf = { r: wall.n.map((v) => -v), n: wall.r.map((v) => v * -k), at: (u, h, e = 0) => wall.at(s - k * e, h, -u) }
    const count = near ? 9 : 3
    for (const u of steps(0.05, 1.85, count)) {
      const high = 1.25 + 0.65 * (u / 1.85) ** 2.2
      ctx.metal.box(leaf, u - 0.015, u + 0.015, y + 0.1, y + high, -0.015, 0.015, GREEN, { back: true })
    }
    for (const h of [0.2, 0.75]) ctx.metal.box(leaf, 0, 1.9, y + h, y + h + 0.05, -0.02, 0.02, GREEN, { back: true })
    const [p, q] = [leaf.at(0, 0), leaf.at(1.9, 0)]
    ctx.colliders.push({ from: [p[0], p[2]], to: [q[0], q[2]], r: 0.1 })
  }
}

/** Warm lamps in the yard. No evening photo was found, so they are a guess. */
function floodlights({ ctx, front: west, left, right }) {
  const add = (wall, s, y, d, power, radius = 11) => ctx.field.add(...wall.at(s, y, d), '#ffd3a0', power, radius)
  for (const s of [-3, 3]) add(west, s, 2, 4, 9)
  add(west, 0, 3.6, 1.5, 4, 6)
  add(west, 0, 10.5, 3, 9)
  for (const [side, k] of [[left, 1], [right, -1]]) {
    for (const s of [3, 10, 17, 24]) add(side, k * s, 2, 8.6, 9)
    add(side, k * 3, 11, 5.6, 7)
    add(side, k * 20.2, 11.5, 6.5, 10)
  }
}
