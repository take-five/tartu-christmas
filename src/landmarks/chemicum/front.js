import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { curtain, face, knownSeed } from '../parts/building.js'
import { glass, leftToRight } from '../parts/frames.js'
import { lettering } from '../parts/lettering.js'
import { ringOf } from '../parts/blocks.js'
import { bar } from '../parts/span.js'
import { FOOT, GROUND, at } from './plan.js'
import { GREY } from './walls.js'

const RED = [1.9, 0.07, 0.045]
const LINE = rgb('#d5dade')
const STEEL = rgb('#23262b')
const [DEEP, SIDE, TOP] = [1.3, 0.9, 38.4]

/** The main front: a grey frame around a wall of glass, with the name in red letters and models of molecules in front of the glass. */
export function mainFront({ ctx, near, far, random }) {
  const w = leftToRight(at(58.3, -28.4), at(58.3, -10.3))
  const L = w.length
  const roof = TOP - 0.9
  face(ctx.plaster, w, 0, L, FOOT, GROUND, GREY)
  ctx.plaster.box(w, 0, L, roof, TOP, -DEEP, 0, GREY)
  for (const s of [0, L - SIDE]) ctx.plaster.box(w, s, s + SIDE, GROUND, roof, -DEEP, 0, GREY, { bottom: false })
  ctx.plaster.poly([w.at(0, GROUND, -DEEP), w.at(L, GROUND, -DEEP), w.at(L, GROUND), w.at(0, GROUND)], [0, 1, 0], GREY)
  curtain(ctx, w.raw, { s0: SIDE, s1: L - SIDE, y0: GROUND, y1: roof, bay: 1.35, floors: 3, spandrel: 0, random, lit: 0.8, levels: [0.35, 0.7], run: 6, colour: STEEL, far, d: -DEEP, behind: 'office' })
  if (!near) {
    ctx.glow.box(w, 1.6, L - 1.6, 36.1, 36.6, -0.4, -0.3, RED.map((v) => v * 0.5))
  } else {
    lettering(ctx.glow, w, 'CHEMICUM', { s: L / 2 - 0.1, y: 35.75, height: 1.15, width: L - 3.4, weight: 0.17, gap: 0.55, d: -0.55, depth: 0.16, colour: RED })
    // Balls and sticks, as thin lines.
    const ball = (s, y, r, tall = 1) => {
      const p = Array.from({ length: 13 }, (_, i) => w.at(s + Math.cos((i / 6) * Math.PI) * r, y + Math.sin((i / 6) * Math.PI) * r * tall, -0.6))
      for (let i = 0; i < 12; i++) bar(ctx.metal, p[i], p[i + 1], 0.025, LINE)
    }
    const balls = [[2.2, 34.4, 0.75], [5.2, 34.2, 0.6, 1.6], [7.6, 33.2, 0.45], [9.6, 34.3, 0.5], [11.6, 32.9, 0.75], [13.4, 34.3, 0.55], [15.6, 34.4, 0.6]]
    for (const [i, b] of balls.entries()) {
      ball(...b)
      const next = balls[i + 1]
      if (next) bar(ctx.metal, w.at(b[0] + b[2], b[1], -0.6), w.at(next[0] - next[2], next[1], -0.6), 0.03, LINE)
    }
  }
  entry(ctx, near, w, L, knownSeed('office', random))
  const spot = (s, y, d, power, reach) => { const [x, h, z] = w.at(s, y, d); ctx.field.add(x, h, z, '#ffe6c4', power, reach) }
  spot(4, 34.5, 6, 11, 12)
  spot(13, 34.5, 7, 9, 12)
}

/** A low box with the address, which is the way in. */
function entry(ctx, near, w, L, doors) {
  const [a, b, out, top] = [L - 4.6, L - 0.6, 2.2, GROUND + 3]
  ctx.plaster.box(w, a, b, FOOT, top, -0.2, out, GREY, { topColour: SNOW })
  const [p, q] = [a + 0.9, b - 0.9]
  ctx.metal.box(w, p - 0.08, q + 0.08, GROUND - 0.2, GROUND + 2.4, out, out + 0.05, STEEL)
  const m = (p + q) / 2
  for (const [u, v] of [[p, m - 0.04], [m + 0.04, q]]) glass(ctx, w, u, v, GROUND + 0.15, GROUND + 2.32, doors, 0.75, out + 0.07)
  if (near) lettering(ctx.metal, w, 'RAVILA 14A', { s: m, y: GROUND + 2.55, height: 0.24, width: 2.3, weight: 0.16, d: out + 0.02, depth: 0.03, colour: rgb('#e4e4e0') })
  const [x, , z] = w.at(m, 0, out + 1.2)
  ctx.field.add(x, GROUND + 2.6, z, '#ffe6c4', 6, 6)
  ctx.colliders.push({ ring: ringOf(at, { u: [58.3, 58.3 + out], v: [-28.4 + a, -28.4 + b] }) })
}
