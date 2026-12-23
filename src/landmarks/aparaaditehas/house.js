import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { face, pane } from '../parts/building.js'
import { lettering } from '../parts/lettering.js'
import { disc } from '../parts/shapes.js'
import { BASE, BRICK, BULB, F, FOOT, GABLES, GATE, LAMP, LIGHT_FRAME, PALE, PARTS, RED, SHOPS, TIN, YELLOW, spot, wall } from './plan.js'
import { OPEN, bands, brickFace, plastered, roofs, shops } from './walls.js'

const { u0: toRiia, u1: awayFromRiia, v0: toKastani, v1: awayFromKastani } = wall
const [G0, G1] = GATE.u

/** Tall brick house on Riia street with a band of windows on each floor. */
function riia(ctx, random, far) {
  const [, U1, , V1, top] = PARTS.riia
  const rows = [[24.4, 2], [28.9, 2], [33.4, 2.2]]
  const options = { y0: SHOPS, y1: top, rows, random, far }
  shops(ctx, toRiia(0), { s0: 0, s1: V1, random, far, bay: 4.4, signs: [[9, 'APARAADITEHAS', 0.5]] })
  bands(ctx, toRiia(0), { ...options, s0: 0, s1: V1 })
  shops(ctx, toKastani(0), { s0: 0, s1: U1, random, far, bay: 4.4 })
  bands(ctx, toKastani(0), { ...options, s0: 0, s1: U1 })
  bands(ctx, awayFromKastani(V1), { ...options, y0: FOOT, s0: 0, s1: U1, rows: rows.slice(1) })
  // The part that looks into the yard, with white frames and coolers below the windows.
  shops(ctx, awayFromRiia(U1), { s0: 18, s1: 36.5, random, far, signs: [[31.5, 'VIVARIUM', 0.45], [22, 'BIBLIOTEEK', 0.4]] })
  bands(ctx, awayFromRiia(U1), { ...options, s0: 18, s1: 36.5, coolers: true, lit: 0.55 })
  const rest = [[0, 18], [36.5, V1]]
  for (const [a, b] of rest) brickFace(ctx, awayFromRiia(U1), a, b, a ? 23 : 33.8, top)
  const [a0, a1, b0, b1, y] = PARTS.attic
  for (const w of [toRiia(a0), awayFromRiia(a1)]) face(ctx.metal, w, b0, b1, top, y, TIN)
  for (const w of [toKastani(b0), awayFromKastani(b1)]) face(ctx.metal, w, a0, a1, top, y, TIN)
}

/** Brick towers in the corners of the yard, with small windows near the top. */
function towers(ctx, far) {
  for (const [u0, u1, v0, v1, y] of [PARTS.stairs, PARTS.lift, PARTS.corner]) {
    for (const [w, a, b] of [[toRiia(u0), v0, v1], [awayFromRiia(u1), v0, v1], [toKastani(v0), u0, u1], [awayFromKastani(v1), u0, u1]]) {
      brickFace(ctx, w, a, b, FOOT, y)
      const count = Math.floor((b - a) / 1.6)
      for (let k = 0; k < count; k++) {
        const s = a + ((b - a) * (k + 0.5)) / count
        pane(ctx, w, s - 0.45, s + 0.45, y - 1.9, y - 0.8, OPEN, k % 2 ? 0.25 : 0.02, 0.03)
      }
    }
  }
  if (far) return
  // Two shining air ducts go up beside the tower in the corner.
  for (const u of [26.4, 27.4]) ctx.metal.box(awayFromKastani(18), u - 0.25, u + 0.25, 24, 39, 0.1, 0.6, LIGHT_FRAME)
}

const BLINDS = ['#b98a24', '#b3561f', '#77803a', '#9c2f28', '#c1a86a'].map(rgb)

function studio(ctx, random, far) {
  const [, u1, , v1, top] = PARTS.studio
  const yard = awayFromKastani(v1)
  bands(ctx, yard, { s0: 25.9, s1: u1, y0: FOOT, y1: 33.4, rows: [[24.6, 2.1], [29.4, 2.1]], random, lit: 0.7, coolers: true, frame: TIN, far })
  // Blinds of many colours hang behind the second row, and green light comes from the studio in the tin top floor.
  BLINDS.forEach((colour, k) => face(ctx.glow, yard, 31 + k * 1.4, 32.3 + k * 1.4, 29.5, 31.4, colour.map((v) => v * 0.45), 0.05))
  face(ctx.metal, yard, 25.9, u1, 33.4, top, TIN)
  for (const s of [28, 32.4]) {
    face(ctx.glow, yard, s, s + 3.6, 34.2, 36.6, [0.24, 0.62, 0.36], 0.05)
    if (!far) for (const k of [0, 1.2, 2.4, 3.6]) ctx.metal.box(yard, s + k - 0.05, s + k + 0.05, 34.2, 36.6, 0.05, 0.12, TIN)
  }
  for (const s of [28.4, 31, 33.6]) face(ctx.paint, yard, s, s + 1.7, 19.6, 22.2, rgb('#7b2f28'), 0.03)
  face(ctx.plaster, awayFromRiia(u1), 5.7, v1, 36.4, top, PALE)
  face(ctx.plaster, toKastani(5.7), 19.4, u1, 33.8, top, PALE)
}

/** Front to Kastani street, with the way into the yard at its end. */
function street(ctx, random, far) {
  const [u0, u1, v0, , top] = PARTS.street
  const front = toKastani(v0)
  shops(ctx, front, { s0: u0, s1: G0, random, far, bay: 4 })
  bands(ctx, front, { s0: u0, s1: G0, y0: SHOPS, y1: top, rows: [[24.6, 1.9], [29, 1.9]], colour: BRICK, random, far })
  brickFace(ctx, front, G0, u1, GATE.top, top)
  for (const y of [26, 29.6]) pane(ctx, front, G0 + 1.3, u1 - 1.2, y, y + 1.8, OPEN, 0.02, 0.03)
  brickFace(ctx, toRiia(u0), v0, 0, FOOT, top)
  lettering(ctx.glow, front, 'APARAADITEHAS', { s: 46.6, y: 23.45, height: 0.75, width: 7.4, weight: 0.17, d: 0.05, depth: 0.05, colour: [1.5, 1.2, 0.75], sides: false })
  ctx.field.add(...front.at(47, 23.4, 1.6), LAMP, 12, 8)
}

/** Middle part of the house on the west side of the yard, with the painted stair tower. */
function middle(ctx, random, far) {
  const [u0, u1, v0, v1, top] = PARTS.middle
  const yard = awayFromKastani(v1)
  const [m0, m1, , mv, my] = PARTS.mural
  plastered(ctx, yard, { s0: u0, s1: m0, y0: SHOPS, y1: top, floors: 4, random, far, bay: 2.4, width: 1.3 })
  face(ctx.plaster, yard, u0, m0, FOOT, SHOPS, rgb('#3a3c3f'))
  plastered(ctx, yard, { s0: m1, s1: u1, y0: GATE.top, y1: top, floors: 4, random, far, bay: 2.7 })
  face(ctx.plaster, yard, m1, G0, FOOT, GATE.top, YELLOW)
  face(ctx.plaster, toKastani(v0), u0, u1, 33.8, top, PALE)
  const side = awayFromRiia(u1)
  face(ctx.plaster, side, v0, 11.1, GABLES.kastani.eaves - 0.5, top, YELLOW)
  face(ctx.plaster, side, 11.1, v1, FOOT, SHOPS, rgb('#3a3c3f'))
  plastered(ctx, side, { s0: 11.1, s1: v1, y0: SHOPS, y1: top, floors: 4, random, far, bay: 3.2 })
  brickFace(ctx, awayFromKastani(mv), m0, m1, FOOT, my)
  for (const w of [toRiia(m0), awayFromRiia(m1)]) brickFace(ctx, w, v1, mv, FOOT, my)
  mural(ctx, awayFromKastani(mv), m0, m1, far)
  mural(ctx, awayFromRiia(m1), v1, mv, far)
  mural(ctx, toRiia(m0), v1, mv, far)
}

const PAINTS = ['#2f8a86', '#c9a32e', '#c2542b', '#5b9b3d', '#2b5f8f'].map(rgb)
/** The photo shows wavy lines in blue, yellow and green that cover the bricks. This is a free drawing in its manner. */
function mural(ctx, w, s0, s1, far) {
  const random = rng(Math.round(s0 * 10 + s1))
  const L = s1 - s0
  const ground = rgb('#1d3a40')
  face(ctx.plaster, w, s0, s1, 24, 36, ground, 0.015)
  face(ctx.plaster, w, s0, s1, FOOT, 24, rgb('#33542c'), 0.015)
  if (far) return
  for (let y = 20.6, k = 0; y < 34.5; y += 1.75, k++) {
    const colour = PAINTS[k % PAINTS.length]
    const s = s0 + L * (k % 2 ? 0.66 : 0.34)
    const r = Math.min(s - s0, s1 - s) - 0.05
    for (let q = r; q > 0.15; q -= 0.27) disc(ctx.plaster, w, { s, y: y + random.range(-0.2, 0.2), r: q, inner: q - 0.1, d: 0.03 + (k % 2) * 0.012, colour, parts: 18 })
  }
}

/** Walls, ceiling and lamps of the way through the house. */
function gate(ctx) {
  const [v0, v1] = GATE.v
  const mid = (G0 + G1) / 2
  face(ctx.plaster, awayFromRiia(G0), v0, v1, FOOT, GATE.top, PALE)
  face(ctx.plaster, toRiia(G1), v0, v1, FOOT, GATE.top, PALE)
  ctx.plaster.poly([[G0, v0], [G1, v0], [G1, v1], [G0, v1]].map(([u, v]) => F.at(u, GATE.top, v)), [0, -1, 0], PALE)
  for (const v of [1, 7, 13]) {
    ctx.bulbs.add(...F.at(mid, GATE.top - 0.1, v), BULB, 0.2)
    ctx.field.add(...F.at(mid, GATE.top - 0.8, v), LAMP, 11, 8)
  }
}

/** Wing on Kastani street below a roof with a ridge. */
function kastani(ctx, random, far) {
  const { box: [u0, u1, v0, v1], eaves } = GABLES.kastani
  const front = toKastani(v0)
  brickFace(ctx, front, u0, u1, FOOT, 22.1, BASE)
  ctx.paint.box(front, u0, u1, 22.1, 22.25, 0, 0.08, RED)
  plastered(ctx, front, { s0: u0, s1: u1, y0: 22.2, y1: eaves, floors: 3, random, far, bay: 2.95, width: 1.9, height: 2 })
  for (let k = 0; k < 11; k++) pane(ctx, front, u0 + 6.4 + k * 3.1, u0 + 8 + k * 3.1, 20.3, 21.6, OPEN, k % 4 === 1 ? 0.6 : 0.02, 0.03)
  // Door number 3 has a small roof beside the way into the yard.
  ctx.metal.box(front, 55.6, 60.4, 22.7, 22.85, 0, 1.6, TIN, { back: true })
  face(ctx.metal, front, 56, 57.6, 19.8, 22.4, [0.03, 0.03, 0.035], 0.04)
  lettering(ctx.glow, front, '3', { s: 56.8, y: 20.6, height: 1.2, weight: 0.2, d: 0.05, depth: 0.03, colour: [0.8, 0.75, 0.65], sides: false })
  ctx.field.add(...front.at(58, 22.2, 1), LAMP, 11, 8)
  const yard = awayFromKastani(v1)
  shops(ctx, yard, { s0: u0, s1: 94.6, random, far, signs: [[64, 'PENINUKI', 0.5], [80, 'ARSIS', 0.45]] })
  plastered(ctx, yard, { s0: u0, s1: 94.6, y0: SHOPS, y1: eaves, floors: 3, random, far, bay: 2.9, frame: LIGHT_FRAME })
  face(ctx.plaster, toRiia(u0), v0, 5.7, 33.8, eaves + 0.2, YELLOW)
  face(ctx.plaster, awayFromRiia(u1), v0, v1, 30.8, eaves, YELLOW)
}

function south(ctx, random, far) {
  const { box: [u0, u1, v0, v1], eaves } = GABLES.south
  const end = toKastani(v0)
  brickFace(ctx, end, u0, u1, FOOT, 22.2, BASE)
  plastered(ctx, end, { s0: u0, s1: u1, y0: 22.2, y1: eaves, floors: 2, random, far, bay: 3.8, colour: PALE })
  brickFace(ctx, toRiia(u0), v0, -1.8, FOOT, 22.2, BASE)
  plastered(ctx, toRiia(u0), { s0: v0, s1: -1.8, y0: 22.2, y1: eaves, floors: 2, random, far })
  plastered(ctx, awayFromRiia(u1), { s0: v0, s1: v1, y0: FOOT + 1.6, y1: eaves, floors: 3, random, far, lit: 0.2, bay: 3.6 })
  face(ctx.plaster, awayFromRiia(u1), v0, v1, FOOT, FOOT + 1.6, BASE)
  const yard = toRiia(u0)
  shops(ctx, yard, { s0: 11.1, s1: 40.1, random, far, signs: [[31.5, 'KOLM TILLI', 0.55], [23.5, 'ELUTUBA', 0.42], [16, 'KOGO GALERII', 0.5]] })
  plastered(ctx, yard, { s0: 11.1, s1: v1, y0: SHOPS, y1: eaves, floors: 2, random, far, lit: 0.45 })
  // The higher end house continues the wall.
  const [, e1, , ev, top] = PARTS.end
  plastered(ctx, yard, { s0: v1, s1: 40.1, y0: SHOPS, y1: top, floors: 3, random, far })
  face(ctx.plaster, yard, 40.1, ev, 29.3, top, YELLOW)
  plastered(ctx, awayFromRiia(e1), { s0: v1, s1: ev, y0: FOOT + 1, y1: top, floors: 4, random, far, lit: 0.2, bay: 3.6 })
  plastered(ctx, awayFromKastani(ev), { s0: u0, s1: e1, y0: FOOT + 1, y1: top, floors: 4, random, far, lit: 0.2, bay: 3.6 })
  face(ctx.plaster, awayFromRiia(e1), v1, ev, FOOT, FOOT + 1, BASE)
  face(ctx.plaster, awayFromKastani(ev), u0, e1, FOOT, FOOT + 1, BASE)
  face(ctx.plaster, toKastani(v1), u0, e1, eaves, top, YELLOW)
}

/** East side of the yard: a long wall with rows of windows above the black ground floor. */
function east(ctx, random, far) {
  const [g0, g1, gv, gw, gy] = PARTS.garden
  const [, h1, hv, hw, hy] = PARTS.east
  const yard = toKastani(gv)
  shops(ctx, yard, { s0: g0, s1: 91.5, random, far, signs: [[29, 'RAAMAT 451', 0.5], [42.8, 'APARAAT', 0.6], [58, 'ERINEVATE TUBADE KLUBI', 0.4], [73, 'RAAMATUD', 0.4], [85, 'KOHVIK', 0.45]] })
  plastered(ctx, yard, { s0: g0, s1: g1, y0: SHOPS, y1: gy, floors: 3, random, far, lit: 0.45 })
  plastered(ctx, yard, { s0: g1, s1: h1, y0: SHOPS, y1: hy, floors: 3, random, far, lit: 0.45 })
  face(ctx.plaster, awayFromKastani(gw), 23.3, 51.5, 23.7, gy, YELLOW)
  face(ctx.plaster, toRiia(57.3), 40.1, 54.7, gy - 0.1, hy, YELLOW)
  plastered(ctx, awayFromKastani(hw), { s0: 57.3, s1: h1, y0: FOOT, y1: hy, floors: 4, random, far, lit: 0.2, bay: 3.4 })
  face(ctx.plaster, awayFromRiia(h1), hv, hw, 29.3, hy, YELLOW)
  const [l0, l1, , lw, ly] = PARTS.link
  shops(ctx, yard, { s0: l0, s1: l1, random, far })
  face(ctx.plaster, yard, l0, l1, SHOPS, ly, YELLOW)
  face(ctx.plaster, awayFromKastani(lw), l0, l1, FOOT, ly, YELLOW)
  for (const key of ['shed', 'shed2', 'pavilion', 'hatch']) {
    const [a, b, c, d, y] = PARTS[key]
    const low = { shed: FOOT, shed2: FOOT, pavilion: 31.9, hatch: 33.2 }[key]
    const colour = key === 'pavilion' ? LIGHT_FRAME : YELLOW
    for (const [w, s, t] of [[toRiia(a), c, d], [awayFromRiia(b), c, d], [toKastani(c), a, b], [awayFromKastani(d), a, b]]) face(ctx.plaster, w, s, t, low, y, colour)
  }
  pane(ctx, toRiia(PARTS.pavilion[0]), 43.6, 49, 32.3, 34.3, OPEN, 0.6, 0.03)
  // Garden on the roof with a dark fence.
  if (!far) for (const h of [32.5, 33]) ctx.metal.box(yard, g0, PARTS.pavilion[0], h, h + 0.06, -0.25, -0.19, TIN, { back: true })
}

const ringOf = ([u0, u1, v0, v1]) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(spot)

function obstacles(ctx) {
  const [v0] = GATE.v
  const boxes = [PARTS.riia, [19.4, G0, v0, 18.1], [19.4, 23.3, 36.5, 49.5], PARTS.mural, [19.4, 57.7, 40, 54.7], [57.3, 94.6, 40.1, 54.9], PARTS.end, GABLES.kastani.box, GABLES.south.box]
  for (const box of boxes) ctx.colliders.push({ ring: ringOf(box) })
}

export function house(ctx, id, far) {
  const parts = [riia, studio, street, middle, kastani, south, east]
  parts.forEach((part, k) => part(ctx, rng(id + k), far))
  towers(ctx, far)
  gate(ctx)
  roofs(ctx, far)
  obstacles(ctx)
}
