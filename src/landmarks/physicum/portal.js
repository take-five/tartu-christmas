import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { knownSeed } from '../parts/building.js'
import { glass, leftToRight } from '../parts/frames.js'
import { lettering } from '../parts/lettering.js'
import { ringOf } from '../parts/blocks.js'
import { RUST } from './facade.js'
import { PORTAL, STOREY, ZERO, at } from './plan.js'

const STEEL = rgb('#1f2226')
const WHITE = [2.4, 2.4, 2.5]
const T = 0.3
const { u: [u0, u1], out, top } = PORTAL

/** A frame of steel, two storeys high, stands in front of the main door. */
export function portal({ ctx, near, random }) {
  const doors = knownSeed('office', random)
  const foot = ZERO - 1
  for (const [a, b] of [[u0, u0 + T], [u1 - T, u1]]) {
    const w = leftToRight(at(a, 0), at(b, 0))
    ctx.plaster.box(w, 0, T, foot, top, 0.02, out, RUST)
    ctx.colliders.push({ ring: ringOf(at, { u: [a, b], v: [-out, 0] }) })
  }
  const w = leftToRight(at(u0, 0), at(u1, 0))
  const L = w.length
  ctx.plaster.box(w, 0, L, top, top + T, 0.02, out + 0.02, RUST, { topColour: SNOW, bottom: true })
  // The doors stand in front of the windows of the ground storey.
  const [a, b, h] = [L / 2 - 0.95, L / 2 + 0.95, ZERO + 2.35]
  ctx.metal.box(w, a - 0.1, b + 0.1, ZERO - 0.4, ZERO + 3, 0.02, 0.13, STEEL)
  for (const [p, q] of [[a, L / 2 - 0.04], [L / 2 + 0.04, b]]) glass(ctx, w, p, q, ZERO + 0.15, h - 0.08, doors, 0.7, 0.15)
  glass(ctx, w, a, b, h + 0.05, ZERO + 2.92, doors, 0.7, 0.15)
  if (near) for (const s of [L / 2 - 0.12, L / 2 + 0.12]) ctx.metal.box(w, s - 0.02, s + 0.02, ZERO + 0.7, ZERO + 1.7, 0.17, 0.21, [0.7, 0.7, 0.72], { back: true })
  if (near) lettering(ctx.glow, w, 'PHYSICUM', { s: L / 2, y: ZERO + 2 * STOREY - 0.72, height: 0.72, width: 3.5, weight: 0.17, d: out - 0.7, depth: 0.12, colour: WHITE })
  else ctx.glow.box(w, L / 2 - 1.75, L / 2 + 1.75, ZERO + 2 * STOREY - 0.6, ZERO + 2 * STOREY - 0.15, out - 0.7, out - 0.6, [1.2, 1.2, 1.25])
  const [x, z] = at((u0 + u1) / 2, -1.6)
  ctx.field.add(x, ZERO + 6.6, z, '#ffc27a', 9, 9)
}

/** Large letters stand on the roof of the highest wing and look to the north-west. */
export function roofSign({ ctx, near }) {
  const w = leftToRight(at(67.7, 75), at(54, 75))
  const y = ZERO + 6 * STOREY + 0.95
  if (near) lettering(ctx.glow, w, 'PHYSICUM', { s: 6.85, y, height: 1.6, width: 9, weight: 0.16, d: -0.7, depth: 0.2, colour: WHITE, back: true })
  else ctx.glow.box(w, 2.35, 11.35, y + 0.2, y + 1.2, -0.7, -0.5, [1.2, 1.2, 1.25], { back: true })
}
