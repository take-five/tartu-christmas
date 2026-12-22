import { rgb } from '../geo/MeshBuilder.js'
import { ICE } from '../light/Bulbs.js'
import { SNOW } from '../city/building.js'
import { blockLine, railing } from './parts/railing.js'
import { blockBelow, spanOf, steps, sweep, waterOf } from './parts/span.js'

// The laser scan shows a level deck and one arch along the middle of it. A low
// wall under the arch divides the deck into two paths.
export const ids = [730852866]
const CROWN = 7.8
const CENTRE = 30.8
const REACH = 26.5
const PILLARS = 11
const STEP = 4.1
const PASSAGE = 7.6

const WHITE = rgb('#d9d7d0')
const CONCRETE = rgb('#b9b6ae')
const WALKED = rgb('#a3aab6')
const IRON = rgb('#17191b')
const WOOD = rgb('#5b3420')

const shape = (site) => spanOf(site, { camber: 0.2, half: 3.75 })
export const deck = (site) => shape(site).deck

/** Middle line of the arch above the deck. */
const arch = (s) => (CROWN - 0.45) * (1 - ((s - CENTRE) / REACH) ** 2) - 0.1

export function build(ctx, site) {
  const { far } = site
  const span = shape(site)
  const { height, length, half } = span
  const water = waterOf(site)
  const line = (a, b, count, y = 0) => steps(a, b, far ? Math.ceil(count / 3) : count).map((s) => [s, height(s) + y])

  sweep(ctx.plaster, span, line(0, length, 24), { below: 0.42, d0: -half, d1: half, colour: WHITE })
  for (const side of [-1, 1]) {
    const [d0, d1] = side < 0 ? [-half + 0.25, -0.45] : [0.45, half - 0.25]
    sweep(ctx.snow, span, line(0, length, 24), { above: 0.02, d0, d1, colour: WALKED, caps: false })
    // The ploughed edge along the railing keeps its snow.
    const edge = side * (half - 0.32)
    sweep(ctx.snow, span, line(0, length, 24), { above: 0.09, d0: edge - 0.17, d1: edge + 0.17, colour: SNOW, caps: false })
  }
  for (const [s0, s1] of [[0, 1.4], [length - 1.4, length]]) sweep(ctx.snow, span, [[s0, height(s0)], [s1, height(s1)]], { above: 0.015, d0: -0.5, d1: 0.5, colour: WALKED, caps: false })
  // Main beam and the ribs that carry the paths.
  // It starts behind the river path, where people need the height.
  sweep(ctx.plaster, span, line(PASSAGE, length - 3, 24, -0.42), { below: 0.75, d0: -0.9, d1: 0.9, colour: CONCRETE })
  if (!far) {
    for (let k = 0; k < PILLARS; k++) {
      const s = CENTRE + (k - (PILLARS - 1) / 2) * STEP
      const y = height(s) - 0.42
      for (const side of [-1, 1]) {
        const at = (ds, dy, d) => span.at(s + ds, y + dy, d * side)
        for (const ds of [-0.16, 0.16]) ctx.plaster.poly([at(ds, 0, 0.9), at(ds, 0, half - 0.2), at(ds, -0.12, half - 0.2), at(ds, -0.7, 0.9)], [span.r[0] * Math.sign(ds), 0, span.r[1] * Math.sign(ds)], CONCRETE)
        ctx.plaster.poly([at(-0.16, -0.7, 0.9), at(0.16, -0.7, 0.9), at(0.16, -0.12, half - 0.2), at(-0.16, -0.12, half - 0.2)], [span.n[0] * side * 0.2, -0.98, span.n[1] * side * 0.2], CONCRETE)
      }
    }
  }

  const bow = steps(CENTRE - REACH, CENTRE + REACH, far ? 16 : 48).map((s) => [s, height(s) + arch(s)])
  // The arch is deeper at its feet.
  const depth = (i) => 0.4 + 0.22 * Math.abs(bow[i][0] - CENTRE) / REACH
  sweep(ctx.plaster, span, bow, { below: depth, above: depth, d0: -0.62, d1: 0.62, colour: WHITE })
  sweep(ctx.snow, span, bow, { below: (i) => -depth(i), above: (i) => depth(i) + 0.07, d0: -0.55, d1: 0.55, colour: SNOW })
  for (const d of [-0.66, 0.66]) ctx.bulbs.line(steps(CENTRE - REACH, CENTRE + REACH, 48).map((s) => span.at(s, height(s) + arch(s) + 0.42, d)), 0.45, ICE.map((c) => c * 0.75), 0.04)

  // Low wall between the two paths, with a block at each foot of the arch.
  sweep(ctx.plaster, span, line(3.4, length - 3.4, 16), { above: 0.8, d0: -0.3, d1: 0.3, colour: WHITE })
  sweep(ctx.snow, span, line(3.4, length - 3.4, 16, 0.8), { above: 0.06, d0: -0.27, d1: 0.27, colour: SNOW })
  for (const [s0, s1] of [[1.2, 5.6], [length - 5.6, length - 1.2]]) {
    const y = height((s0 + s1) / 2)
    ctx.plaster.box(span, s0, s1, y - 0.2, y + 1.55, -0.72, 0.72, WHITE, { back: true })
    ctx.snow.box(span, s0 + 0.05, s1 - 0.05, y + 1.55, y + 1.63, -0.67, 0.67, SNOW, { back: true })
  }
  blockLine(ctx, span, 1.6, length - 1.6, 0, 0.6)

  for (let k = 0; k < PILLARS; k++) {
    const s = CENTRE + (k - (PILLARS - 1) / 2) * STEP
    const [y0, y1] = [height(s) + 0.8, height(s) + arch(s) - 0.3]
    ctx.plaster.box(span, s - 0.2, s + 0.2, y0, y1, -0.42, 0.42, WHITE, { back: true })
    ctx.plaster.box(span, s - 0.45, s + 0.45, y0 - 0.8, y0 + 0.12, -0.5, 0.5, WHITE, { back: true })
    // Spotlights under the arch shine down on every pillar.
    for (const d of [-0.75, 0.75]) {
      const [x, y, z] = span.at(s, y1 - 0.25, d)
      ctx.field.add(x, y, z, '#e9efff', 4.2, 5.5)
      const [px, , pz] = span.at(s, 0, d * 3.2)
      ctx.field.add(px, height(s) + 1.0, pz, '#ffd9a0', 1.7, 6)
    }
    if (far) continue
    for (const ds of [-0.34, 0.34]) ctx.glow.box(span, s + ds - 0.09, s + ds + 0.09, y1 - 0.12, y1 - 0.04, -0.12, 0.12, [3.6, 3.8, 4.4], { back: true })
  }

  for (const d of [-half + 0.08, half - 0.08]) {
    railing(ctx, span, { s0: 1.6, s1: length - 1.6, d, height, posts: 1.95, post: 0.045, top: 1.08, rails: [[0.24, 0.03], [0.45, 0.03], [0.66, 0.03], [0.87, 0.03], [1.14, 0.07]], colour: IRON, handrail: WOOD, far })
    blockLine(ctx, span, 0, length, d, 0.3)
  }

  // Abutments with square end posts.
  for (const [s0, s1, post] of [[-1, 2.6, 0.5], [length - 2.6, length + 1, length - 0.5]]) {
    const y = height((s0 + s1) / 2)
    ctx.plaster.box(span, s0, s1, water - 1, y - 0.4, -half - 1.5, half + 1.5, CONCRETE, { back: true })
    blockBelow(ctx, span, s0, s1, half + 1.5, y)
    for (const d of [-half - 0.65, half + 0.65]) {
      ctx.plaster.box(span, post - 0.55, post + 0.55, y - 0.4, y + 1.45, d - 0.55, d + 0.55, WHITE, { back: true })
      ctx.snow.box(span, post - 0.5, post + 0.5, y + 1.45, y + 1.55, d - 0.5, d + 0.5, SNOW, { back: true })
      const [x, , z] = span.at(post, 0, d)
      ctx.colliders.push({ x, z, r: 0.75 })
      ctx.field.add(...span.at(post + Math.sign(length / 2 - post) * 1.6, y + 1.3, d * 0.6), '#ffd9a0', 4.5, 9)
    }
  }
}
