import { SNOW } from '../../city/building.js'
import { flag } from '../../city/townHall/flags.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { inside } from '../../geo/polygon.js'
import { columnAt, face } from '../parts/building.js'
import { roundWalls } from '../parts/church.js'
import { leftToRight } from '../parts/frames.js'
import { lettering } from '../parts/lettering.js'
import { LETTERS } from './gate.js'
import { DARK, LAMP, RED, TIN, YELLOW, brick, brickBox, brickFace, chimney, corbels } from './parts.js'
import { AXIS, FOOT, RED_HOUSE, ROUND, TOWER_Y as Y, YELLOW_HOUSE } from './plan.js'

const F = FOOT.tower
const PAPER = rgb('#d9d3a6')
const INK = rgb('#55523c')
const SHADE = rgb('#8d8864')
const WOOD = rgb('#8a5a2c')
const WHITE = rgb('#d5dade')
const windows = (xs, w, y, h, more) => xs.map((x) => ({ x, w, y, h, ...more }))
const every = (from, step, count) => Array.from({ length: count }, (_, k) => from + k * step)

/** The old picture of the brewery on the wall, as a free drawing: long houses and trees around the malt tower. */
function picture(c, w) {
  const { ctx, near } = c
  const [X0, X1, Y0, Y1] = [2.9, 14.7, 24.1, 29.7]
  const put = (d, colour) => (...points) => ctx.paint.concave(points.map(([s, y]) => w.at(X0 + s, Y0 + y, d)), [w.n[0], 0, w.n[1]], colour)
  const block = (d, colour, s0, s1, y0, y1) => put(d, colour)([s0, y0], [s1, y0], [s1, y1], [s0, y1])
  block(0.18, rgb('#cbc596'), 0, X1 - X0, 0, Y1 - Y0)
  block(0.19, SHADE, 0, X1 - X0, 0, 3.1)
  // Trees in front of the hill.
  for (let k = 0; near && k < 46; k++) {
    const [s, y, h] = [(k * 0.618 * 11.4) % 11.4 + 0.2, 0.35 + ((k * 0.381) % 1) * 2.2, 0.35 + (k % 4) * 0.12]
    put(0.2 + (k % 3) * 0.002, k % 3 ? INK : rgb('#6f6b4e'))([s - 0.16, y], [s + 0.16, y], [s + 0.1, y + h * 0.7], [s, y + h], [s - 0.1, y + h * 0.7])
  }
  const houses = [[3.4, 3.95, 2.6, 4.5], [3.95, 4.8, 2.6, 4.1], [2.7, 3.4, 2.6, 3.4], [4.8, 6.9, 2.6, 3.55], [6.9, 8, 2.5, 3.75], [8, 9.8, 2.5, 3.3], [5.6, 8.4, 1.5, 2.2], [8.4, 8.9, 1.5, 2.8], [3.1, 4.3, 0.3, 2.1], [1.5, 3, 0.3, 1.2]]
  houses.forEach(([s0, s1, y0, y1], i) => {
    block(0.21 + i * 0.002, i % 2 ? PAPER : rgb('#b9b388'), s0, s1, y0, y1)
    block(0.24, INK, s0 - 0.05, s1 + 0.05, y1, y1 + 0.07)
    for (let s = s0 + 0.12; near && s < s1 - 0.12; s += 0.24) for (let y = y0 + 0.18; y < y1 - 0.15; y += 0.33) block(0.24, INK, s, s + 0.09, y, y + 0.15)
  })
  block(0.24, INK, 3.6, 3.72, 4.57, 5.3)
  block(0.24, INK, 7.2, 7.29, 3.82, 5)
}

function yellowHouse(c) {
  const { ctx, near } = c
  const [front, yard, back, side] = YELLOW_HOUSE.map((p, i) => leftToRight(p, YELLOW_HOUSE[(i + 1) % 4]))
  const L = front.length
  const top = { panes: 'pair', light: 0.02 }
  brick(c, front, [0, L, F, Y.yellow], windows(every(1.65, 2.45, 6), 1.65, 33, 1.9, top), YELLOW)
  brick(c, side, [0, side.length, F, Y.yellow], windows(every(2.5, 2.34, 9), 1.4, 32.95, 1.95, top), YELLOW)
  const small = (y) => windows(every(1.4, 1.73, 10), 1.1, y, 1.1, { panes: 'pair' })
  brick(c, yard, [0, 18.6, F, Y.yellow], [...windows(every(1, 2.75, 6), 1.95, 32.6, 2.1, top), ...small(26.4), ...small(23.6)], YELLOW)
  brick(c, yard, [18.6, yard.length, F, Y.yellow], windows([19.95], 1.5, 18.6, 15.3, { panes: 'pair', light: 0.35 }), YELLOW)
  if (near) {
    for (let y = 19.9; y < 33.5; y += 1.55) ctx.metal.box(yard, 19.2, 20.7, y, y + 0.1, 0, 0.05, TIN)
    ctx.metal.box(yard, 21.6, 21.75, 17, Y.yellow, 0, 0.15, TIN)
    ctx.metal.box(front, 0.02, 0.17, 16.8, Y.yellow, 0, 0.15, TIN)
    ctx.metal.box(front, 0.05, L, 22, 22.08, 0, 0.12, TIN, { topColour: SNOW })
  }
  brickFace(c, back, 0, back.length, F, Y.yellow, YELLOW)

  // The roof is a little higher along its middle line.
  const m = (a, b) => a.map((v, k) => (v + b[k]) / 2)
  const [a, b, p, q] = YELLOW_HOUSE
  const up = ([x, z], y) => [x, y, z]
  const RISE = 0.45
  ctx.snow.poly([up(a, Y.yellow), up(m(a, b), Y.yellow + RISE), up(m(p, q), Y.yellow + RISE), up(q, Y.yellow)], [0, 1, 0], SNOW)
  ctx.snow.poly([up(b, Y.yellow), up(m(a, b), Y.yellow + RISE), up(m(p, q), Y.yellow + RISE), up(p, Y.yellow)], [0, 1, 0], SNOW)
  for (const w of [front, back]) {
    c.ctx.plaster.poly([w.at(0, Y.yellow), w.at(L, Y.yellow), w.at(L / 2, Y.yellow + RISE)], [w.n[0], 0, w.n[1]], YELLOW)
  }
  for (const w of [yard, side]) ctx.metal.box(w, 0, w.length, Y.yellow - 0.12, Y.yellow + 0.05, 0, 0.18, TIN, { topColour: SNOW })

  // The large picture in its wooden frame, with lamps above it.
  const [S0, S1, B, T] = [0.8, 15.9, 22.6, 30.6]
  ctx.wood.box(front, S0, S1, B, T, 0, 0.12, WOOD, { topColour: SNOW })
  for (const [s0, s1, y0, y1] of [[S0, S1, B, B + 0.35], [S0, S1, T - 0.35, T], [S0, S0 + 0.35, B + 0.35, T - 0.35], [S1 - 0.35, S1, B + 0.35, T - 0.35]]) ctx.wood.box(front, s0, s1, y0, y1, 0.12, 0.3, WOOD)
  face(ctx.paint, front, S0 + 0.35, S1 - 0.35, B + 0.35, T - 0.35, PAPER, 0.16)
  picture(c, front)
  if (near) {
    const words = [['ACTIENGESELLSCHAFT', 2], ['A. LE COQ LONDON & DORPAT', 2.9], ['PORTER UND BIERBRAUEREI', 2.6]]
    words.forEach(([text, width], k) => lettering(ctx.paint, front, text, { s: 5, y: 23.75 - k * 0.26, height: 0.15, width, d: 0.165, depth: 0.005, colour: INK, font: LETTERS, sides: false }))
    // The same words in Russian are on the right. From the gate nobody can read them.
    for (const k of [0, 1, 2]) face(ctx.paint, front, 11.4 + (k % 2) * 0.3, 14 - (k % 2) * 0.3, 23.78 - k * 0.26, 23.86 - k * 0.26, SHADE, 0.17)
  }
  for (const s of [2.8, 4.8, 6.8, 9.9, 11.9, 13.9]) {
    ctx.metal.box(front, s - 0.04, s + 0.04, 30.75, 30.8, 0, 0.9, DARK)
    ctx.glow.box(front, s - 0.16, s + 0.16, 30.62, 30.7, 0.75, 1, LAMP)
  }
  for (const s of [4, 8.4, 12.8]) c.lamp(front, s, 3, 34, 10, 29.6)
}

function redHouse(c) {
  const [yard, north, west, south] = RED_HOUSE.map((p, i) => leftToRight(p, RED_HOUSE[(i + 1) % 4]))
  const L = yard.length
  const rows = [35.1, 31.9, 27.95, 24.6, 21.2]
  const door = { x: 6.2, w: 1.6, y: 16, h: 2.9, solid: rgb('#b9a48e'), light: 0.5 }
  brick(c, yard, [0, L, F, Y.red], [...rows.flatMap((y) => windows([3.15, 6.15, 9.1], 1, y - 0.8, 1.6)), ...windows([3.15, 9.1], 1, 17.1, 1.6), door], RED)
  brickFace(c, north, 0, north.length, F, Y.red, RED)
  brickFace(c, west, 0, west.length, F, Y.red, RED)
  brickFace(c, south, 0, south.length, Y.yellow - 0.5, Y.red, RED)
  for (const w of [yard, north]) {
    corbels(c, w, 0, w.length, Y.red, RED)
    for (const [a, b] of [[0, 1.2], [w.length - 1.2, w.length]]) brickBox(c, w, a, b, F, Y.red - 0.45, c.near ? 0.2 : 0.03, RED)
    c.ctx.metal.box(w, 0, w.length, Y.red, Y.red + 0.15, -0.3, 0.32, TIN, { back: true, topColour: SNOW })
  }
  for (const s of c.near ? [4.7, 7.7] : []) c.ctx.metal.box(yard, s - 0.2, s + 0.2, 18, 18.4, 0, 0.05, DARK)
  c.ctx.snow.concave(RED_HOUSE.map(([x, z]) => [x, Y.red, z]), [0, 1, 0], SNOW)
  c.lamp(yard, 6.2, 1.6, 12, 8, 19.4)
}

function roundTower(c) {
  const { ctx, near } = c
  const { r } = ROUND
  const walls = roundWalls(AXIS, 0, 0, r, 24)
  // The walls that stand in one of the two houses are hidden up to the roofs.
  const hidden = (w) => [-0.8, 0.8].every((d) => { const [x, , z] = w.at(w.length / 2, 0, d); return inside(YELLOW_HOUSE, x, z) || inside(RED_HOUSE, x, z) })
  const facing = [[-0.48, 0.877], [-0.98, 0.2]].map((n) => walls.reduce((a, b) => (b.n[0] * n[0] + b.n[1] * n[1] > a.n[0] * n[0] + a.n[1] * n[1] ? b : a)))
  for (const w of walls) {
    const L = w.length
    const foot = hidden(w) ? Y.yellow - 0.5 : F
    brickFace(c, w, 0, L, foot, Y.cornice, RED)
    if (facing.includes(w)) {
      for (const [y, h] of [[35.6, 1.9], [28.6, 1.1], [23.8, 1.1]]) {
        face(ctx.metal, w, L / 2 - 0.3, L / 2 + 0.3, y, y + h, DARK, 0.03)
        if (near) for (const [a, b, p, q] of [[-0.04, 0.04, y, y + h], [-0.3, 0.3, y + h * 0.6, y + h * 0.6 + 0.07]]) ctx.paint.box(w, L / 2 + a, L / 2 + b, p, q, 0.03, 0.07, TIN)
      }
    }
    if (near && foot === F) for (const y of [26.1, 33.4]) brickBox(c, w, 0, L, y, y + 0.16, 0.07, RED)
    // Small bricks carry the parapet, and every wall has one tooth of it.
    for (let k = 0; near && k < 3; k++) brickBox(c, w, (k * L) / 3 + 0.12, (k * L) / 3 + 0.36, Y.cornice - 0.8, Y.cornice, 0.2, RED)
    const out = { ...w, at: (s, y, d = 0) => w.at(s, y, d + 0.32) }
    brickBox(c, w, -0.04, L + 0.04, Y.cornice, Y.parapet - 0.25, 0.3, RED)
    ctx.metal.box(w, -0.06, L + 0.06, Y.parapet - 0.25, Y.parapet, 0, 0.46, TIN, { topColour: SNOW })
    ctx.plaster.box(out, 0, L, Y.parapet, Y.gap, -0.45, 0, RED, { back: true, topColour: SNOW })
    ctx.plaster.box(out, 0.35, L - 0.35, Y.gap, Y.top, -0.45, 0, RED, { back: true, topColour: SNOW })
  }
  ctx.snow.poly(walls.map((w) => w.at(0, Y.parapet - 0.1)), [0, 1, 0], SNOW)

  const stack = roundWalls(AXIS, 0, 0, 1.28, near ? 16 : 8)
  chimney(c, stack, Y.parapet - 0.1, Y.stack, RED, [[48.95, 0.35, 0.16], [48.1, 0.2, 0.1]])
  for (const y of near ? [43.4, 44.7, 46, 47.2] : []) for (const w of stack) ctx.metal.box(w, 0, w.length, y, y + 0.07, 0, 0.03, DARK)
  crowns(c)
}

/** Two round crowns of white steel and a flag stand on the chimney. */
function crowns(c) {
  const { ctx, near } = c
  const [x, , z] = AXIS.at(0, 0)
  columnAt(ctx.metal, [x, Y.stack, z], 51.8, 0.32, WHITE, near ? 10 : 6)
  columnAt(ctx.metal, [x, 51.8, z], Y.flag, 0.06, WHITE, 6)
  for (const [r, y, count] of [[2.1, 50, near ? 30 : 12], [1, 51.65, near ? 16 : 8]]) {
    const walls = roundWalls(AXIS, 0, 0, r, count)
    ctx.metal.poly(walls.map((w) => w.at(0, y + 0.02)), [0, -1, 0], TIN)
    ctx.snow.poly(walls.map((w) => w.at(0, y + 0.3)), [0, 1, 0], SNOW)
    walls.forEach((w, k) => {
      ctx.metal.box(w, 0, w.length, y, y + 0.55, -0.04, 0, WHITE, { back: true })
      if (near) ctx.metal.box(w, 0, w.length / 2, y + 0.55, y + 0.85, -0.04, 0, WHITE, { back: true })
    })
    const lamps = Math.round(r * 12)
    for (let k = 0; k < lamps; k++) {
      const a = (k / lamps) * Math.PI * 2
      ctx.bulbs.add(x + Math.cos(a) * (r + 0.12), y + 0.4, z + Math.sin(a) * (r + 0.12), [1.7, 1.25, 0.7], 0.05)
    }
  }
  flag(ctx, (t) => [x - 0.06, Y.flag - 0.05 - t * 2, z], [-3, -2.2], [0.6, -0.8], ['#b3142c'], near ? 8 : 3)
}

export function tower(c) {
  yellowHouse(c)
  redHouse(c)
  roundTower(c)
  c.ctx.colliders.push({ ring: YELLOW_HOUSE }, { ring: RED_HOUSE }, { x: ROUND.at[0], z: ROUND.at[1], r: ROUND.r })
}
