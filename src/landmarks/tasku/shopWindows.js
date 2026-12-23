import { rgb } from '../../geo/MeshBuilder.js'
import { ball, limb, loft, place } from '../figures.js'
import { face } from '../parts/building.js'
import { shine } from './parts.js'

/** Bottom and top of the shop windows above the ground. */
export const [SILL, HEAD] = [0.34, 2.74]
export const BAY = 1.96
const FRAME = rgb('#8d8a84')
const LAMP = [2, 2.05, 2.1]
const PALE = { low: [0.15, 0.2, 0.23], high: [0.27, 0.34, 0.38], floor: [0.1, 0.12, 0.13], ceiling: [0.2, 0.24, 0.26] }
const DIM = { low: [0.035, 0.04, 0.035], high: [0.1, 0.1, 0.08], floor: [0.05, 0.045, 0.04], ceiling: [0.07, 0.07, 0.06] }
const CREAM = { low: [0.3, 0.22, 0.11], high: [0.62, 0.48, 0.27], floor: [0.17, 0.12, 0.07], ceiling: [0.45, 0.36, 0.21] }

/** Rooms along the wall, counted from Soola street: House, Mohito, a way in, The Body Shop, and a shop with warm light. */
const ROOMS = [
  { s0: 0.3, s1: 5.9, look: PALE, depth: 0.9, dolls: [] },
  { s0: 5.9, s1: 11.76, look: PALE, depth: 0.7, dolls: [] },
  { s0: 11.76, s1: 17.64, look: PALE, depth: 0.8, dolls: [] },
  { s0: 17.64, s1: 19.6, look: DIM, depth: 2.4, dolls: [], tube: true },
  { s0: 19.6, s1: 28.6, look: DIM, depth: 2.2, dolls: [], shelves: true },
  { s0: 28.6, s1: 42.1, look: CREAM, depth: 1.8, dolls: [29.7, 31.2, 34.4, 37.3, 38.6, 41] },
]
const CLOTHES = ['#2b2a2e', '#6b2430', '#c9b8a0', '#33415c', '#8a7a62', '#1f3a33'].map(rgb)

/** Shallow rooms behind real glass, because people walk right beside these windows. */
export function shopWindows(ctx, wall, { base, far }) {
  const [y0, y1] = [base + SILL, base + HEAD]
  const n = [wall.n[0], 0, wall.n[1]]
  const quad = (points, normal, colour) => ctx.glow.poly(points.map((p) => wall.at(...p)), normal, shine(colour, far))
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

  ROOMS.forEach(({ s0, s1, look, depth, dolls, tube, shelves }) => {
    const steps = far ? 1 : 5
    for (let k = 0; k < steps; k++) {
      const [a, b] = [y0 + ((y1 - y0) * k) / steps, y0 + ((y1 - y0) * (k + 1)) / steps]
      const colour = mix(look.low, look.high, (k + 0.5) / steps)
      quad([[s0, a, -depth], [s1, a, -depth], [s1, b, -depth], [s0, b, -depth]], n, colour)
      for (const [s, sign] of [[s0, 1], [s1, -1]]) quad([[s, a, -depth], [s, a, 0], [s, b, 0], [s, b, -depth]], [wall.r[0] * sign, 0, wall.r[1] * sign], colour.map((v) => v * 0.8))
    }
    // The sill covers the rest.
    quad([[s0, y0, -depth], [s1, y0, -depth], [s1, y0, -0.06], [s0, y0, -0.06]], [0, 1, 0], look.floor)
    quad([[s0, y1, -depth], [s1, y1, -depth], [s1, y1, 0], [s0, y1, 0]], [0, -1, 0], look.ceiling)
    if (far) return
    if (look !== DIM) for (let s = s0 + 0.9; s < s1 - 0.4; s += BAY) ctx.glow.box(wall, s - 0.35, s + 0.35, y1 - 0.05, y1 - 0.01, -0.5, -0.4, LAMP, { back: true })
    if (tube) ctx.glow.box(wall, s1 - 0.4, s1 - 0.34, y0 + 0.2, y1 - 0.3, -0.5, -0.44, LAMP, { back: true })
    if (shelves) goods(s0, s1, depth)
    for (const [k, s] of dolls.entries()) doll(wall.at(s, y0, -0.75), CLOTHES[k % CLOTHES.length], CLOTHES[(k + 3) % CLOTHES.length])
    // Low stands in front of the pale back walls.
    if (look === PALE) for (let s = s0 + 1.4; s < s1 - 1.6; s += 3.1) ctx.glow.box(wall, s, s + 1.3, y0, y0 + 0.24, -depth, -0.25, [0.19, 0.24, 0.27], { topColour: [0.27, 0.33, 0.36] })
  })

  ctx.pane.poly([[0, y0], [PANE_END, y0], [PANE_END, y1], [0, y1]].map(([s, y]) => wall.at(s, y, -0.03)), n, [1, 1, 1])
  if (far) return
  for (let s = 0; s <= PANE_END + 0.1; s += BAY) {
    // Every fourth post also carries the wall above.
    const half = Math.round(s / BAY) % 4 ? 0.025 : 0.045
    ctx.metal.box(wall, s - half, s + half, y0, y1, -0.08, 0.02, FRAME)
  }
  for (const y of [y0, y1 - 0.05]) ctx.metal.box(wall, 0, PANE_END, y, y + 0.05, -0.08, 0.02, FRAME)

  function goods(s0, s1, depth) {
    for (let row = 0; row < 4; row++) {
      const y = y0 + 0.35 + row * 0.5
      ctx.glow.box(wall, s0 + 0.3, s1 - 0.3, y - 0.04, y, -depth, -depth + 0.35, [0.09, 0.075, 0.05])
      for (let s = s0 + 0.5, k = row; s < s1 - 0.6; s += 0.42, k++) {
        const tone = [[0.04, 0.1, 0.05], [0.17, 0.13, 0.07], [0.15, 0.05, 0.04], [0.12, 0.14, 0.11]][(k * 7 + row) % 4]
        ctx.glow.box(wall, s, s + 0.26, y, y + 0.16 + 0.05 * (k % 3), -depth + 0.05, -depth + 0.25, tone)
      }
    }
  }

  /** Shop dummy without a face. */
  function doll([x, y, z], coat, legs) {
    const m = place(x, y, z, Math.atan2(wall.n[0], wall.n[1]) + (x % 1) * 0.5 - 0.25)
    for (const s of [1, -1]) {
      limb(ctx.fabric, m, [[0.09 * s, 0.9, 0, 0.085], [0.1 * s, 0.05, 0.04 * s, 0.05]], legs, 6)
      limb(ctx.fabric, m, [[0.2 * s, 1.4, 0, 0.055], [0.25 * s, 1.08, 0.02, 0.05], [0.22 * s, 0.82, 0.08, 0.035]], coat, 6)
    }
    loft(ctx.fabric, m, [[0, 0.72, 0, 0.2, 0.15], [0, 1.05, 0, 0.16, 0.12], [0, 1.32, 0, 0.2, 0.13], [0, 1.46, 0, 0.17, 0.1], [0, 1.52, 0, 0.06, 0.06]], coat, { segments: 8 })
    ball(ctx.fabric, m, [0, 1.68, 0.01, 0.1], rgb('#d8d2c8'), 7, [0.85, 1.2, 1])
  }
}

/** The glass goes on to the dark front beside the frame. */
const PANE_END = 42.14

export const foot = (ctx, wall, s0, s1, low, base, colour) => {
  face(ctx.plaster, wall, s0, s1, low - 0.4, base + SILL - 0.08, colour, 0.12)
  ctx.plaster.box(wall, s0, s1, base + SILL - 0.1, base + SILL, -0.06, 0.14, colour)
}
