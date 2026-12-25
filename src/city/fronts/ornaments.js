import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { ball, loft, place } from '../../landmarks/figures.js'

const SNOW = rgb('#c9d2e0')
const SEGMENTS = 5

/** The parts [s0, s1] of a line from `start` to `end` that the gaps leave. */
export function between(gaps, start, end) {
  const spans = []
  let from = start
  for (const [a, b] of [...gaps.toSorted((p, q) => p[0] - q[0]), [end, Infinity]]) {
    if (a - from > 0.05) spans.push([from, a])
    from = Math.max(from, b)
  }
  return spans
}

/** Joints between rows of large stones, as dark lines. `gapsAt(y0, y1)` gives the openings at that height. */
export function courses(ctx, wall, { from, to, step }, colour, gapsAt) {
  const [out, half] = [[wall.n[0], 0, wall.n[1]], 0.022]
  for (let y = from; y < to - 0.01; y += step) {
    for (const [s0, s1] of between(gapsAt(y - half, y + half), 0, wall.length)) {
      ctx.plaster.poly([wall.at(s0, y - half, 0.012), wall.at(s1, y - half, 0.012), wall.at(s1, y + half, 0.012), wall.at(s0, y + half, 0.012)], out, colour)
    }
  }
}

/** Painted stripes of the width `w` from the height `from` to `to`, one at each `step` between the places `s0` and `s1`. The openings stay free. */
export function stripes(ctx, wall, { s0, s1, from, to, step, w }, colour, openings) {
  const out = [wall.n[0], 0, wall.n[1]]
  for (let s = s0; s + w < s1 + 0.01; s += step) {
    const gaps = openings.filter((o) => o.s0 < s + w && o.s1 > s).map((o) => [o.y0, o.y1])
    for (const [y0, y1] of between(gaps, from, to)) ctx.plaster.poly([wall.at(s, y0, 0.012), wall.at(s + w, y0, 0.012), wall.at(s + w, y1, 0.012), wall.at(s, y1, 0.012)], out, colour)
  }
}

/** Slats of the height `h` in front of the wall and its windows. Only their faces are drawn. */
export function slats(ctx, wall, { from, to, step, h, d }, colour) {
  for (let y = from; y + h < to + 0.01; y += step) ctx.plaster.poly([wall.at(0, y, d), wall.at(wall.length, y, d), wall.at(wall.length, y + h, d), wall.at(0, y + h, d)], [wall.n[0], 0, wall.n[1]], colour)
}

/** A raised field without an opening. From afar only its front shows. */
export function panel(ctx, wall, { s, y, w, h, d = 0.04 }, colour, near) {
  // The sides of a deep panel show from afar too.
  if (near || d > 0.5) return ctx.plaster.box(wall, s - w / 2, s + w / 2, y, y + h, 0, d, colour)
  ctx.plaster.poly([wall.at(s - w / 2, y, d), wall.at(s + w / 2, y, d), wall.at(s + w / 2, y + h, d), wall.at(s - w / 2, y + h, d)], [wall.n[0], 0, wall.n[1]], colour)
}

/** A flat pilaster, or a round column that stands half in front of the wall. */
export function pilaster(ctx, wall, { s, w, y0, y1, d, round }, colour, capital, near) {
  const { r, n, at } = wall
  if (!near) {
    const [out, foot, reach] = [[n[0], 0, n[1]], y1 - Math.max(0.3, w * 0.45), d + (round ? w / 2 : 0)]
    for (const [a, b, c] of [[y0, foot, colour], [foot, y1, capital]]) ctx.plaster.poly([at(s - w / 2, a, reach), at(s + w / 2, a, reach), at(s + w / 2, b, reach), at(s - w / 2, b, reach)], out, c)
    for (const [e, side] of [[s - w / 2, -1], [s + w / 2, 1]]) ctx.plaster.poly([at(e, y0, 0), at(e, y0, reach), at(e, y1, reach), at(e, y1, 0)], [r[0] * side, 0, r[1] * side], colour)
    return
  }
  if (!round) ctx.plaster.box(wall, s - w / 2, s + w / 2, y0, y1 - 0.02, 0, d, colour)
  else {
    const p = (a, y) => at(s + (Math.cos(a) * w) / 2, y, d + (Math.sin(a) * w) / 2)
    for (let k = 0; k < SEGMENTS; k++) {
      const [a, b, m] = [k, k + 1, k + 0.5].map((v) => (v / SEGMENTS) * Math.PI)
      ctx.plaster.poly([p(a, y0), p(b, y0), p(b, y1), p(a, y1)], [r[0] * Math.cos(m) + n[0] * Math.sin(m), 0, r[1] * Math.cos(m) + n[1] * Math.sin(m)], colour)
    }
  }
  const reach = d + (round ? w / 2 : 0)
  ctx.plaster.box(wall, s - w / 2 - 0.06, s + w / 2 + 0.06, y1 - Math.max(0.3, w * 0.45), y1, 0, reach + 0.06, capital)
  ctx.plaster.box(wall, s - w / 2 - 0.05, s + w / 2 + 0.05, y0, y0 + 0.3, 0, reach + 0.05, colour)
}

/** A stone figure on a bracket. `y` is the height of its feet. */
export function statue(ctx, wall, { s, y, h }, colour, near) {
  const k = h / 1.8
  ctx.plaster.box(wall, s - 0.4, s + 0.4, y - 0.18, y, 0, 0.75, colour)
  ctx.plaster.box(wall, s - 0.25, s + 0.25, y - 0.7, y - 0.18, 0, 0.45, colour)
  if (!near) return void ctx.plaster.box(wall, s - 0.24 * k, s + 0.24 * k, y, y + h, 0.2, 0.55, colour)
  const m = place(...wall.at(s, y, 0.4), Math.atan2(wall.n[0], wall.n[1]), k)
  const body = [[0, 0, 0, 0.3, 0.2], [0, 0.75, 0, 0.26, 0.18], [0, 1.05, 0, 0.2, 0.14], [0, 1.38, 0, 0.3, 0.17], [0, 1.52, 0, 0.08, 0.08]]
  loft(ctx.plaster, m, body, colour, { segments: 8, fold: 0.05 })
  for (const side of [-1, 1]) loft(ctx.plaster, m.clone().multiply(new THREE.Matrix4().makeTranslation(side * 0.32, 0, 0.04)), [[0, 0.85, 0.08, 0.07, 0.07], [0, 1.42, 0, 0.09, 0.09]], colour, { segments: 5 })
  ball(ctx.plaster, m, [0, 1.66, 0.01, 0.13], colour, 7)
  ctx.snow.box(wall, s - 0.38, s + 0.38, y, y + 0.05, 0, 0.73, SNOW)
}
