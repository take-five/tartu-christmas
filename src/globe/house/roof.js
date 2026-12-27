import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { faceNormal } from '../../city/building.js'
import { crown } from './trims.js'

const SNOW = [0.8, 0.82, 0.92]
const CLAY = rgb('#b0603c')
const BRICKS = ['#8f4f3c', '#a35c44', '#7c4438'].map(rgb)

/** The first bulb value above this is not a lamp but smoke, see bulbs in ../look.js. */
export const [SMOKE, HALO] = [2, 3]

/** Smoke that rises from a point. The points stand in one place, and the shader moves them. */
export function smoke(ctx, [x, y, z], strength = 1) {
  for (let k = 0; k < 9; k++) ctx.bulbs.add(x + Math.sin(k * 2.4) * 0.12, y + k * 0.01, z + Math.cos(k * 2.4) * 0.12, [0.17, 0.12, 0.13].map((c) => c * strength), 0.5, SMOKE + k / 9.5)
}

/** A crooked chimney with two pots. `y` is the roof there. */
export function chimney(ctx, [x, y, z], turn, random, near) {
  const [height, wide, lean] = [random.range(2.3, 3.4), random.range(0.5, 0.68), random.range(0.25, 0.6) * (random() < 0.5 ? -1 : 1)]
  ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.5)
  const rows = near ? 7 : 3
  const [r, n] = [[Math.cos(turn), -Math.sin(turn)], [Math.sin(turn), Math.cos(turn)]]
  const at = (a, t, b) => { const s = a + lean * Math.sin(t * 2.6) * t; return [x + r[0] * s + n[0] * b, y - 1 + t * (height + 1), z + r[1] * s + n[1] * b] }
  const half = (t) => wide * (0.92 - 0.22 * t + (t > 0.86 ? 0.2 : 0))
  for (let i = 0; i < rows; i++) {
    const [t0, t1] = [i / rows, (i + 1) / rows]
    const [h0, h1] = [half(t0), half(t1)]
    const colour = random.pick(BRICKS)
    for (const [a0, b0, a1, b1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
      const [da, db] = [(a0 + a1) / 2, (b0 + b1) / 2]
      ctx.plaster.poly([at(a0 * h0, t0, b0 * h0), at(a1 * h0, t0, b1 * h0), at(a1 * h1, t1, b1 * h1), at(a0 * h1, t1, b0 * h1)], [r[0] * da + n[0] * db, 0, r[1] * da + n[1] * db], colour)
    }
  }
  const h = half(1) + 0.1
  const top = [[-h, -h], [h, -h], [h, h], [-h, h]]
  ctx.snow.poly(top.map(([a, b]) => at(a, 1.01, b)), [0, 1, 0], SNOW)
  ctx.plaster.surface = 0
  for (const a of near ? [-0.24, 0.24] : [0]) {
    const spot = at(a * 1.3, 1.08, 0)
    ctx.plaster.add(new THREE.CylinderGeometry(0.13, 0.19, 0.75, near ? 8 : 4), new THREE.Matrix4().makeTranslation(...spot), CLAY)
  }
  const [sx, sy, sz] = at(-0.3, 1.18, 0)
  smoke(ctx, [sx, sy + 0.25, sz])
}

/**
 * A large lit dormer with a steep curved roof. `high(x, z)` is the height of the roof of the house, and null is outside of it.
 * Returns false where the roof has no room for it.
 */
export function dormer(ctx, wall, s, { d, high, colours, wallColour, roofColour, roofSurface, random, near }) {
  const [half, tall, rise] = [random.range(0.78, 0.95), random.range(1.35, 1.6), random.range(1.25, 1.6)]
  const roofAt = (a, out) => { const [x, , z] = wall.at(a, 0, out); return high(x, z) }
  const foot = roofAt(s, d)
  if (foot === null || [-1, 1].some((k) => roofAt(s + k * (half + 0.4), d) === null)) return false
  const top = foot + tall
  const back = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.6, 5.2].map((k) => d - k).find((out) => (roofAt(s, out) ?? -Infinity) > top + rise * 0.55)
  if (back === undefined) return false
  const out = [wall.n[0], 0, wall.n[1]]
  ctx.plaster.surface = surfaceValue(SURFACE.plaster, 0.4)
  ctx.plaster.poly([wall.at(s - half, foot - 0.5, d), wall.at(s + half, foot - 0.5, d), wall.at(s + half, top, d), wall.at(s, top + rise, d), wall.at(s - half, top, d)], out, wallColour)
  for (const k of [-1, 1]) ctx.plaster.poly([wall.at(s + k * half, foot - 0.5, d), wall.at(s + k * half, top, d), wall.at(s + k * half, top, back), wall.at(s + k * half, foot - 0.5, back)], [wall.r[0] * k, 0, wall.r[1] * k], wallColour)
  ctx.plaster.surface = 0

  // The window, a little too large for the small wall.
  const o = { s0: s - half * 0.62, s1: s + half * 0.62, y0: foot + 0.22, y1: top + 0.05 }
  const [w, h] = [o.s1 - o.s0, o.y1 - o.y0]
  ctx.window.poly([[o.s0, o.y0], [o.s1, o.y0], [o.s1, o.y1], [o.s0, o.y1]].map(([a, y]) => wall.at(a, y, d + 0.03)), out, [1, 1, 1], [[1, 0], [0, 0], [0, 1], [1, 1]], [w, h, random(), 1])
  const bar = (a, b, y0, y1, thick = 0.1) => ctx.paint.box(wall, a, b, y0, y1, d + 0.02, d + thick, colours.pale)
  if (near) {
    bar(o.s0 - 0.12, o.s0, o.y0 - 0.12, o.y1 + 0.08); bar(o.s1, o.s1 + 0.12, o.y0 - 0.12, o.y1 + 0.08)
    bar(s - 0.03, s + 0.03, o.y0, o.y1, 0.07); bar(o.s0, o.s1, o.y0 + h * 0.62, o.y0 + h * 0.62 + 0.05, 0.07)
    bar(o.s0 - 0.2, o.s1 + 0.2, o.y0 - 0.14, o.y0, 0.24)
    ctx.snow.box(wall, o.s0 - 0.18, o.s1 + 0.18, o.y0, o.y0 + 0.06, d + 0.03, d + 0.22, SNOW)
    crown(ctx, { ...wall, at: (a, y, e) => wall.at(a, y, e + d) }, { ...o, s0: o.s0 + 0.12, s1: o.s1 - 0.12 }, colours, near)
  }
  // Each side of the roof is steep above and turns outwards below.
  const front = d + 0.38
  const line = [[0, top + rise + 0.12], [half * 0.52, top + rise * 0.42], [half + 0.14, top + 0.02], [half + 0.5, top - 0.1]]
  ctx.roof.surface = roofSurface
  for (const k of [-1, 1]) for (let i = 1; i < line.length; i++) {
    const [[a0, y0], [a1, y1]] = [line[i - 1], line[i]]
    const points = [wall.at(s + k * a0, y0, front + (i === 1 ? 0.12 : 0)), wall.at(s + k * a1, y1, front), wall.at(s + k * a1, y1, back), wall.at(s + k * a0, y0, back)]
    ctx.roof.poly(points, faceNormal(points), roofColour)
    ctx.wood.poly([wall.at(s + k * a0, y0 - 0.02, front - 0.02), wall.at(s + k * a1, y1 - 0.02, front - 0.02), wall.at(s + k * a1, y1 - 0.2, front - 0.02), wall.at(s + k * a0, y0 - 0.24, front - 0.02)], out, colours.timber)
  }
  ctx.roof.surface = 0
  return true
}
