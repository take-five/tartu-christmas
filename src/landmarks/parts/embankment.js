import { rgb, wallFrame } from '../../geo/MeshBuilder.js'
import { SNOW } from '../../city/building.js'
import { WATER, bar, lerp, steps as spread, sweep } from './span.js'
import { blockLine, railing } from './railing.js'
import { face, pane } from './building.js'

const CONCRETE = rgb('#8b8a84')
const STAINED = rgb('#57574f')
const CAP = rgb('#a09e97')
const BLACK = rgb('#22262c')
const PIPE = rgb('#b9bdbf')
const HULL = rgb('#e2e1dc')
const NAVY = rgb('#25394f')
const TIMBER = rgb('#6d5a48')
const PINK = rgb('#d99aa8')

/** Frame from a to b. A person who stands on the bank and faces the water has d in front. */
function frameTo(a, b, water) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const r = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  const n = water === 'left' ? [r[1], -r[0]] : [-r[1], r[0]]
  return { ...wallFrame(a, r, n), length }
}

/**
 * Quay wall with a cap and a railing along a line of [x, z] points.
 * `side` tells on which side of the line the water is, seen along the line.
 * `ground(x, z)` is the bank. `gaps` are [from, to] distances along the line without railing.
 */
export function quay(ctx, line, { ground, side = 'left', water = WATER, gaps = [], rail = true, far = false }) {
  let start = 0
  for (let i = 0; i + 1 < line.length; i++) {
    const frame = frameTo(line[i], line[i + 1], side)
    const { length } = frame
    const [a, b] = [ground(...line[i]), ground(...line[i + 1])]
    const top = (s) => lerp(a, b, s / length)
    const strip = (from, to, colour, d) => ctx.plaster.poly([frame.at(0, from(0), d), frame.at(length, from(length), d), frame.at(length, to(length), d), frame.at(0, to(0), d)], [frame.n[0], 0, frame.n[1]], colour)
    // The wall is dark up to the usual spring water level.
    strip(() => water - 1, () => water + 0.7, STAINED, 0)
    strip(() => water + 0.7, top, CONCRETE, 0)
    const cap = [[0, a + 0.12], [length, b + 0.12]]
    sweep(ctx.plaster, frame, cap, { below: 0.3, d0: -0.45, d1: 0.1, colour: CAP })
    sweep(ctx.snow, frame, cap, { above: 0.07, d0: -0.4, d1: 0.04, colour: SNOW })
    if (!far) for (let s = 3; s < length; s += 3) ctx.plaster.box(frame, s - 0.03, s + 0.03, water, top(s) - 0.2, 0, 0.012, STAINED)
    if (rail) for (const [s0, s1] of runs(length, gaps.map((g) => g.map((v) => v - start)))) {
      railing(ctx, frame, { s0, s1, d: -0.15, height: (s) => top(s) + 0.12, rails: [[0.12, 0.05], [1.05, 0.06]], bars: 0.13, colour: BLACK, far })
      blockLine(ctx, frame, s0, s1, -0.15, 0.35)
    }
    start += length
  }
}

/** The parts of 0..length that are outside the gaps. */
export function runs(length, gaps) {
  let from = 0
  const out = []
  for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) {
    if (a - from > 0.5) out.push([from, Math.min(a, length)])
    from = Math.max(from, b)
    if (from >= length) return out
  }
  if (length - from > 0.5) out.push([from, length])
  return out
}

/** Stairs from the bank at `from` down towards `to`, with a sloped wall and a pipe railing. */
export function waterSteps(ctx, from, to, { top, water = WATER, width = 1.8, far = false }) {
  const [length, drop] = [Math.hypot(to[0] - from[0], to[1] - from[1]), top - water - 0.15]
  const dir = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
  const frame = { ...wallFrame(from, dir, [-dir[1], dir[0]]), length }
  const count = far ? 4 : Math.max(3, Math.round(drop / 0.16))
  const [run, half] = [length / count, width / 2]
  for (let k = 0; k < count; k++) {
    const y = top - (drop * k) / count
    ctx.plaster.box(frame, k * run, (k + 1) * run, water - 0.6, y, -half, half, CONCRETE, { back: true })
    ctx.snow.box(frame, k * run + 0.04, (k + 1) * run - 0.02, y, y + 0.05, -half + 0.1, half - 0.1, SNOW)
  }
  const slope = [[0, top + 0.35], [length, top - drop + 0.35]]
  for (const side of [-1, 1]) {
    const [d0, d1] = side < 0 ? [-half - 0.4, -half] : [half, half + 0.4]
    ctx.plaster.poly([frame.at(0, water - 0.6, d1), frame.at(length, water - 0.6, d1), frame.at(length, slope[1][1], d1), frame.at(0, slope[0][1], d1)], [frame.n[0], 0, frame.n[1]], CONCRETE)
    ctx.plaster.poly([frame.at(0, water - 0.6, d0), frame.at(length, water - 0.6, d0), frame.at(length, slope[1][1], d0), frame.at(0, slope[0][1], d0)], [-frame.n[0], 0, -frame.n[1]], CONCRETE)
    sweep(ctx.plaster, frame, slope, { below: 0.12, d0, d1, colour: CAP })
    sweep(ctx.snow, frame, slope, { above: 0.05, d0: d0 + 0.04, d1: d1 - 0.04, colour: SNOW })
    blockLine(ctx, frame, 0, length, (d0 + d1) / 2, 0.3)
  }
  ctx.plaster.box(frame, length - 0.02, length, water - 0.6, slope[1][1], -half - 0.4, half + 0.4, CONCRETE)
  const d = half + 0.2
  bar(ctx.metal, frame.at(0, top + 1.25, d), frame.at(length, top - drop + 1.25, d), 0.035, PIPE)
  for (const t of spread(0, 1, 3)) bar(ctx.metal, frame.at(length * t, top - drop * t + 0.3, d), frame.at(length * t, top - drop * t + 1.25, d), 0.03, PIPE)
  return { frame, height: (s) => top - (drop * Math.min(count - 1, Math.max(0, Math.floor(s / run)))) / count }
}

/** Hull with a pointed bow, from the outline at the deck to a narrower one at the water. */
function hull(ctx, frame, length, half, y0, y1, colour) {
  const shape = (k, inset) => [[0, -half * inset], [length * 0.72, -half * inset], [length * (0.9 + 0.1 * inset), 0], [length * 0.72, half * inset], [0, half * inset]].map(([s, d]) => frame.at(s, k, d))
  const [low, high] = [shape(y0, 0.78), shape(y1, 1)]
  high.forEach((p, i) => {
    const j = (i + 1) % high.length
    const [dx, dz] = [high[j][0] - p[0], high[j][2] - p[2]]
    const l = Math.hypot(dx, dz)
    const m = [(p[0] + high[j][0]) / 2 - frame.at(length * 0.4, 0, 0)[0], (p[2] + high[j][2]) / 2 - frame.at(length * 0.4, 0, 0)[2]]
    const flip = m[0] * dz - m[1] * dx < 0 ? -1 : 1
    ctx.paint.poly([low[i], low[j], high[j], p], [(dz / l) * flip, 0, (-dx / l) * flip], colour)
  })
  ctx.snow.poly(high, [0, 1, 0], SNOW)
}

/** River boat, moored for the winter. `at` is the stern and `heading` the direction in radians. */
export function riverBoat(ctx, at, heading, { water = WATER, length = 19, far = false }) {
  const r = [Math.cos(heading), Math.sin(heading)]
  const frame = wallFrame(at, r, [-r[1], r[0]])
  const half = 2.1
  const deck = water + 0.95
  hull(ctx, frame, length, half, water - 0.3, deck, HULL)
  hull(ctx, frame, length + 0.06, half + 0.06, deck - 0.3, deck - 0.12, NAVY)
  cabin(1.4, length * 0.66, half - 0.4, deck, deck + 1.95, 1.35, 0.05)
  cabin(length * 0.46, length * 0.62, half - 0.75, deck + 2.05, deck + 3.6, 1.1, 0.012)
  ctx.bulbs.line([frame.at(0.3, deck + 1, 0), frame.at(length * 0.54, deck + 4.3, 0), frame.at(length - 0.4, deck + 0.7, 0)], 0.4, [3.2, 2, 0.9], 0.04, 0.2)
  ctx.field.add(...frame.at(length * 0.35, deck + 1.6, half + 1.4), '#ffc988', 5, 8)
  ctx.field.add(...frame.at(length * 0.35, deck + 1.6, -half - 1.4), '#ffc988', 5, 8)

  function cabin(s0, s1, w, y0, y1, bay, level) {
    for (const side of [-1, 1]) {
      const wall = { ...wallFrame([frame.at(0, 0, w * side)[0], frame.at(0, 0, w * side)[2]], r, [frame.n[0] * side, frame.n[1] * side]) }
      face(ctx.paint, wall, s0, s1, y0, y1, HULL)
      for (let s = s0 + 0.2; s + bay < s1; s += bay) pane(ctx, wall, s, s + bay - 0.16, y0 + 0.85, y1 - 0.25, 0.4, level * 6, 0.02)
    }
    for (const [s, k] of [[s0, -1], [s1, 1]]) ctx.paint.poly([frame.at(s, y0, -w), frame.at(s, y0, w), frame.at(s, y1, w), frame.at(s, y1, -w)], [r[0] * k, 0, r[1] * k], HULL)
    ctx.paint.box(frame, s0 - 0.2, s1 + 0.2, y1, y1 + 0.09, -w - 0.15, w + 0.15, NAVY, { back: true })
    if (!far) ctx.snow.box(frame, s0 - 0.15, s1 + 0.15, y1 + 0.09, y1 + 0.2, -w - 0.1, w + 0.1, SNOW, { back: true })
  }
}

/** Floating landing stage with mooring posts. */
export function pontoon(ctx, from, to, { water = WATER, width = 2.6, far = false }) {
  const frame = frameTo(from, to, 'left')
  const L = frame.length
  const half = width / 2
  ctx.plaster.box(frame, 0, L, water - 0.3, water + 0.42, -half, half, STAINED, { back: true })
  ctx.wood.box(frame, -0.05, L + 0.05, water + 0.42, water + 0.52, -half - 0.05, half + 0.05, TIMBER, { back: true })
  ctx.snow.box(frame, 0.1, L - 0.1, water + 0.52, water + 0.6, -half + 0.1, half - 0.1, SNOW, { back: true })
  for (const s of spread(0.5, L - 0.5, Math.max(1, Math.round(L / 6)))) {
    bar(ctx.metal, frame.at(s, water - 1, -half - 0.2), frame.at(s, water + 2.3, -half - 0.2), 0.11, BLACK)
    if (!far) ctx.metal.box(frame, s - 0.2, s + 0.2, water + 0.52, water + 0.8, half - 0.35, half - 0.2, BLACK, { back: true })
  }
}

/** Two-storey floating cafe with a pink gable, open decks at the front and string lights. */
export function cafeBoat(ctx, at, heading, { water = WATER, far = false }) {
  const r = [Math.cos(heading), Math.sin(heading)]
  const frame = wallFrame(at, r, [-r[1], r[0]])
  const [L, half, deck, upper, eave, ridge] = [16, 3.6, water + 0.8, water + 3.7, water + 6.1, water + 7.4]
  const white = HULL
  ctx.paint.box(frame, -3.4, L, water - 0.4, deck, -half, half, BLACK, { back: true })
  ctx.snow.box(frame, -3.3, 0, deck, deck + 0.12, -half + 0.1, half - 0.1, SNOW)
  ctx.paint.box(frame, -1.8, L, upper - 0.2, upper, -half, half, white, { back: true })
  const side = (k) => wallFrame([frame.at(0, 0, half * k)[0], frame.at(0, 0, half * k)[2]], r, [frame.n[0] * k, frame.n[1] * k])
  for (const k of [-1, 1]) {
    face(ctx.paint, side(k), 0, L, deck, upper - 0.2, BLACK)
    face(ctx.paint, side(k), 0, L, upper, eave, PINK)
    for (let s = 1; s < L - 1.6; s += 2.4) for (const y of [deck + 0.8, upper + 0.7]) pane(ctx, side(k), s, s + 1.6, y, y + 1.2, 0.02 + (s % 5) / 30, s % 3 < 1.6 ? 0.6 : 0.012, 0.03)
    const slope = [frame.n[0] * k * 0.34, 0.94, frame.n[1] * k * 0.34]
    ctx.snow.poly([frame.at(-0.6, eave - 0.1, (half + 0.35) * k), frame.at(L + 0.3, eave - 0.1, (half + 0.35) * k), frame.at(L + 0.3, ridge, 0), frame.at(-0.6, ridge, 0)], slope, SNOW)
  }
  for (const [s, k] of [[0, -1], [L, 1]]) {
    const out = [r[0] * k, 0, r[1] * k]
    ctx.paint.poly([frame.at(s, upper, -half), frame.at(s, upper, half), frame.at(s, eave, half), frame.at(s, ridge, 0), frame.at(s, eave, -half)], out, PINK)
    ctx.paint.poly([frame.at(s, deck, -half), frame.at(s, deck, half), frame.at(s, upper - 0.2, half), frame.at(s, upper - 0.2, -half)], out, BLACK)
    const gable = wallFrame([frame.at(s, 0, half * k)[0], frame.at(s, 0, half * k)[2]], [-frame.n[0] * k, -frame.n[1] * k], [r[0] * k, r[1] * k])
    for (const y of [deck + 0.3, upper + 0.3]) for (let q = 0; q < 4; q++) pane(ctx, gable, 1.2 + q * 1.25, 2.3 + q * 1.25, y, y + 1.7, 0.02 + q * 0.09, 0.65, 0.03)
  }
  if (!far) for (const [s, y] of [[-3.3, deck], [-1.7, upper]]) for (const h of [0.35, 0.7, 1.05]) bar(ctx.paint, frame.at(s, y + h, -half), frame.at(s, y + h, half), 0.04, white)
  for (const d of [-half, half]) for (const s of [-1.7, 0]) bar(ctx.paint, frame.at(s, deck, d), frame.at(s, eave - 0.1, d), 0.07, white)
  ctx.bulbs.line([frame.at(-0.6, eave, -half - 0.35), frame.at(-0.6, ridge + 0.1, 0), frame.at(-0.6, eave, half + 0.35)], 0.25, [3.4, 2.1, 0.9], 0.04)
  ctx.field.add(...frame.at(-2.2, upper + 1.6, 0), '#ffc27a', 9, 10)
  ctx.field.add(...frame.at(-3, deck + 1.8, 0), '#ffc27a', 9, 9)
}
