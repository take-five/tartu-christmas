import { SNOW } from '../../city/building.js'
import { columnAt, face, joined, roomLights } from '../parts/building.js'
import { glass, leftToRight } from '../parts/frames.js'
import { lettering } from '../parts/lettering.js'
import { bar, steps, sweep } from '../parts/span.js'
import { CONCRETE, DARK, GLULAM, PANEL, POST, STEEL, UNDER, WHITE } from './colours.js'
import { BEAMS, BOX, CLUB, DECK, ROOF, STAIR_HOUSE, UPPER, W, across, rect, spot } from './plan.js'

/** The four walls of a house: to the pitch, to the right, to the street and to the left. Each counts from its left end. */
const wallsOf = ({ s0, s1, front, back }) => [[[s0, front], [s1, front]], [[s1, front], [s1, back]], [[s1, back], [s0, back]], [[s0, back], [s0, front]]].map((pair) => leftToRight(...pair.map((p) => spot(...p))))

/** A band of windows with a white frame. `shares` are the widths of the panes. */
function band(c, w, s0, s1, y0, y1, count, lit) {
  const step = (s1 - s0) / count
  const rooms = roomLights(count, { random: c.random, lit, levels: [0.3, 0.8], run: 4, behind: 'office' })
  for (const [room, from, to] of joined(rooms)) glass(c.ctx, w, s0 + from * step, s0 + to * step, y0, y1, room.seed, room.level, 0.03)
  if (!c.near) return
  for (const y of [y0, y1 - 0.08]) c.ctx.paint.box(w, s0, s1, y, y + 0.08, 0, 0.09, WHITE)
  for (let k = 0; k <= count; k++) c.ctx.paint.box(w, s0 + k * step - 0.035, s0 + k * step + 0.035, y0 + 0.08, y1 - 0.08, 0.02, 0.09, WHITE)
}

/** The dark house for the press, which stands on the club rooms and on two pillars. */
export function pressBox(c) {
  const { ctx, near } = c
  const { y0, y1, s0, s1, front, back } = BOX
  const walls = wallsOf(BOX)
  for (const w of walls) {
    face(ctx.paint, w, 0, w.length, y0, y1, PANEL)
    // Joints between the panels.
    for (let s = 1.35; near && s < w.length - 0.3; s += 1.35) for (const [a, b] of w === walls[0] ? [[y0, 31.5], [33.6, y1]] : [[y0, y1]]) face(ctx.metal, w, s - 0.01, s + 0.01, a, b, DARK, 0.006)
  }
  for (const [y, n, builder, colour] of [[y1, 1, ctx.snow, SNOW], [y0, -1, ctx.paint, DARK]]) builder.poly([[s0, front], [s1, front], [s1, back], [s0, back]].map(([s, d]) => W.at(s, y, d)), [0, n, 0], colour)
  band(c, walls[0], 0.2, walls[0].length - 0.1, 31.6, 33.5, 15, 0.45)
  band(c, walls[1], 0.1, 1.3, 31.6, 33.5, 1, 0.5)
  lettering(ctx.paint, walls[2], 'TAMME STAADION', { s: walls[2].length - 14.2, y: 30.55, height: 0.62, width: 6.2, weight: 0.13, d: 0.02, depth: 0.05, colour: WHITE, sides: near })

  const club = wallsOf(CLUB)
  for (const w of club) face(ctx.paint, w, 0, w.length, DECK - 0.1, y0, PANEL)
  band(c, club[0], 0.8, 17.6, 28.65, 29.8, 10, 0.4)
  band(c, club[2], 3, 13, 27.9, 29.7, 6, 0.4)
  for (const d of [-8.6, -15]) columnAt(ctx.plaster, W.at(27.4, DECK - 0.1, d), y0, 0.3, CONCRETE, near ? 12 : 5)
  ctx.colliders.push({ ring: rect(CLUB.s0, CLUB.s1, CLUB.front, CLUB.back) }, ...[-8.6, -15].map((d) => ({ x: spot(27.4, d)[0], z: spot(27.4, d)[1], r: 0.35 })))
  c.lamp(24, -12, 14, 9, 29.6)
  c.lamp(12, -17.2, 14, 9, 30.4)
}

/** The rooms below the upper seats, with their walls to the pitch and to the street. */
export function lowerRooms(c) {
  const { ctx, near } = c
  const [front, , back] = wallsOf(UPPER)
  face(ctx.plaster, front, 0, front.length, DECK - 0.1, UPPER.floor, CONCRETE)
  for (const [s0, s1] of [[54.5, 60], [81.4, 87.1]]) band(c, front, s0 - UPPER.s0, s1 - UPPER.s0, 28.5, 29.4, 4, 0.5)
  face(ctx.plaster, back, 0, back.length, DECK - 0.1, UPPER.top, CONCRETE)
  const at = (s) => UPPER.s1 - s
  for (const [s, w, count] of [[56.8, 3.6, 3], [77.5, 5.4, 5], [85.5, 5.4, 5]]) band(c, back, at(s) - w / 2, at(s) + w / 2, 28.9, 31.6, count, 0.5)
  face(ctx.metal, back, at(67.7) - 1.5, at(67.7) + 1.5, DECK, 30.4, DARK, 0.02)
  face(ctx.metal, back, at(52.9) - 0.6, at(52.9) + 0.6, 30, 31.6, DARK, 0.02)
  // Level joints of the concrete.
  for (const y of near ? [29.9, 31.9] : []) face(ctx.plaster, back, 0, back.length, y - 0.012, y + 0.012, DARK, 0.004)
  c.lamp(67.7, -16.4, 14, 9, 31)
  c.lamp(58, -7.4, 12, 9, 30)
  c.lamp(84, -7.4, 12, 9, 30)
}

/** The house of concrete for the stairs, open below, at the right end. */
export function stairHouse(c) {
  const { ctx } = c
  const { s0, s1, front, back, y0, y1 } = STAIR_HOUSE
  const walls = wallsOf(STAIR_HOUSE)
  for (const w of walls) face(ctx.plaster, w, 0, w.length, y0, y1, CONCRETE)
  face(ctx.metal, walls[3], 3.2, 4.2, 31.2, 33.4, DARK, 0.02)
  for (const [y, n, builder, colour] of [[y1, 1, ctx.snow, SNOW], [y0, -1, ctx.plaster, CONCRETE]]) builder.poly([[s0, front], [s1, front], [s1, back], [s0, back]].map(([s, d]) => W.at(s, y, d)), [0, n, 0], colour)
  ctx.plaster.box(across(s1 - 0.3), -front, -back, DECK - 0.1, y0, 0, 0.3, CONCRETE, { back: true })
  ctx.plaster.box(W, s0, s1 - 0.3, DECK - 0.1, y0, back, back + 0.3, CONCRETE, { back: true })
  ctx.colliders.push({ ring: rect(s1 - 0.3, s1, front, back) }, { ring: rect(s0, s1, back + 0.3, back) })
}

/** Steel stairs beside the upper seats. */
export function stairs(c) {
  const { ctx, near } = c
  const [low, high] = [[47.6, DECK], [UPPER.s0 - 0.6, UPPER.floor]]
  for (const d of [-10.2, -11.6]) {
    bar(ctx.metal, W.at(...low, d), W.at(...high, d), 0.06, POST)
    bar(ctx.metal, W.at(low[0], low[1] + 1, d), W.at(high[0], high[1] + 1, d), 0.03, STEEL)
    for (const t of near ? [0, 0.33, 0.67, 1] : []) {
      const [s, y] = [low[0] + (high[0] - low[0]) * t, low[1] + (high[1] - low[1]) * t]
      bar(ctx.metal, W.at(s, y, d), W.at(s, y + 1, d), 0.02, STEEL)
    }
  }
  for (const t of steps(0.06, 1, near ? 13 : 4)) {
    const [s, y] = [low[0] + (high[0] - low[0]) * t, low[1] + (high[1] - low[1]) * t]
    ctx.metal.box(W, s - 0.13, s + 0.13, y - 0.04, y, -11.6, -10.2, POST, { back: true })
  }
  ctx.colliders.push({ ring: rect(low[0], UPPER.s0, -10.1, -11.7) })
}

/** The wooden roof: eleven beams on pillars, with smaller beams between them. */
export function roof(c) {
  const { ctx, near } = c
  const L = W.length
  const { top, under, back } = ROOF
  const corners = (y) => [[0, 0], [L, 0], [L, back], [0, back]].map(([s, d]) => W.at(s, y, d))
  ctx.snow.poly(corners(top), [0, 1, 0], SNOW)
  ctx.wood.poly(corners(under), [0, -1, 0], UNDER)
  const long = [[0, 0], [L, 0], [L, back], [0, back]].map((p, k, all) => leftToRight(spot(...p), spot(...all[(k + 1) % 4])))
  long.forEach((w, k) => {
    face(ctx.wood, w, 0, w.length, under - 0.25, top - 0.06, GLULAM)
    face(ctx.wood, { ...w, n: w.n.map((v) => -v) }, 0, w.length, under - 0.25, under, GLULAM, 0.12)
    ctx.wood.poly([w.at(0, under - 0.25, 0), w.at(w.length, under - 0.25, 0), w.at(w.length, under - 0.25, -0.12), w.at(0, under - 0.25, -0.12)], [0, -1, 0], GLULAM)
    ctx.metal.box(w, k % 2 ? 0 : -0.05, w.length + (k % 2 ? 0 : 0.05), top - 0.06, top + 0.03, -0.02, 0.05, DARK, { back: true, topColour: SNOW })
  })
  for (const s of BEAMS) {
    const frame = across(s)
    const path = [[0.3, under], [9.8, under], [18, under]]
    sweep(ctx.wood, frame, path, { below: (i) => [0.75, 1.45, 1.05][i], d0: -0.11, d1: 0.11, colour: GLULAM })
    ctx.plaster.box(W, s - 0.25, s + 0.25, DECK - 0.1, under - 1.4, -10.2, -9.4, CONCRETE, { back: true })
    columnAt(ctx.metal, W.at(s, DECK - 0.5, -17), under - 1.05, 0.13, POST, near ? 10 : 4)
    ctx.colliders.push({ ring: rect(s - 0.25, s + 0.25, -9.4, -10.2) }, { x: spot(s, -17)[0], z: spot(s, -17)[1], r: 0.18 })
  }
  for (let d = -1.6; near && d > -17.8; d -= 1.6) for (let k = 1; k < BEAMS.length; k++) sweep(ctx.wood, W, [[BEAMS[k - 1] + 0.11, under], [BEAMS[k] - 0.11, under]], { below: 0.32, d0: d - 0.05, d1: d + 0.05, colour: UNDER, caps: false })
  bar(ctx.metal, W.at(BEAMS[0], under - 1.2, -17), W.at(BEAMS.at(-1), under - 1.2, -17), 0.05, STEEL)
  for (const s of [9.5, 27.6, 45.7, 63.8, 81.9]) {
    ctx.glow.box(W, s + 4.3, s + 4.7, under - 0.36, under - 0.33, -5.1, -4.9, [2, 1.7, 1.2], { back: true })
    // The light starts below the lamp, because it would also shine through the roof onto the snow.
    c.lamp(s + 4.5, -4.6, 36, 15, 33.6)
  }
}
