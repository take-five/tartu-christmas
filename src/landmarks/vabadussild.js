import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { blockLine, railing } from './parts/railing.js'
import { kerbedRoad } from './parts/road.js'
import { bar, spanOf, steps, sweep, waterOf } from './parts/span.js'

// One white steel arch crosses the road diagonally from bank to bank. Cables
// from its crown hold the middle of the deck. Sizes come from the laser scan.
export const ids = [730849788]
const ARCH_AT = 0.434
const HALF_SPAN = 31.3
const TOP = 20.2
const FOOT = -4
const TURN = Math.atan2(1, 2)
/** Paths leave the bridge to the side here, so the railing ends before the end of the deck. */
const SIDE_PATH = { [-1]: 3.8, 1: 5.2 }

const WHITE = rgb('#dcdcd8')
const CONCRETE = rgb('#a9a8a3')
const STEEL = rgb('#a5aab0')
const CABLE = rgb('#15171a')

const shape = (site) => spanOf(site, { camber: 1.2, half: 9.4 })
export const deck = (site) => shape(site).deck

export function build(ctx, site) {
  const { far } = site
  const span = shape(site)
  const { r, n, height, length, half } = span
  const water = waterOf(site)
  kerbedRoad(ctx, span, { walk: 3.1, thickness: 0.55, colour: CONCRETE, far })
  for (const d of [-5.5, 0, 5.5]) sweep(ctx.plaster, span, steps(2, length - 2, far ? 6 : 20).map((s) => [s, height(s) - 0.55]), { below: 0.7, d0: d - 0.5, d1: d + 0.5, colour: CONCRETE })

  const centre = ARCH_AT * length
  const level = height(centre)
  const [ox, , oz] = span.at(centre, 0)
  const [c, k] = [Math.cos(TURN), Math.sin(TURN)]
  const dir = [r[0] * c + n[0] * k, r[1] * c + n[1] * k]
  const arch = wallFrame([ox, oz], dir, [-dir[1], dir[0]])
  const bow = steps(-1, 1, far ? 24 : 64).map((t) => [t * HALF_SPAN, level + FOOT + (TOP - 0.7 - FOOT) * (1 - t * t)])
  const depth = (i) => 0.7 + 0.35 * Math.abs(bow[i][0]) / HALF_SPAN
  sweep(ctx.paint, arch, bow, { below: depth, above: depth, d0: -0.8, d1: 0.8, colour: WHITE })
  const cap = bow.filter(([s]) => Math.abs(s) < HALF_SPAN * 0.62)
  sweep(ctx.snow, arch, cap, { below: -0.85, above: 0.93, d0: -0.7, d1: 0.7, colour: SNOW })

  for (const sign of [-1, 1]) {
    // Foot of the arch on a pier in the water.
    ctx.plaster.box(arch, sign * HALF_SPAN - 2.6, sign * HALF_SPAN + 2.6, water - 1, level + FOOT + 0.4, -2.2, 2.2, CONCRETE, { back: true })
    ctx.snow.box(arch, sign * HALF_SPAN - 2.5, sign * HALF_SPAN + 2.5, level + FOOT + 0.4, level + FOOT + 0.48, -2.1, 2.1, SNOW, { back: true })
    const s = sign < 0 ? 12 : length - 12
    ctx.plaster.box(span, s - 0.8, s + 0.8, water - 1, height(s) - 1.1, -half + 1, half - 1, CONCRETE, { back: true })
    ctx.plaster.box(span, sign < 0 ? -2 : length - 1.5, sign < 0 ? 1.5 : length + 2, water - 1, height(sign < 0 ? 0 : length) - 0.5, -half, half, CONCRETE, { back: true })
    for (const side of [-1, 1]) {
      const a = centre + sign * 9.5
      const anchor = span.at(a, height(a) - 0.2, side * (half + 0.35))
      ctx.plaster.box(span, a - 1.1, a + 1.1, height(a) - 1.1, height(a) + 0.05, side > 0 ? half - 1 : -half - 0.8, side > 0 ? half + 0.8 : -half + 1, CONCRETE, { back: true })
      for (const gap of [-0.28, 0.28]) {
        const top = arch.at(sign * 1.6 + gap, level + TOP - 1.5, 0)
        bar(ctx.metal, top, [anchor[0] + r[0] * gap, anchor[1], anchor[2] + r[1] * gap], 0.075, CABLE)
      }
    }
    // White floodlights on both faces of the arch.
    for (const t of [0.95, 0.84, 0.72, 0.58, 0.42, 0.25, 0.08]) {
      const [x, y, z] = arch.at(sign * t * HALF_SPAN, level + FOOT + (TOP - FOOT) * (1 - t * t), 0)
      for (const d of [-4.2, 4.2]) ctx.field.add(x - dir[1] * d, y - 1, z + dir[0] * d, '#e6edff', 14, 11)
    }
  }

  for (const side of [-1, 1]) {
    const d = side * (half - 0.12)
    const [s0, s1] = side < 0 ? [SIDE_PATH[side], length] : [0, length - SIDE_PATH[side]]
    railing(ctx, span, { s0: s0 + 0.3, s1: s1 - 0.3, d, height: (s) => height(s) + 0.14, posts: 2, top: 1.15, rails: [[0.2, 0.025], [0.42, 0.025], [0.64, 0.025], [0.86, 0.025], [1.2, 0.06]], colour: STEEL, far })
    blockLine(ctx, span, s0, s1, d, 0.15)
    // Light strips in the handrail light the pavements.
    ctx.bulbs.line(steps(s0 + 0.3, s1 - 0.3, 24).map((s) => span.at(s, height(s) + 1.2, d - side * 0.08)), 1, [2.6, 2.3, 1.8], 0.035)
    for (let s = 4; s < length; s += 8) ctx.field.add(...span.at(s, height(s) + 1.5, d - side * 1.2), '#ffe2b8', 5.5, 10)
  }
}
