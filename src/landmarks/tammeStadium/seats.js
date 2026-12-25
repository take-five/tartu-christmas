import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { face } from '../parts/building.js'
import { DECK, LOWER, RISE, STREET, EDGE, TUNNEL, UPPER, W, FOOT, STAIR_HOUSE, across, foot, rect } from './plan.js'
import { CONCRETE, DARK, PALE, STEEL } from './colours.js'
import { railing } from '../parts/railing.js'
import { steps as spread } from '../parts/span.js'

const RED = rgb('#f05a36')
const PITCH = 0.5
const up = [0, 1, 0]

/** Parts of [s0, s1] outside the aisles. */
const between = (s0, s1, gaps) => [s0, ...gaps.flat(), s1].reduce((out, v, i, all) => (i % 2 ? [...out, [all[i - 1], v]] : out), [])

/** One row of plastic seats. Far away it is a red strip. */
function row({ ctx, near }, s0, s1, d, y) {
  const n = [W.n[0], 0, W.n[1]]
  const quad = (a, b, p, q) => ctx.fabric.poly([a, b, p, q], up, RED)
  const seat = (a, b) => {
    quad(W.at(a, y + 0.42, d + 0.42), W.at(b, y + 0.42, d + 0.42), W.at(b, y + 0.38, d + 0.06), W.at(a, y + 0.38, d + 0.06))
    const m = (b - a) * 0.12
    ctx.fabric.poly([W.at(a, y + 0.38, d + 0.06), W.at(b, y + 0.38, d + 0.06), W.at(b, y + 0.7, d), W.at(b - m, y + 0.79, d - 0.01), W.at(a + m, y + 0.79, d - 0.01), W.at(a, y + 0.7, d)], n, RED)
  }
  if (!near) return seat(s0, s1)
  const count = Math.floor((s1 - s0) / PITCH)
  const step = (s1 - s0) / count
  for (let k = 0; k < count; k++) seat(s0 + k * step + 0.03, s0 + (k + 1) * step - 0.03)
}

/** Rows of seats on steps of concrete. `y` and `d` belong to the front edge of the first step. */
function steps(c, { s0, s1, d, y, rise, depth, count, foot }) {
  const { ctx } = c
  for (let k = 0; k < count; k++) {
    const [at, top] = [d - k * depth, y + k * rise]
    face(ctx.plaster, W, s0, s1, k ? top - rise : foot, top, CONCRETE, at)
    ctx.plaster.poly([W.at(s0, top, at), W.at(s1, top, at), W.at(s1, top, at - depth), W.at(s0, top, at - depth)], up, CONCRETE)
  }
}

/** The end of the steps, seen from the side. `way` is 1 for the right end. */
function side({ ctx }, s, way, points) {
  const f = across(s)
  ctx.plaster.concave(points.map(([a, y]) => f.at(a, y)), [f.n[0] * way, 0, f.n[1] * way], CONCRETE)
}
const profile = ({ d, y, rise, depth, count }) => Array.from({ length: count }, (_, k) => [[-d + k * depth, y + k * rise], [-d + (k + 1) * depth, y + k * rise]]).flat()

export function lowerSeats(c) {
  const { ctx, near, ground } = c
  const { s0, s1, aisles, first, count, depth, d } = LOWER
  const all = { d, y: first, rise: RISE, depth, count, foot: FOOT }
  const cut = Math.round((d - TUNNEL[2]) / depth)
  steps(c, { ...all, s0, s1: TUNNEL[0] })
  steps(c, { ...all, s0: TUNNEL[1], s1 })
  steps(c, { ...all, s0: TUNNEL[0], s1: TUNNEL[1], d: d - cut * depth, y: first + cut * RISE, count: count - cut })
  const back = d - count * depth
  const outline = [[-d, FOOT], ...profile(all), [-EDGE, DECK]]
  const slopeEnd = (s) => [[-STREET, foot(ground, s)], [-STREET, FOOT]]
  side(c, s0, -1, [...outline, ...slopeEnd(s0)])
  side(c, s1, 1, [...outline, ...slopeEnd(s1)])
  // The way of the players goes down between two walls and through a dark door.
  for (const [s, way] of [[TUNNEL[0], 1], [TUNNEL[1], -1]]) side(c, s, way, [[-d, FOOT], ...profile({ ...all, count: cut }), [-TUNNEL[2], FOOT]])
  face(ctx.metal, W, TUNNEL[0] + 0.4, TUNNEL[1] - 0.4, FOOT, 26.9, DARK, TUNNEL[2] + 0.03)
  for (const s of [TUNNEL[0] - 0.12, TUNNEL[1] - 0.02]) ctx.plaster.box(across(s), -d, -TUNNEL[2], first, DECK + 0.6, 0, 0.14, CONCRETE, { back: true })

  // The level place behind the seats is below the roof, and the slope to the street has snow.
  ctx.plaster.poly([[s0, back], [s1, back], [s1, EDGE], [s0, EDGE]].map(([s, e]) => W.at(s, DECK, e)), up, PALE)
  const { s1: end, front } = STAIR_HOUSE
  ctx.plaster.poly([[s1, front], [end, front], [end, EDGE], [s1, EDGE]].map(([s, e]) => W.at(s, DECK, e)), up, PALE)
  const places = spread(s0, end, 16)
  for (let k = 1; k < places.length; k++) {
    const [a, b] = [places[k - 1], places[k]]
    for (const tri of [[W.at(a, DECK, EDGE), W.at(b, DECK, EDGE), W.at(b, foot(ground, b), STREET)], [W.at(a, DECK, EDGE), W.at(b, foot(ground, b), STREET), W.at(a, foot(ground, a), STREET)]]) ctx.snow.poly(tri, up, SNOW)
  }
  face(ctx.plaster, W, s1, end, FOOT, DECK, CONCRETE, front)
  side(c, end, 1, [[-front, FOOT], [-front, DECK], [-EDGE, DECK], ...slopeEnd(end)])

  const blocks = between(s0 + 0.3, s1 - 0.3, aisles)
  for (let k = 0; k < count; k += near ? 1 : 2) {
    const [y, at] = [first + k * RISE, d - k * depth - 0.62]
    for (const [a, b] of blocks) {
      const parts = k < cut && a < TUNNEL[0] && b > TUNNEL[1] ? [[a, TUNNEL[0] - 0.2], [TUNNEL[1] + 0.2, b]] : [[a, b]]
      for (const [p, q] of parts) row(c, p, q, at, y)
    }
  }
  // Half steps make the aisles easy to climb.
  for (const [a, b] of near ? aisles : []) for (let k = 1; k < count; k++) ctx.plaster.box(W, a, b, first + (k - 1) * RISE, first + (k - 0.5) * RISE, d - k * depth, d - k * depth + 0.38, PALE)
  for (const [a, b] of blocks) {
    for (const [p, q] of a < TUNNEL[0] && b > TUNNEL[1] ? [[a, TUNNEL[0]], [TUNNEL[1], b]] : [[a, b]]) ctx.colliders.push({ ring: rect(p, q, d - 0.1, back + 0.1) })
  }
  ctx.colliders.push({ ring: rect(TUNNEL[0], TUNNEL[1], TUNNEL[2] + 0.3, back) })
  // People beside the stand do not walk into it below its floor.
  for (const [s, e0] of [[s0, d], [s1, d], [end, front]]) ctx.colliders.push({ from: across(s).at(-e0, 0).filter((_, i) => i !== 1), to: across(s).at(-STREET - 1, 0).filter((_, i) => i !== 1), r: 0.12, y1: 26.2 })

  const slope = (a) => (a < -back ? first + Math.max(0, (a + d) / depth) * RISE : DECK)
  for (const s of [s0 + 0.08, s1 - 0.08]) {
    railing(ctx, across(s), { s0: -d, s1: -EDGE, d: 0, height: slope, posts: 1.8, post: 0.025, rails: [[0.4, 0.03], [0.75, 0.03], [1.05, 0.05]], colour: STEEL, far: c.far })
  }
}

export function upperSeats(c) {
  const { ctx, near } = c
  const { s0, s1, front, back, floor, first, rise, depth, count, from, top, aisles } = UPPER
  const rows = { d: from, y: first, rise, depth, count }
  ctx.plaster.poly([[s0, front], [s1, front], [s1, from], [s0, from]].map(([s, e]) => W.at(s, floor, e)), up, PALE)
  steps(c, { ...rows, s0, s1, foot: floor })
  const last = from - count * depth
  ctx.plaster.poly([[s0, last], [s1, last], [s1, back], [s0, back]].map(([s, e]) => W.at(s, first + (count - 1) * rise, e)), up, PALE)
  // The wall to the street goes up behind the last row. Its outer face belongs to the rooms below.
  ctx.plaster.box(W, s0, s1, first + (count - 1) * rise, top, back, back + 0.15, CONCRETE)
  const outline = [[-front, DECK - 0.1], [-front, floor], [-from, floor], ...profile(rows), [-back, first + (count - 1) * rise], [-back, DECK - 0.1]]
  side(c, s0, -1, outline)
  side(c, s1, 1, outline)
  for (let k = 0; k < count; k++) for (const [a, b] of between(s0 + 2.6, s1 - 1.4, aisles)) row(c, a, b, from - k * depth - 0.62, first + k * rise)
  const rails = { posts: near ? 2 : 2.4, post: 0.025, rails: [[0.35, 0.025], [0.65, 0.025], [1.05, 0.04]], colour: STEEL, far: c.far }
  railing(ctx, W, { ...rails, s0, s1, d: front - 0.1, height: () => floor })
  railing(ctx, W, { ...rails, s0, s1, d: back + 0.1, height: () => top, top: 0.8, rails: [[0.4, 0.025], [0.8, 0.04]] })
  ctx.colliders.push({ ring: rect(s0, s1, front, back) })
}
