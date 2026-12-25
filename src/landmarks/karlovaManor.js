import { rng } from '../random.js'
import { plainSeed } from './parts/building.js'
import { ringOf } from './parts/blocks.js'
import { glass } from './parts/frames.js'
import { gateWall } from './karlovaManor/gate.js'
import { oldHouse } from './karlovaManor/old.js'
import { DARK, FRAME } from './karlovaManor/parts.js'
import { pinkHouse } from './karlovaManor/pink.js'
import { CROSS, EAST, GABLE, LONG, OLD, TOWER, at } from './karlovaManor/plan.js'

// The main house of Karlova manor, Salme 2d. The outline and the heights are from the 3D building model of the Land Board. Its look today is from
// "Karlova mõisa peahoone öösel 001", "002" and "003" (November 2025) on Wikimedia Commons and from the picture from the air on the home page
// of Karlova school (2024). The colours and small parts are from photos by day on Commons (2010, 2012). All were only looked at.
export const ids = [717220]

export const keepOut = () => [ringOf(at, { u: [-1.5, 80], v: [-9, 18.5] }), ringOf(at, { u: [74, 100.5], v: [-10, -5] })]

const LAMPS = [
  ...[3, 11, 20, 29, 37].map((u) => [u, -6.5, 15, 13]), [20, -7, 20, 12], [46, 1, 15, 10], [57, 1, 15, 10], ...[66, 73].map((u) => [u, -13, 15.5, 14]), [69, -13, 21, 13],
  [80, -3, 15, 11], [80, 6, 15, 11], [81, -13, 13, 9], [89, -13.5, 14.5, 13], [96, -13, 13, 8], ...[8, 20, 32, 46, 58].map((u) => [u, 20, 15, 9]), [69, 21, 15, 9], [-4.5, 6, 15, 9],
]

export function build(ctx, site) {
  const c = { ctx, site, near: !site.far, far: site.far, random: rng(site.id) }
  /** A window in a white frame on a closed wall. */
  c.window = (w, s, y, h, width) => {
    glass(ctx, w, s - width / 2, s + width / 2, y, y + h, plainSeed(c.random, false), c.random() < 0.4 ? 0.7 : 0.015, 0.03)
    if (!c.near) return
    for (const [a, b, p, q] of [[0, 0.07, 0, h], [width - 0.07, width, 0, h], [width / 2 - 0.045, width / 2 + 0.045, 0, h], [0, width, 0, 0.08], [0, width, h - 0.07, h], [0, width, h * 0.5 - 0.02, h * 0.5 + 0.02]]) {
      ctx.paint.box(w, s - width / 2 + a, s - width / 2 + b, y + p, y + q, 0.03, 0.08, FRAME)
    }
    ctx.wood.box(w, s - width / 2 - 0.1, s + width / 2 + 0.1, y - 0.12, y - 0.02, 0, 0.13, DARK)
  }
  for (const part of [oldHouse, pinkHouse, gateWall]) part(c)
  for (const { u, v } of [OLD, CROSS, LONG, GABLE, EAST]) ctx.colliders.push({ ring: ringOf(at, { u, v }) })
  const [x, z] = at(...TOWER.at)
  ctx.colliders.push({ x, z, r: TOWER.r })
  for (const [u, v, y, power] of LAMPS) {
    const [px, pz] = at(u, v)
    ctx.field.add(px, y, pz, '#ffcf98', power, 13)
  }
}
