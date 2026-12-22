import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { columnAt, curtain, face, flat, flatRoof, footing, frontFrame, rectangle } from './parts/building.js'

// White restaurant building from 1969 on the bank opposite the old town, with a
// round pavilion that stands on columns towards the river. The map does not
// have the pavilion, so its place comes from the 3D building model.
export const ids = [30224211]
const [FLOOR, EAVE, UPPER, STAIR] = [3.1, 7.8, 11.7, 8.8]
const PAVILION = { s: -5.4, p: 30.6, r: 10 }
const SIDES = 28
const HALL = 36.7

const WHITE = rgb('#dcdad3')
const SHADE = rgb('#9b9a94')
const DARK = rgb('#3d4145')

const frameOf = (site) => frontFrame(site.ring, site.ring.length - 1)

/** Outline of the pavilion, for collisions and for the tests. */
export function pavilion(site, grow = 0) {
  const front = frameOf(site)
  return Array.from({ length: SIDES }, (_, k) => {
    const a = (k / SIDES) * Math.PI * 2
    const [x, , z] = front.at(PAVILION.s + Math.cos(a) * (PAVILION.r + grow), 0, -PAVILION.p + Math.sin(a) * (PAVILION.r + grow))
    return [x, z]
  }).reverse()
}

export const keepOut = (site) => [pavilion(site)]

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const { far } = site
  const random = rng(ids[0])
  const front = frameOf(site)
  const { base, low } = footing(site)
  const main = rectangle(front, 0, 30.6, 0, HALL)
  const [north, river] = [wallOf(main, 0), wallOf(main, 3)]

  main.forEach((_, i) => {
    const wall = wallOf(main, i)
    const L = wall.length
    if (i === 0) {
      lattice(ctx, wall, base, low, far)
    } else if (i === 3) {
      // Recessed ground floor, white band, long window, white band.
      face(ctx.plaster, wall, 0, L, low - 0.3, base + 0.3, SHADE)
      curtain(ctx, wall, { y0: base + 0.3, y1: base + FLOOR - 0.5, floors: 1, spandrel: 0, bay: 2.3, random, lit: 0.6, levels: [0.4, 0.9], far, d: -0.02 })
      curtain(ctx, wall, { y0: base + FLOOR + 0.9, y1: base + EAVE - 1.3, floors: 1, spandrel: 0, bay: 1.9, random, lit: 0.75, levels: [0.35, 0.85], run: 6, far, d: 0.1 })
      band(ctx, wall, 0, L, base + FLOOR - 0.5, base + FLOOR + 0.9)
      band(ctx, wall, 0, L, base + EAVE - 1.3, base + EAVE + 0.2)
    } else {
      face(ctx.plaster, wall, 0, L, low - 0.3, base + EAVE, WHITE)
      curtain(ctx, wall, { s0: 2, s1: L - 2, y0: base + FLOOR + 1.2, y1: base + EAVE - 1.6, floors: 1, spandrel: 0, bay: 2.2, random, lit: 0.3, far, d: 0.03 })
    }
  })
  flatRoof(ctx, main, base + EAVE, WHITE)
  const hall = rectangle(front, 18.9, 28.6, 6, 24.6)
  hall.forEach((_, i) => face(ctx.plaster, wallOf(hall, i), 0, wallOf(hall, i).length, base + EAVE, base + UPPER - 0.35, WHITE))
  flatRoof(ctx, hall, base + UPPER - 0.35, WHITE)

  // Terrace on the street side.
  const terrace = rectangle(front, 30.6, 38.4, 0, 31)
  terrace.forEach((_, i) => face(ctx.plaster, wallOf(terrace, i), 0, wallOf(terrace, i).length, low - 0.3, base + FLOOR, SHADE))
  flatRoof(ctx, terrace, base + FLOOR, WHITE, { rim: 0.5 })

  // Glass staircase at the corner where the pavilion joins.
  const stair = rectangle(front, -2.2, 1.7, 18.8, 24.6)
  stair.forEach((_, i) => {
    const wall = wallOf(stair, i)
    if (i % 2) curtain(ctx, wall, { y0: low, y1: base + STAIR - 0.5, floors: 4, spandrel: 0, bay: 1.3, random, lit: 0.9, levels: [0.5, 0.8], run: 5, far, d: 0.02 })
    else face(ctx.plaster, wall, 0, wall.length, low, base + STAIR - 0.5, WHITE)
  })
  flatRoof(ctx, stair, base + STAIR - 0.35, WHITE, { rim: 0.3 })
  const sign = { base: base + STAIR, s: -0.2, p: 21.6 }
  ctx.plaster.box(front, sign.s - 1.5, sign.s + 1.5, sign.base, sign.base + 2.6, -sign.p - 1.5, -sign.p + 1.5, DARK, { back: true })

  round(ctx, site, front, base, random, far)
  for (const [wall, s] of [[river, 6], [river, 14], [river, 22], [river, 30], [north, 5], [north, 12], [north, 19], [north, 26]]) {
    ctx.field.add(...wall.at(s, base + 3.2, 5.5), '#e8ecff', 34, 17)
  }
  ctx.bulbs.line([river.at(0, base + EAVE + 0.3, 0.2), river.at(river.length, base + EAVE + 0.3, 0.2)], 0.35, [2.4, 2.2, 3.4], 0.035)
}

const band = (ctx, wall, s0, s1, y0, y1) => ctx.plaster.box(wall, s0, s1, y0, y1, 0, 0.35, WHITE)

/** Concrete screen: four rows of deep square cells. */
function lattice(ctx, wall, base, low, far) {
  const L = wall.length
  face(ctx.plaster, wall, 0, L, low - 0.3, base + FLOOR, SHADE)
  face(ctx.plaster, wall, 0, L, base + FLOOR, base + EAVE, DARK)
  const [y0, y1] = [base + FLOOR, base + EAVE + 0.2]
  const [rows, columns] = [4, far ? 11 : 22]
  for (let r = 0; r <= rows; r++) ctx.plaster.box(wall, 0, L, y0 + ((y1 - y0) * r) / rows - 0.22, y0 + ((y1 - y0) * r) / rows + 0.22, 0, 0.5, WHITE)
  for (let k = 0; k <= columns; k++) {
    const s = Math.max(0.24, Math.min(L - 0.24, (L * k) / columns))
    ctx.plaster.box(wall, s - 0.24, s + 0.24, y0, y1, 0, 0.45, WHITE)
  }
}

function round(ctx, site, front, base, random, far) {
  const ring = pavilion(site)
  const wide = pavilion(site, 0.35)
  const centre = front.at(PAVILION.s, 0, -PAVILION.p)
  const levels = { slab: base + FLOOR - 0.5, sill: base + FLOOR + 0.5, head: base + EAVE - 1.9, top: base + EAVE - 0.1 }
  const [ox, , oz] = front.at(0, 0)
  // The pavilion reaches past the end of the hall, and its wall shows there.
  const inHall = (x, z) => (x - ox) * front.r[0] + (z - oz) * front.r[1] > 0.1 && -(x - ox) * front.n[0] - (z - oz) * front.n[1] < HALL
  ring.forEach((_, i) => {
    const wall = wallOf(ring, i)
    if ([0, wall.length].every((s) => inHall(wall.at(s, 0)[0], wall.at(s, 0)[2]))) return
    curtain(ctx, wall, { y0: levels.sill, y1: levels.head, floors: 1, spandrel: 0, bay: 1.2, random, lit: 0.85, levels: [0.55, 0.9], run: 6, far })
    const outer = wallOf(wide, i)
    for (const [a, b] of [[levels.slab, levels.sill], [levels.head, levels.top]]) {
      face(ctx.plaster, outer, 0, outer.length, a, b, WHITE)
      ctx.plaster.poly([outer.at(0, a), outer.at(outer.length, a), wall.at(wall.length, a), wall.at(0, a)], [0, -1, 0], WHITE)
      ctx.snow.poly([outer.at(0, b), outer.at(outer.length, b), wall.at(wall.length, b), wall.at(0, b)], [0, 1, 0], SNOW)
    }
    // Slender posts in front of the glass carry the scalloped roof band.
    if (i % 3 === 0) {
      ctx.plaster.box(outer, -0.12, 0.12, levels.slab, levels.top + 0.5, -0.05, 0.3, WHITE, { back: true })
      ctx.field.add(...outer.at(0, levels.slab - 1, 1.6), '#ffd6a0', 7, 9)
      ctx.field.add(...outer.at(0, levels.head + 0.8, 3.2), '#e8ecff', 13, 10)
    }
  })
  flat(ctx.snow, ring, levels.top, SNOW)
  const under = new THREE.CylinderGeometry(PAVILION.r, PAVILION.r, 0.3, SIDES)
  ctx.plaster.add(under, new THREE.Matrix4().makeTranslation(centre[0], levels.slab + 0.1, centre[2]), SHADE)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2
    const [x, , z] = front.at(PAVILION.s + Math.cos(a) * 7.5, 0, -PAVILION.p + Math.sin(a) * 7.5)
    if (inHall(x, z)) continue
    columnAt(ctx.plaster, [x, site.ground(x, z) - 0.5, z], levels.slab, 0.32, WHITE, far ? 6 : 14)
    ctx.colliders.push({ x, z, r: 0.45 })
  }
}
