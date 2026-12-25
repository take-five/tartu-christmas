import { rng } from '../random.js'
import { SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { flatRoof } from './parts/building.js'
import { openSides, ringOf } from './parts/blocks.js'
import { CAP, facade } from './physicum/facade.js'
import { portal, roofSign } from './physicum/portal.js'
import { BLOCKS, at } from './physicum/plan.js'

// Physicum, the Institute of Physics of the University of Tartu at W. Ostwaldi 1, from 2014, by Kadarik Tüür Arhitektid. The outline and the
// heights are from the 3D building model of the Land Board. The storeys, the grid of the windows and the porch are from the drawings and photos of
// the architects on ArchDaily (574309), and from "University of Tartu Physics Building.jpg" and the photo of the porch at chem.ut.ee. All were
// only looked at.
export const ids = [6565341]

/** Lamps on the square and in the yard light the rust-coloured steel. */
const LAMPS = [
  ...[4, 11, 22, 38, 48, 66].map((u) => [u, -5, 35, 14]), ...[6, 40, 52, 64].map((u) => [u, -7, 44, 12]),
  ...[20, 48].flatMap((v) => [[-5, v, 36, 11], [73, v, 37, 11]]), [73, 5, 40, 11], [-5, 67, 36, 11], [12, 81, 37, 11], [36, 81, 37, 11], [61, 81, 40, 12],
  [24, 30, 36, 10], [42, 32, 36, 10], [24, 48, 36, 10], [44, 50, 36, 10],
]

export const keepOut = () => [ringOf(at, { u: [-1, 69], v: [-9, 76] })]

export function build(ctx, site) {
  const c = { ctx, near: !site.far, far: site.far, random: rng(site.id) }
  ctx.plaster.surface = surfaceValue(SURFACE.uprightBoards, 0.3)
  for (const block of BLOCKS) for (const part of openSides(at, block, BLOCKS)) facade(c, block, part)
  const bridge = BLOCKS.find((b) => b.bridge)
  ctx.plaster.poly(ringOf(at, bridge).map(([x, z]) => [x, bridge.y[0], z]), [0, -1, 0], CAP)
  portal(c)
  ctx.plaster.surface = 0
  for (const { u, v, y } of BLOCKS) flatRoof(ctx, ringOf(at, { u, v }), y[1] - 0.12, CAP, { rim: 0.16, over: 0.06 })
  roofSign(c)
  for (const block of BLOCKS) if (!block.bridge) ctx.colliders.push({ ring: ringOf(at, block) })
  for (const [u, v, y, power] of LAMPS) {
    const [x, z] = at(u, v)
    ctx.field.add(x, y, z, '#ffc98c', power, 15)
  }
}
