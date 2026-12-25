import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { face, plainSeed } from '../parts/building.js'
import { glass } from '../parts/frames.js'
import { roundWindow } from '../parts/roundWindow.js'
import { windowWall } from '../parts/windowWall.js'
import { BAY, DEEP, EAST, FOOT, HALL, LINK, MIDDLE, NEW, ROWS, STAIR, Y, wall } from './plan.js'

export const CREAM = rgb('#d9bd8c')
export const PALE = rgb('#ebe2cb')
export const TRIM = rgb('#efe6d0')
export const ZINC = rgb('#9fb0bb')
const FRAME = rgb('#6d5a4a')
const GREY = rgb('#c5c8ca')
const RED = rgb('#7c3a31')
const DARK = rgb('#33363a')
const WIDE = 1.5

const rows = (names) => names.map((name) => ROWS[name])
/** Openings for windows in the middle of `axes`, for each row [sill, height]. */
const grid = (axes, list, w = WIDE) => list.flatMap(([y, h]) => axes.map((x) => ({ x, w, y, h })))

function windows(c, w, area, openings, colour, panes = 'wideShop') {
  const { ctx, far, random } = c
  windowWall({ ...ctx, plaster: ctx.paint }, w.raw, area, openings, colour, { far, random, frame: FRAME, panes, lit: 0.35 })
}

/** Windows [middle, sill, height, width] that stand in a frame on a closed wall. */
export function windowsOn({ ctx, near, random }, w, list) {
  for (const [s, y, h, width] of list) {
    glass(ctx, w, s - width / 2, s + width / 2, y, y + h, plainSeed(random, false), random() < 0.6 ? 0.7 : 0.015, 0.02)
    if (!near) continue
    for (const [a, b, p, q] of [[0, 0.08, 0, h], [width - 0.08, width, 0, h], [width / 3 - 0.04, width / 3 + 0.04, 0, h], [(width * 2) / 3 - 0.04, (width * 2) / 3 + 0.04, 0, h], [0, width, 0, 0.08], [0, width, h - 0.08, h], [0, width, h * 0.64, h * 0.64 + 0.09]]) {
      ctx.paint.box(w, s - width / 2 + a, s - width / 2 + b, y + p, y + q, 0.02, 0.07, FRAME)
    }
  }
}

/** The cornice below the roof. It goes `a` and `b` metres past the ends of the wall. */
export function cornice({ ctx }, w, s0, s1, top, a = 0.5, b = 0.5, d = 0) {
  ctx.paint.box(w, s0 - a * 0.4, s1 + b * 0.4, top - 0.75, top - 0.4, d, d + 0.2, TRIM)
  ctx.paint.box(w, s0 - a, s1 + b, top - 0.4, top, d, d + 0.5, TRIM, { topColour: ZINC })
}

/** The belts between the storeys. */
export function belts({ ctx }, w, s0, s1, { a = 0, b = 0, d = 0 } = {}) {
  ctx.paint.box(w, s0 - a * 0.26, s1 + b * 0.26, Y.belt - 0.2, Y.belt + 0.06, d, d + 0.26, CREAM, { topColour: ZINC })
  ctx.paint.box(w, s0 - a * 0.13, s1 + b * 0.13, Y.belt - 0.42, Y.belt - 0.2, d, d + 0.13, CREAM)
  ctx.paint.box(w, s0 - a * 0.07, s1 + b * 0.07, Y.plinth - 0.12, Y.plinth + 0.06, d, d + 0.07, CREAM)
}

/** Flat pilasters between the windows of the two upper storeys, and a panel below each upper window. */
function relief({ ctx, near }, w, s0, s1, axes, top) {
  if (!near) return
  const edges = [s0, ...axes.slice(1).map((x, i) => (x + axes[i]) / 2), s1]
  edges.forEach((x, i) => {
    const [a, b] = [i ? x - 0.42 : x, i < edges.length - 1 ? x + (i ? 0.42 : 0.6) : x]
    ctx.paint.box(w, i === edges.length - 1 ? x - 0.6 : a, b, Y.belt + 0.06, top - 0.75, 0, 0.07, TRIM)
  })
  for (const x of axes) ctx.paint.box(w, x - 0.68, x + 0.68, 11.95, 12.85, 0, 0.05, TRIM)
}

/** A wall in the two colours of the school. */
export function storeys(c, w, axes, { s0 = 0, s1 = w.length, top = Y.eave, low = FOOT, basement = [], upper = ['middle', 'upper'], first = axes, decorated = true, ends = [0, 0], width = WIDE } = {}) {
  windows(c, w, [s0, s1, low, Y.belt], [...grid(first, rows(['first']), width), ...basement.map(([x, y, h]) => ({ x, w: width, y, h }))], CREAM)
  windows(c, w, [s0, s1, Y.belt, top], grid(axes, rows(upper), width), PALE)
  if (decorated) relief(c, w, s0, s1, axes, top)
  belts(c, w, s0, s1, { a: ends[0], b: ends[1] })
  cornice(c, w, s0, s1, top, ends[0] * 0.5, ends[1] * 0.5)
}

const row = (from, step, count) => Array.from({ length: count }, (_, i) => from + i * step)
const deep = (axes) => axes.map((x) => [x, ...ROWS.basement])

export function front(c) {
  const w = wall([0, 0], [42.45, 0])
  const { u: [a, b] } = MIDDLE
  storeys(c, w, [2, 5.2, 8.4], { s1: a, ends: [1, 0] })
  storeys(c, w, [34, 37.2, 40.3], { s0: b, basement: deep([34, 37.2, 40.3]), ends: [0, 1] })
}

/** The side of the school yard, right of the corner. */
export function yardSide(c) {
  const w = wall([42.45, 0], [42.45, EAST.v[1]])
  const axes = row(14.7, 3.1, 9)
  storeys(c, w, [3.3], { s1: BAY.v[0], decorated: false, ends: [1, 0] })
  storeys(c, w, axes, { s0: BAY.v[1], basement: deep(axes), ends: [0, 1] })
  storeys(c, wall([42.45, EAST.v[1]], [EAST.u[0], EAST.v[1]]), [], { decorated: false, ends: [1, 0] })
}

/** The side of Tehase street: the corner, stairs with a tall window, two narrow axes, and the hall. */
export function hallSide(c) {
  const { ctx, near } = c
  const w = wall([0, HALL.v[1]], [0, 0])
  const [hall, link, stairs, L] = [HALL.v[1] - HALL.v[0], HALL.v[1] - 14, HALL.v[1] - 8.2, w.length]
  face(ctx.paint, w, 0, hall, FOOT, HALL.eave, CREAM)
  for (let i = 0; i < 5; i++) {
    const s = 2.7 + i * 3.85
    roundWindow(c, w, s, 5.1, 1.7, 2.7, { frame: FRAME, lit: 0.8, columns: 4, rows: 4 })
  }
  for (let i = 0; i <= 5; i++) ctx.paint.box(w, Math.max(0, 0.42 + i * 3.85), Math.min(hall - 0.03, 1.12 + i * 3.85), 4.2, HALL.eave - 0.75, 0, 0.1, TRIM)
  ctx.paint.box(w, 0, hall, 4, 4.2, 0, 0.14, TRIM)
  cornice(c, w, 0, hall, HALL.eave, 0.5, 0)
  storeys(c, w, [hall + 0.95, hall + 2.65], { s0: hall, s1: link, top: LINK.eave, decorated: false, width: 0.95 })
  storeys(c, w, [L - 3.6], { s0: stairs, decorated: false, ends: [0, 1] })
  // The stairs stand out a little and have a low rounded wall above the cornice.
  const D = 0.3
  const m = (link + stairs) / 2
  for (const [y0, y1, colour] of [[FOOT, Y.belt, CREAM], [Y.belt, Y.eave + 0.2, PALE]]) ctx.paint.box(w, link, stairs, y0, y1, 0, D, colour, { bottom: false })
  belts(c, w, link, stairs, { a: 1, b: 1, d: D })
  cornice(c, w, link, stairs, Y.eave + 0.2, 0.3, 0.3, D)
  const out = { ...w, raw: { ...w.raw, at: (s, y, d = 0) => w.raw.at(s, y, d + D) }, at: (s, y, d = 0) => w.at(s, y, d + D) }
  roundWindow(c, out, m, 10.6, 2.3, 3, { frame: FRAME, lit: 0.9, columns: 4, rows: 5 })
  roundWindow(c, out, m, 6.1, 1.2, 0.01, { frame: TRIM, light: 0.7, columns: 1, rows: 1, edge: 0.4 })
  ctx.wood.box(out, m - 0.6, m + 0.6, 3, 5.5, 0, 0.05, DARK)
  if (near) for (const x of [m - 0.95, m + 0.7]) ctx.paint.box(out, x, x + 0.25, 3, 5.75, 0, 0.12, TRIM)
  crest(c, out, m)
}

/** The low wall with a curved top above the cornice of the stairs. */
export function crest({ ctx }, w, m) {
  const [low, high] = [Y.eave + 0.2, Y.eave + 1]
  for (const [half, top] of [[2.5, high - 0.4], [1.7, high - 0.12], [0.9, high]]) ctx.paint.box(w, m - half, m + half, low, top, -0.4 - half * 0.01, -half * 0.01, PALE, { back: true, bottom: false, topColour: SNOW })
}

/** Walls that look into the inner yard. No photo shows them well. */
export function yard(c) {
  const { ctx } = c
  const plainWall = (from, to, top, axes = [], options = {}) => storeys(c, wall(from, to), axes, { top, decorated: false, ...options })
  plainWall([EAST.u[0], EAST.v[1]], [EAST.u[0], STAIR.v[1]], Y.eave, row(1.9, 3.1, 7), { basement: deep(row(1.9, 3.1, 7)) })
  plainWall([STAIR.u[1], STAIR.v[1]], [STAIR.u[0], STAIR.v[1]], STAIR.eave, [1.7])
  plainWall([STAIR.u[0], STAIR.v[1]], [STAIR.u[0], DEEP], STAIR.eave)
  plainWall([STAIR.u[1], DEEP], [MIDDLE.u[0], DEEP], MIDDLE.eave, [5.2, 8.4, 11.6])
  face(ctx.paint, wall([MIDDLE.u[0], DEEP], [0, DEEP]), 0, MIDDLE.u[0], LINK.eave - 0.3, Y.eave, PALE)
  face(ctx.paint, wall([EAST.u[0], STAIR.v[1]], [EAST.u[0], DEEP]), 0, STAIR.v[1] - DEEP, STAIR.eave - 0.3, Y.eave, PALE)
  plainWall([LINK.u[1], DEEP], [LINK.u[1], LINK.v[1]], LINK.eave, [2.3])
  plainWall([LINK.u[1], LINK.v[1]], [0, LINK.v[1]], LINK.eave)
  for (const [from, to] of [[[HALL.u[1], HALL.v[0]], [HALL.u[1], HALL.v[1]]], [[HALL.u[1], HALL.v[1]], [0, HALL.v[1]]]]) {
    const w = wall(from, to)
    face(ctx.paint, w, 0, w.length, FOOT, HALL.eave, CREAM)
    cornice(c, w, 0, w.length, HALL.eave, 0.5, 0.5)
  }
}

/** The north part: five rows of square windows, and an attic of red sheets behind the edge of the roof. */
export function newPart(c) {
  const { ctx } = c
  const { u: [u0, u1], v: [v0, v1], top, attic } = NEW
  const list = [[0.75, 1.25], [3.55, 1.75], [6.7, 1.75], [9.85, 1.75], [13, 1.75]]
  for (const [from, to, axes] of [[[u1, v0], [u1, v1], row(1.7, 2.86, 10)], [[u1, v1], [u0, v1], row(1.9, 2.4, 4)], [[u0, v1], [u0, v0], row(1.5, 2.86, 10)]]) {
    const w = wall(from, to)
    windows(c, w, [0, w.length, FOOT, top], grid(axes, list, 1.65), GREY, 'pair')
  }
  const [a, b, p, q] = [u0 + 0.6, u1 - 0.45, v0 + 0.05, v1 - 0.6]
  for (const [from, to, axes] of [[[b, p], [b, q], [2.6, 8.4, 13, 17.4, 21.6, 25.6]], [[b, q], [a, q], [3, 6.5]], [[a, q], [a, p], [4, 10, 16, 22]], [[a, p], [b, p], []]]) {
    const w = wall(from, to)
    windows({ ...c, ctx }, w, [0, w.length, top - 0.6, attic], grid(axes, [[17.5, 0.95]], 1.1), RED, 'one')
  }
}
