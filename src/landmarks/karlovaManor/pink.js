import { SNOW, faceNormal } from '../../city/building.js'
import { ROOF, surfaceValue } from '../../city/wallSurfaces.js'
import { ringOf } from '../parts/blocks.js'
import { columnAt } from '../parts/building.js'
import { planRoof } from '../parts/planRoof.js'
import { roundWindow } from '../parts/roundWindow.js'
import { disc } from '../parts/shapes.js'
import { BOARDS, FRAME, PINK, STONE, TIN, WHITE, archFrieze, battlements, chimney, grid, turret, wallWith } from './parts.js'
import { EAST, FOOT, GABLE, HIGH, HUT, LONG, OLD, TOWER, at, wall } from './plan.js'

const LOWER = [11.95, 1.15]
/** The arched windows of the upper storey. */
const ARCH = [14.75, 1.9]
const BASE = 11.4

/** A pink wall with small windows below and arched windows above them. */
function storeys(c, w, axes, { top, narrow = 0.95, low = 1, frieze = true, s0 = 0, s1 = w.length }) {
  const { ctx } = c
  wallWith(c, w, [s0, s1, FOOT, top], grid(axes, LOWER, low), PINK)
  ctx.paint.box(w, s0, s1, FOOT, BASE, 0, 0.09, STONE)
  for (const s of axes) roundWindow(c, w, s, ARCH[0], narrow, ARCH[1], { frame: FRAME, columns: 2, rows: 3, sill: WHITE })
  if (frieze) archFrieze(c, w, s0, s1, top)
}

function gableEnd(c) {
  const { ctx, near } = c
  const { u: [a, b], v: [p], eave, ridge } = GABLE
  const w = wall([a, p], [b, p])
  const L = w.length
  const m = L / 2
  storeys(c, w, [2, 4.75, 7.5, 10.25], { top: eave })
  const n = [w.n[0], 0, w.n[1]]
  const thick = 0.45
  const tip = ridge + 0.35
  ctx.paint.poly([w.at(0, eave), w.at(L, eave), w.at(m, tip)], n, PINK)
  ctx.paint.poly([w.at(0, eave, -thick), w.at(L, eave, -thick), w.at(m, tip, -thick)], n.map((v) => -v), WHITE)
  // The white edge goes up in steps behind a plain sloping band.
  const slope = (tip - eave) / m
  for (const side of [-1, 1]) {
    const x = (t) => m + side * (m - t)
    ctx.paint.poly([w.at(x(-0.15), eave, 0.12), w.at(x(0.55), eave, 0.12), w.at(m, tip - 0.5, 0.12), w.at(m, tip + 0.1, 0.12)], n, WHITE)
    const count = 7
    for (let i = 0; i < count; i++) {
      const [t0, t1] = [i, i + 1].map((k) => 0.9 + (k * (m - 1.5)) / count)
      const [p0, p1] = [x(t0), x(t1)].sort((g, h) => g - h)
      ctx.paint.box(w, p0, p1, eave + t0 * slope - 0.4, eave + t1 * slope + 0.32, -thick, 0.02, WHITE, { back: true, topColour: SNOW })
    }
  }
  for (const [s, y, wide, h] of [[m - 1.25, 19.05, 0.8, 1.05], [m, 19.05, 0.95, 1.65], [m + 1.25, 19.05, 0.8, 1.05]]) roundWindow(c, w, s, y, wide, h, { frame: FRAME, columns: 2, rows: 3 })
  ctx.paint.box(w, m - 1.95, m + 1.95, 18.85, 19, 0, 0.2, WHITE, { topColour: SNOW })
  if (near) disc(ctx.paint, w, { s: m, y: 22, r: 0.24, d: 0.03, colour: WHITE, parts: 14 })
  turret(c, wall, [a + 0.6, p + 0.62], eave - 0.1, 19.4, 21.3)
  turret(c, wall, [b - 0.6, p + 0.62], eave - 0.1, 19.4, 21.3)
  turret(c, wall, [(a + b) / 2, p + 0.55], ridge - 0.55, 24, 26, 0.62)
}

/** The door to the yard, with a balcony on two pillars. */
function yardDoor(c, w, s) {
  const { ctx, near } = c
  const floor = 11.35
  ctx.wood.box(w, s - 0.75, s + 0.75, FOOT, 13.6, 0, 0.12, BOARDS)
  ctx.paint.box(w, s - 1.6, s + 1.6, FOOT, floor, 0, 2.2, STONE, { topColour: SNOW })
  for (const k of [-1.35, 1.35]) ctx.paint.box(w, s + k - 0.2, s + k + 0.2, floor, 13.9, 1.7, 2.1, WHITE, { back: true })
  ctx.paint.box(w, s - 1.6, s + 1.6, 13.9, 14.3, 0, 2.2, WHITE, { topColour: SNOW })
  if (near) battlements(c, w, s - 1.5, s + 1.5, 14.6, { d0: 1.85, d1: 2.1, height: 0.5, block: 0.4, gap: 0.3 })
  const ring = [[s - 1.6, 0], [s + 1.6, 0], [s + 1.6, 2.2], [s - 1.6, 2.2]].map(([a, d]) => { const [x, , z] = w.at(a, 0, d); return [x, z] })
  ctx.colliders.push({ ring })
}

function longWing(c) {
  const { u: [a, b], v: [p, q], eave } = LONG
  const front = wall([a, p], [b, p])
  const rect = (w, axes, s0 = 0, s1 = w.length) => {
    wallWith(c, w, [s0, s1, FOOT, eave], [...grid(axes, LOWER, 0.95), ...grid(axes, HIGH, 0.95)], PINK)
    c.ctx.paint.box(w, s0, s1, FOOT, BASE, 0, 0.09, STONE)
    c.ctx.paint.box(w, s0, s1, eave - 0.4, eave - 0.04, 0, 0.25, WHITE)
  }
  rect(front, [3.6, 6.2, 8.8, 11.4, 14, 16.8, 19.6, 22.4])
  const back = wall([b, q], [a, q])
  rect(back, [2.5, 5.5, 8.5, 11.5, 14.5, 17.5, 20.5, 23])
  rect(wall([a, q], [a, OLD.v[1]]), [2.4])
  // A piece of wall with battlements stands above the edge of the roof.
  const [s0, s1] = [47.6 - a, 53.9 - a]
  c.ctx.paint.box(front, s0, s1, eave - 0.1, 18.7, -0.45, 0.04, PINK, { back: true })
  battlements(c, front, s0, s1, 18.9, { d0: -0.45, d1: 0.1, height: 0.7 })
}

/** Eight flat sides of a half circle, with a pointed roof. */
function roundTower(c) {
  const { ctx, near } = c
  const { at: [u, v], r } = TOWER
  const { eave, ridge } = EAST
  const count = 8
  const spot = (k, radius) => { const a = -Math.PI / 2 + (k / count) * Math.PI; return [u + Math.cos(a) * radius, v + Math.sin(a) * radius] }
  for (let k = 0; k < count; k++) {
    const w = wall(spot(k, r), spot(k + 1, r))
    const L = w.length
    const open = k % 2 === 1
    wallWith(c, w, [0, L, FOOT, eave], open ? [{ x: L / 2, w: 0.85, y: LOWER[0], h: LOWER[1] }] : [], PINK)
    if (open) roundWindow(c, w, L / 2, ARCH[0], 0.8, ARCH[1], { frame: FRAME, sill: near ? WHITE : undefined })
    ctx.paint.box(w, 0, L, FOOT, BASE, 0, 0.09, STONE)
    ctx.paint.box(w, 0, L, eave - 0.45, eave, 0, 0.14, WHITE)
    const [[x0, z0], [x1, z1], [x, z]] = [at(...spot(k, r + 0.4)), at(...spot(k + 1, r + 0.4)), at(u, v)]
    const side = [[x0, eave - 0.02, z0], [x1, eave - 0.02, z1], [x, ridge, z]]
    const n = faceNormal(side)
    ctx.roof.poly(side, n[1] < 0 ? n.map((q) => -q) : n, TIN)
  }
}

/** A hut of old boards above the roof, open below its eaves. */
function lookOut(c) {
  const { ctx, near } = c
  const { u: [a, b], v: [p, q], high, low } = HUT
  const floor = 22.6
  const rail = 24.3
  const sides = [[[a, p], [b, p]], [[b, p], [b, q]], [[b, q], [a, q]], [[a, q], [a, p]]]
  for (const [from, to] of sides) {
    const w = wall(from, to)
    ctx.wood.box(w, 0, w.length, floor, rail, -0.08, 0, BOARDS, { back: true, topColour: SNOW })
    if (near) for (let s = 0; s <= w.length + 0.01; s += w.length / 3) ctx.wood.box(w, Math.max(0, s - 0.08), Math.min(w.length, s + 0.08), rail, low + 0.1, -0.16, -0.02, BOARDS, { back: true, bottom: false })
  }
  for (const [u, v] of [[a, p], [b, p], [b, q], [a, q]]) {
    const [x, z] = at(u + (u === a ? 0.2 : -0.2), v + (v === p ? 0.2 : -0.2))
    columnAt(ctx.wood, [x, 19, z], v === p ? high - 0.15 : low, 0.1, BOARDS, 4)
  }
  const flat = ringOf(at, { u: [a + 0.05, b - 0.05], v: [p + 0.05, q - 0.05] })
  ctx.wood.poly(flat.map(([x, z]) => [x, floor + 0.05, z]), [0, 1, 0], BOARDS)
  ctx.wood.poly(flat.map(([x, z]) => [x, floor + 0.02, z]), [0, -1, 0], BOARDS)
  const cover = [[a - 0.5, p - 0.4, high], [b + 0.5, p - 0.4, high], [b + 0.5, q + 0.4, low], [a - 0.5, q + 0.4, low]].map(([u, v, y]) => { const [x, z] = at(u, v); return [x, y, z] })
  const n = faceNormal(cover)
  const up = n[1] < 0 ? n.map((t) => -t) : n
  ctx.snow.poly(cover, up, SNOW)
  ctx.wood.poly(cover.map(([x, y, z]) => [x, y - 0.12, z]), up.map((t) => -t), BOARDS)
}

export function pinkHouse(c) {
  const { ctx } = c
  const { u: [a, b], v: [p, q], eave, ridge } = GABLE
  longWing(c)
  gableEnd(c)
  storeys(c, wall([a, LONG.v[0]], [a, p]), [3.2, 7.7, 12.4], { top: eave, narrow: 1.35, low: 1.7 })
  const yard = wall([b, p], [b, TOWER.at[1] - TOWER.r])
  storeys(c, yard, [3, 6.9, 10.8, 14.7], { top: eave, narrow: 1.35, low: 1.2 })
  yardDoor(c, yard, 10.8)
  const back = wall([b, EAST.v[1]], [a, EAST.v[1]])
  storeys(c, back, [2.6, 6, 9.4], { top: eave })
  roundTower(c)
  ctx.roof.surface = surfaceValue(ROOF.tin, 0.4)
  planRoof(ctx.roof, at, { ...LONG, eave: LONG.eave - 0.02, u: [LONG.u[0], 70], ends: [42.6, 67], colour: TIN })
  planRoof(ctx.roof, at, { u: GABLE.u, v: [p + 0.4, 15.5], eave, ridge, along: 'v', ends: [p + 0.4, 8.8], colour: TIN, over: 0.35 })
  planRoof(ctx.roof, at, { u: [60, b], v: [9.95, EAST.v[1]], eave, ridge: EAST.ridge, ends: [66, b], colour: TIN, over: 0.35 })
  lookOut(c)
  ctx.roof.surface = 0
  for (const [spot, y0, y1] of [[[44.5, 11.2], 19.8, 23.2], [[50.5, 11.2], 19.8, 23.2], [[58, 11.2], 19.8, 23.4], [[66.4, 0.2], 20, 24.3], [[66.4, 5], 20, 24.3], [[73.6, 14.4], 20.2, 23.6]]) chimney(c, wall, spot, y0, y1)
}
