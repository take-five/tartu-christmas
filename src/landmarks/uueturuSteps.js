import { rgb } from '../geo/MeshBuilder.js'
import { block } from './gothic.js'
import { spot } from './playEquipment.js'

// The edge between the square before Kaubamaja and Uueturu park: a low wall of field stones with steps and a ramp in it, and
// the tall lattice of dark beams behind the wall. Places and sizes are measured on two photos of 25 December 2026.
export const ids = [332624324]

const STONE = rgb('#5d5952')
const CAP = rgb('#76716a')
const STEP = rgb('#8a8680')
const BEAM = rgb('#3a221b')
const PANEL = rgb('#6b4a3f')
const RAIL = rgb('#a5aaad')
const SNOW = rgb('#c9d2e0')

/** The axis of the wall goes from the waste bins to the shelters. The park is on its side of negative t. */
const ORIGIN = [203.8, 262]
const ANGLE = Math.atan2(17, 13.7)
const RAMP = [7.3, 8.9]
const STEPS = [8.9, 11.7]
const END = 21.8
/** The lattice in plan: a line of [s, t] that bends away from the square. */
const LATTICE = [[0.2, -1], [2.6, -1.15], [4.8, -1.75], [6.2, -3], [6.7, -4.6]]
const HIGH = 4.1

export function build(ctx, site) {
  const k = spot(ctx, site, ...ORIGIN, ANGLE)
  const up = (s, t) => site.ground(...k.f.point(s, t)) - k.f.base
  for (const [a, b] of [[0, RAMP[0]], [STEPS[1], END]]) wall(k, up, a, b)
  steps(k, up)
  lattice(k, up)
}

function wall(k, up, from, to) {
  const { ctx, near, f } = k
  const parts = near ? Math.round((to - from) / 0.42) : 3
  for (let i = 0; i < parts; i++) {
    const [a, b] = [i, i + 1].map((v) => from + ((to - from) * v) / parts)
    // Each stone comes out a little more or less than the next one.
    const out = near ? 0.18 + ((i * 7) % 5) * 0.012 : 0.2
    const top = up((a + b) / 2, 0.3) + 0.52
    for (const [y0, y1, shift] of near ? [[top - 0.9, top - 0.24, 0], [top - 0.24, top - 0.05, 0.14]] : [[top - 0.9, top - 0.05, 0]]) {
      const shade = STONE.map((v) => v * (0.82 + (((i + (shift ? 3 : 0)) * 5) % 7) * 0.06))
      block(ctx.plaster, f, [Math.max(from, a - shift), Math.min(to, b - shift)], [-out, out], [y0, y1], shade)
    }
    block(ctx.plaster, f, [a, b], [-0.24, 0.24], [top - 0.05, top], CAP)
    block(ctx.snow, f, [a, b], [-0.2, 0.2], [top, top + 0.05], SNOW)
  }
  k.solid(from, to, -0.24, 0.24)
}

/** Each step lies on the ground at its upper edge, so a person who follows the slope walks on the steps. */
function steps(k, up) {
  const { ctx, near, f, bar } = k
  const [count, deep] = [6, 0.72]
  const [s0, s1] = STEPS
  for (let i = 0; i < count; i++) {
    const t = 0.35 - i * deep
    const y = up((s0 + s1) / 2, t - deep * 0.75) + 0.05
    block(ctx.plaster, f, [s0 + 0.12, s1], [t - deep, t], [y - 0.35, y], STEP)
    // People keep the middle of the steps free.
    for (const [a, b] of [[s0 + 0.12, s0 + 0.4], [s1 - 0.32, s1]]) block(ctx.snow, f, [a, b], [t - deep, t - 0.06], [y, y + 0.06], SNOW)
  }
  const foot = 0.35 - count * deep
  for (const s of [RAMP[0], s0, s1]) {
    const y = [up(s, 0.35), up(s, foot)]
    if (near) for (const t of [0.35, foot]) k.post(ctx.metal, s + 0.06, t, (t > 0 ? y[0] : y[1]) + 0.9, 0.025, RAIL)
    bar(ctx.metal, [s + 0.06, 0.35, y[0] + 0.9], [s + 0.06, foot, y[1] + 0.9], 0.03, RAIL)
    k.solid(s, s + 0.12, foot, 0.35)
  }
}

/** Two layers of upright and level beams, with closed panels between them. */
function lattice(k, up) {
  const { ctx, near, f, bar } = k
  const base = up(3, -1.5) + 0.05
  const side = ([a, b], [c, d]) => {
    const l = Math.hypot(c - a, d - b)
    return [-(d - b) / l, (c - a) / l]
  }
  const lies = (corners, y) => ctx.snow.poly(corners.map(([s, t]) => f.at(s, t, y)), [0, 1, 0], SNOW)
  LATTICE.slice(1).forEach((to, i) => {
    const from = LATTICE[i]
    const [ns, nt] = side(from, to)
    const long = Math.hypot(to[0] - from[0], to[1] - from[1])
    const along = (q, d) => [from[0] + (to[0] - from[0]) * q + ns * d, from[1] + (to[1] - from[1]) * q + nt * d]
    for (const d of [-0.28, 0.28]) {
      const posts = Math.max(1, Math.round(long / (near ? 0.42 : 1.2)))
      for (let n = 0; n < posts; n++) k.post(ctx.wood, ...along(n / posts, d), base + HIGH + ((n + i) % 2) * 0.18, 0.045, BEAM)
      for (let row = 0; row < 7; row++) {
        const y = base + 0.15 + row * 0.62
        bar(ctx.wood, [...along(-0.04, d + 0.08), y], [...along(1.04, d + 0.08), y], 0.055, BEAM, 4)
        if (near || row === 6) lies([along(-0.04, d + 0.03), along(1.04, d + 0.03), along(1.04, d + 0.13), along(-0.04, d + 0.13)], y + 0.06)
      }
    }
    if (i < 3) for (const d of [-0.02, 0.02]) {
      const [a, b] = [along(0.08, d), along(0.98, d)]
      const n = f.direction(ns * Math.sign(d), nt * Math.sign(d))
      ctx.wood.poly([f.at(...a, base + 0.2), f.at(...b, base + 0.2), f.at(...b, base + 3.2), f.at(...a, base + 3.2)], n, PANEL)
    }
    const [x0, z0] = f.point(...from)
    ctx.colliders.push({ from: [x0, z0], to: f.point(...to), r: 0.36, y1: f.base + base + 5 })
  })
}
