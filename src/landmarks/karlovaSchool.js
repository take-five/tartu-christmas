import { SNOW } from '../city/building.js'
import { ROOF, surfaceValue } from '../city/wallSurfaces.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { flatRoof } from './parts/building.js'
import { ringOf } from './parts/blocks.js'
import { planRoof } from './parts/planRoof.js'
import { bay, middle } from './karlovaSchool/front.js'
import { DEEP, EAST, FOOT, HALL, LINK, MIDDLE, NEW, STAIR, Y, at, wall } from './karlovaSchool/plan.js'
import { front, hallSide, newPart, windowsOn, yard, yardSide } from './karlovaSchool/walls.js'

// Tartu Karlova Kool, the house at Lina 2. The outline and the heights are from the 3D building model of the Land Board. The walls are from
// "Tartu Karlova Kool 2024 1", "2" and "3" on Wikimedia Commons (August 2024), from the picture of both houses from the air on the home page of
// the school (2024), and from photos of Tehase street on Mapillary (2021, 2022). All were only looked at.
export const ids = [716423]

const TIN = rgb('#8fa3b2')
const WHITE = rgb('#dcdcd6')
const DARK = rgb('#3a3d41')
const GREY = rgb('#c5c8ca')

export const keepOut = () => [ringOf(at, { u: [-1.5, 44], v: [-5, 73.5] }), ringOf(at, { u: [44, 60], v: [-14, 15] })]

const LAMPS = [
  ...[4, 13, 21, 29, 38].map((u) => [u, -5, 9, 12]), ...[14, 29].map((u) => [u, -6, 17, 12]), ...[3, 18, 27, 36].map((v) => [47.5, v, 8, 11]), ...[8, 28].map((v) => [48, v, 15, 11]),
  ...[50, 64].map((v) => [46, v, 9, 11]), ...[3, 11, 22, 33].map((v) => [-5, v, 9, 11]), [-5, 8, 15, 10], [22, 26, 10, 9], [36, 77, 8, 10], [25, 55, 9, 10],
]

function roofs({ ctx, near }) {
  const roof = (options) => planRoof(ctx.roof, at, { over: 0.5, colour: TIN, ...options })
  ctx.roof.surface = surfaceValue(ROOF.tin, 0.3)
  roof({ u: [0, 22], v: [0, DEEP], eave: Y.eave, ridge: 19.7, ends: [6, 16] })
  roof({ u: [22, 41.8], v: [0.3, DEEP - 0.3], eave: Y.eave - 0.02, ridge: 19.62, ends: [28, 36] })
  roof({ ...EAST, eave: Y.eave, ridge: 19.68, along: 'v', ends: [6.4, 35] })
  roof({ u: MIDDLE.u, v: [-MIDDLE.out - 0.5, DEEP + 0.1], eave: MIDDLE.eave, ridge: MIDDLE.top, along: 'v', ends: [-MIDDLE.out - 0.5, 6.4] })
  roof({ ...HALL, along: 'v', v: [HALL.v[0] - 0.05, HALL.v[1]], ends: [HALL.v[0] - 0.05, 31.9] })
  ctx.roof.surface = 0
  for (const { u, v, eave } of [{ ...LINK, v: [DEEP - 1.5, LINK.v[1]] }, { ...STAIR, v: [DEEP - 1.5, STAIR.v[1]] }]) flatRoof(ctx, ringOf(at, { u, v }), eave + 0.02, TIN, { rim: 0.1, over: 0.55 })
  const { u: [a, b], v: [p, q], top, attic } = NEW
  flatRoof(ctx, ringOf(at, { u: [a, b], v: [p, q] }), top - 0.04, GREY, { rim: 0.1, over: 0.04 })
  flatRoof(ctx, ringOf(at, { u: [a + 0.6, b - 0.45], v: [p + 0.05, q - 0.6] }), attic - 0.04, DARK, { rim: 0.12, over: 0.08 })
  for (const [u, v, y0, y1] of [[8, 9, 18, 21.4], [33.6, 31, 18, 21.1], [33.8, 17.5, 18, 21.2], [24.5, 9.6, 19, 23.3], [6.6, 25, 13.6, 15.6]]) {
    const w = wall([u - 0.45, v - 0.45], [u + 0.45, v - 0.45])
    ctx.paint.box(w, 0, 0.9, y0, y1, -0.9, 0, WHITE, { back: true, topColour: SNOW })
    if (near) ctx.paint.box(w, -0.07, 0.97, y1 - 0.35, y1 - 0.22, -0.97, 0.07, WHITE, { back: true })
  }
}

/** Low parts of the yard side, which nobody sees from a street. */
function lowParts({ ctx }) {
  for (const { u, v, top, colour } of [
    { u: [HALL.u[1] + 0.02, 19.5], v: [DEEP + 0.02, 34.3], top: 4.5, colour: DARK }, { u: [30.8, 34.8], v: [NEW.v[1], 72.8], top: 17.65, colour: GREY },
    { u: [26.3, NEW.u[0]], v: [64.8, 72.3], top: 5, colour: GREY },
  ]) {
    const ring = ringOf(at, { u, v })
    const sides = [[u[0], v[0]], [u[1], v[0]], [u[1], v[1]], [u[0], v[1]]]
    sides.forEach((p, i) => {
      const w = wall(p, sides[(i + 1) % 4])
      ctx.paint.poly([w.at(0, FOOT), w.at(w.length, FOOT), w.at(w.length, top), w.at(0, top)], [w.n[0], 0, w.n[1]], colour)
    })
    flatRoof(ctx, ring, top - 0.04, colour, { rim: 0.1, over: 0.05 })
    ctx.colliders.push({ ring })
  }
}

export function build(ctx, site) {
  const c = { ctx, site, near: !site.far, far: site.far, random: rng(site.id) }
  c.window = (w, ...list) => windowsOn(c, w, list)
  for (const part of [front, middle, yardSide, bay, hallSide, yard, newPart, roofs, lowParts]) part(c)
  const { u: [a, b], out } = MIDDLE
  for (const [u, v] of [[[0, 42.45], [0, DEEP]], [[a, b], [-out, 0]], [LINK.u, LINK.v], [HALL.u, HALL.v], [EAST.u, EAST.v], [STAIR.u, STAIR.v], [NEW.u, NEW.v]]) ctx.colliders.push({ ring: ringOf(at, { u, v }) })
  for (const [u, v, up, power] of LAMPS) {
    const [x, z] = at(u, v)
    ctx.field.add(x, up, z, '#ffe2b8', power, 13)
  }
}
