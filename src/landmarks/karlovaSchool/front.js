import { SNOW } from '../../city/building.js'
import { wallFlags } from '../../city/townHall/flags.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { ringOf } from '../parts/blocks.js'
import { face } from '../parts/building.js'
import { lettering } from '../parts/lettering.js'
import { roundWindow } from '../parts/roundWindow.js'
import { disc } from '../parts/shapes.js'
import { bar } from '../parts/span.js'
import { streetPlate } from '../parts/streetPlate.js'
import { BAY, FOOT, MIDDLE, Y, at, wall } from './plan.js'
import { CREAM, PALE, TRIM, belts, cornice, crest, storeys } from './walls.js'

const STONE = rgb('#d8cfbc')
const STEP = rgb('#a9a59c')
const DOOR = rgb('#26352f')
const LEAF = rgb('#3a4b44')
const SHADE = rgb('#b5a98e')
const IRON = rgb('#1e2022')
const BRASS = rgb('#5a3a26')
const LETTER = rgb('#3a2f26')
const LAMP = [3, 2.3, 1.4]

/** Steps on three sides of a door. `s` is the middle on the wall. */
function steps({ ctx, near, site }, w, s, half, floor, count) {
  const [x, , z] = w.at(s, 0, count * 0.3 + 1)
  const low = site.ground(x, z)
  const rise = (floor - low) / count
  for (let k = 0; k < count; k++) {
    const out = 0.9 + k * 0.32
    const top = floor - k * rise
    ctx.paint.box(w, s - half - k * 0.32, s + half + k * 0.32, top - rise - (k === count - 1 ? 0.6 : 0), top, 0, out, STEP, { bottom: false, topColour: k % 2 ? STEP : rgb('#b3afa6') })
  }
  if (near) {
    for (const side of [-1, 1]) {
      const e = s + side * (half - 0.1)
      const [a, b] = [w.at(e, floor + 0.95, 0.15), w.at(e + side * 0.2, low + 1, 0.6 + count * 0.32)]
      bar(ctx.metal, a, b, 0.025, STEP)
      bar(ctx.metal, b, w.at(e + side * 0.2, low - 0.1, 0.6 + count * 0.32), 0.025, STEP)
    }
  }
  const end = 0.9 + (count - 1) * 0.32
  const corner = (a, d) => { const [px, , pz] = w.at(a, 0, d); return [px, pz] }
  ctx.colliders.push({ ring: [corner(s - half, 0), corner(s + half, 0), corner(s + half, end), corner(s - half, end)] })
}

/** Two dark green leaves with small panes. */
function leaves({ ctx, near }, w, s, half, y0, y1) {
  ctx.wood.box(w, s - half, s + half, y0, y1, 0.02, 0.06, DOOR)
  if (!near) return
  for (const side of [-1, 1]) for (let r = 0; r < 5; r++) for (const k of [0.27, 0.73]) {
    const m = s + side * half * k
    ctx.wood.box(w, m - 0.13, m + 0.13, y0 + 0.2 + r * 0.47, y0 + 0.52 + r * 0.47, 0.06, 0.075, LEAF)
  }
  ctx.metal.box(w, s - 0.015, s + 0.015, y0, y1, 0.06, 0.08, IRON)
}

function lantern({ ctx, near }, w, s, y) {
  ctx.glow.box(w, s - 0.1, s + 0.1, y, y + 0.32, 0.22, 0.42, LAMP)
  if (near) {
    ctx.metal.box(w, s - 0.14, s + 0.14, y + 0.32, y + 0.4, 0.18, 0.46, IRON)
    ctx.metal.box(w, s - 0.02, s + 0.02, y + 0.36, y + 0.4, 0, 0.2, IRON)
  }
  const [x, h, z] = w.at(s, y + 0.1, 0.8)
  ctx.field.add(x, h, z, '#ffd9a0', 5, 7)
}

/** The middle of the front with pilasters, the gable and the main door. */
export function middle(c) {
  const { ctx, near } = c
  const { u: [a, b], out, eave, top } = MIDDLE
  const w = wall([a, -out], [b, -out])
  const L = w.length
  const m = L / 2
  const axes = [-7.3, -3.65, 0, 3.65, 7.3].map((s) => m + s)
  const outer = axes.filter((s) => s !== m)
  storeys(c, w, axes, { top: eave, first: outer, basement: outer.map((x, i) => [x, [2.4, 2.1, 1.7, 1.4][i], [1, 1.25, 1.55, 1.7][i]]), decorated: false, ends: [1, 1] })
  for (const [from, to] of [[[a, 0], [a, -out]], [[b, -out], [b, 0]]]) {
    const side = wall(from, to)
    face(ctx.paint, side, 0, side.length, FOOT, Y.belt, CREAM)
    face(ctx.paint, side, 0, side.length, Y.belt, eave, PALE)
    belts(c, side, 0, side.length)
  }
  // Six pilasters with Ionic capitals carry the beam below the gable.
  for (let i = 0; i < 6; i++) {
    const s = m + (i - 2.5) * 3.65 * 1.02
    ctx.paint.box(w, s - 0.42, s + 0.42, Y.belt + 0.06, 15.75, 0, 0.16, TRIM)
    ctx.paint.box(w, s - 0.6, s + 0.6, 16.1, 16.25, 0, 0.26, TRIM)
    if (!near) continue
    ctx.paint.box(w, s - 0.52, s + 0.52, Y.belt + 0.06, Y.belt + 0.4, 0, 0.23, TRIM)
    ctx.paint.box(w, s - 0.5, s + 0.5, 15.75, 16.1, 0, 0.18, TRIM)
    for (const side of [-0.42, 0.42]) {
      disc(ctx.paint, w, { s: s + side, y: 15.88, r: 0.24, d: 0.21, colour: TRIM, parts: 12 })
      disc(ctx.paint, w, { s: s + side, y: 15.88, r: 0.15, d: 0.225, colour: SHADE, inner: 0.09, parts: 10 })
    }
  }
  ctx.paint.box(w, 0, L, 16.25, 17.15, 0, 0.12, TRIM)
  for (const x of axes) if (near) ctx.paint.box(w, x - 0.68, x + 0.68, 11.95, 12.85, 0, 0.05, TRIM)
  // The gable with its half-round window in three parts.
  const n = [w.n[0], 0, w.n[1]]
  const peak = top - 0.25
  ctx.paint.poly([w.at(-0.1, eave), w.at(L + 0.1, eave), w.at(m, peak)], n, PALE)
  for (const side of [-1, 1]) {
    const line = [w.at(m, top - 0.02, 0.5), w.at(m + side * (m + 0.5), eave - 0.12, 0.5), w.at(m + side * (m - 0.5), eave - 0.02, 0.5), w.at(m, top - 0.6, 0.5)]
    ctx.paint.poly(line, n, TRIM)
    const under = [w.at(m, top - 0.6, 0.5), w.at(m + side * (m - 0.5), eave - 0.02, 0.5), w.at(m + side * (m - 0.5), eave - 0.02, 0), w.at(m, top - 0.6, 0)]
    ctx.paint.poly(under, [-side * w.r[0] * 0.4, -0.9, -side * w.r[1] * 0.4], TRIM)
  }
  roundWindow(c, w, m, 19.2, 3.1, 0.01, { frame: TRIM, light: 0.5, columns: 4, rows: 1, edge: 0.16 })
  for (const s of [m - 0.62, m + 0.62]) ctx.paint.box(w, s - 0.13, s + 0.13, 19.2, 20.6, 0.05, 0.14, PALE)
  portal(c, w, m)
  // The two flags hang left of the door, the flag of Estonia first.
  wallFlags(ctx, { ...w.raw, at: (s, y, d) => w.raw.at(s, y + 2.9, d) }, L - (axes[0] + axes[1]) / 2, near)
  if (near) streetPlate(ctx, wall([0, 0], [10.6, 0]), 'Lina 2', 0.75, 6.75)
}

/** A stone frame with pilasters and a broken pediment around the main door. */
function portal(c, w, s) {
  const { ctx, near } = c
  const floor = 2.55
  const back = 0.32
  ctx.paint.box(w, s - 1.9, s + 1.9, FOOT, 7.55, 0.27, back, STONE)
  for (const side of [-1, 1]) {
    const p = s + side * 1.5
    ctx.paint.box(w, p - 0.45, p + 0.45, FOOT, 3.75, back, 0.85, STONE)
    ctx.paint.box(w, p - 0.33, p + 0.33, 3.75, 6.75, back, 0.72, STONE)
    ctx.paint.box(w, p - 0.45, p + 0.45, 6.75, 7.05, back, 0.84, STONE)
    ctx.paint.box(w, p - 0.5, p + 0.5, 7.55, 7.75, 0, 1, STONE, { topColour: SNOW })
    if (near) {
      ctx.paint.box(w, s + side * 1.05 - 0.45, s + side * 1.05 + 0.45, 7.75, 8.35, 0.27, 0.7, STONE, { topColour: SNOW })
      ctx.paint.box(w, s + side * 0.8 - 0.2, s + side * 0.8 + 0.2, 8.35, 8.6, 0.27, 0.74, STONE, { topColour: SNOW })
      disc(ctx.paint, w, { s, y: 8.25, r: 0.42, d: 0.75, colour: PALE, parts: 14 })
    }
    lantern(c, w, s + side * 1.5, 5.4)
  }
  ctx.paint.box(w, s - 1.9, s + 1.9, 7.05, 7.55, back, 0.8, STONE)
  if (near) ctx.paint.box(w, s - 0.45, s + 0.45, 7.55, 8.7, 0.27, 0.62, STONE, { topColour: SNOW })
  const front = { ...w, raw: { ...w.raw, at: (q, y, d = 0) => w.raw.at(q, y, d + back) }, at: (q, y, d = 0) => w.at(q, y, d + back) }
  leaves(c, front, s, 0.72, floor, 5.05)
  ctx.paint.box(front, s - 1.05, s + 1.05, 5.05, 5.25, 0, 0.4, STONE, { topColour: SNOW })
  roundWindow(c, front, s, 5.4, 1.3, 0.01, { frame: TRIM, light: 0.8, columns: 4, rows: 1 })
  if (near) ctx.metal.box(w, s - 1.72, s - 1.28, 4.55, 5, 0.72, 0.75, BRASS)
  steps(c, w, s, 1.95, floor, 6)
}

/** The stairs on the side of the school yard, with the name of the school above their door. */
export function bay(c) {
  const { ctx, near } = c
  const { v: [p, q], out } = BAY
  const face1 = 42.45 + out
  const w = wall([face1, p], [face1, q])
  const L = w.length
  const s = L / 2
  const top = Y.eave + 0.2
  for (const [from, to] of [[[42.45, p], [face1, p]], [[face1, p], [face1, q]], [[face1, q], [42.45, q]]]) {
    const side = wall(from, to)
    face(ctx.paint, side, 0, side.length, FOOT, Y.plinth, CREAM)
    face(ctx.paint, side, 0, side.length, Y.plinth, top, PALE)
    cornice(c, side, 0, side.length, top, side.length > 2 ? 0.5 : 0, side.length > 2 ? 0.5 : 0)
  }
  crest(c, w, s)
  ctx.snow.poly(ringOf(at, { u: [40.4, face1], v: [p, q] }).map(([x, z]) => [x, top + 0.02, z]), [0, 1, 0], SNOW)
  c.window(w, [s, 6.95, 2.25, 2], [s, 10.9, 2.6, 2])
  roundWindow(c, w, s, 13.95, 2, 0.01, { frame: TRIM, light: 0.5, columns: 4, rows: 1, edge: 0.32 })
  // Frame of the door with a cornice and a round arch.
  ctx.paint.box(w, s - 1.75, s + 1.75, FOOT, 6.2, 0, 0.14, TRIM)
  ctx.paint.box(w, s - 1.95, s + 1.95, 6.2, 6.45, 0, 0.42, TRIM, { topColour: SNOW })
  const front = { ...w, raw: { ...w.raw, at: (e, y, d = 0) => w.raw.at(e, y, d + 0.14) }, at: (e, y, d = 0) => w.at(e, y, d + 0.14) }
  leaves(c, front, s, 0.72, 1.35, 3.8)
  roundWindow(c, front, s, 4.05, 1.4, 0.01, { frame: TRIM, light: 0.8, columns: 4, rows: 1, edge: 0.4 })
  if (near) {
    lettering(ctx.paint, front, 'TARTU KARLOVA KOOL', { s, y: 5.72, height: 0.24, width: 2.75, weight: 0.17, d: 0.02, depth: 0.03, colour: LETTER })
    for (const side of [-1, 1]) ctx.paint.box(front, s + side * 1.25 - 0.45, s + side * 1.25 + 0.45, 3.85, 4, 0, 0.12, TRIM)
  }
  for (const side of [-1, 1]) lantern(c, front, s + side * 1.1, 3.35)
  steps(c, w, s, 1.7, 1.35, 5)
}
