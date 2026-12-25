import { rgb } from '../../geo/MeshBuilder.js'
import { columnAt, curtain, face, frontFrame } from '../parts/building.js'
import { lettering } from '../parts/lettering.js'
import { CAFE, COLUMNS, GROUND, Y, atRiver } from './plan.js'

const CONCRETE = rgb('#b5b3ae')
const WHITE = rgb('#dddcd8')
const STONE = rgb('#3b4148')
const FRAME = rgb('#22252a')
/** Walls of `GROUND`, by the corner that they start from. */
const [CORE_END, CORE_BACK, CAFE_END, CAFE_FRONT, CAFE_SIDE, LOW, STREET] = [2, 3, 4, 5, 6, 7, 8]
const DARK = [CORE_END, CORE_BACK, CAFE_SIDE]
/** Parts of the wall to the street that are not glass, in metres from the corner at the bridge. */
const STREET_WALLS = [[0, 2.5], [5, 17.5], [21.5, 39], [84, 94]]

export function groundFloor(ctx, { low, far, random }) {
  ctx.colliders.push({ ring: GROUND })
  GROUND.forEach((_, i) => {
    const wall = frontFrame(GROUND, i)
    const glass = (s0, s1, lit, levels, behind = 'office') => curtain(ctx, wall, { s0, s1, y0: low + 0.55, y1: Y.soffit, floors: 1, spandrel: 0, bay: 1.35, random, lit, levels, run: 5, colour: FRAME, far, d: 0.02, behind })
    face(ctx.paint, wall, 0, wall.length, low, Y.soffit, STONE)
    if (DARK.includes(i)) return
    if (i === CAFE_FRONT || i === CAFE_END) return glass(0.1, wall.length - 0.1, 1, [0.75, 1], ['cafe'])
    // A blind wall is beside the corner at the bridge.
    if (i === LOW) return glass(0.3, wall.length - 9, 0.7, [0.4, 0.8])
    if (i === STREET) return street(ctx, wall, glass, low)
    glass(0.3, wall.length - 0.3, 0.4, [0.35, 0.8])
  })
  for (const [x, z] of COLUMNS) {
    columnAt(ctx.plaster, [x, low, z], Y.soffit, 0.4, CONCRETE, far ? 6 : 14)
    ctx.colliders.push({ x, z, r: 0.4 })
  }
  for (let u = CAFE.from + 5; u < CAFE.to; u += 10) {
    const [x, z] = atRiver(u, 1.5)
    ctx.field.add(x, Y.soffit - 0.7, z, '#ffd9a0', 9, 7)
  }
}

/** The entrance from the street is beside a white concrete wall with the name. */
function street(ctx, wall, glass, low) {
  let from = 0
  for (const [a, b] of [...STREET_WALLS, [wall.length, wall.length]]) {
    if (a > from) from === 17.5 ? glass(from, a - 0.05, 1, [0.6, 0.9], ['hall']) : glass(from, a - 0.05, 0.4, [0.4, 0.9])
    from = b
  }
  // The edge of the white wall leans, so that its upper end is longer.
  const corner = (s, y) => wall.at(s, y, 0.08)
  ctx.plaster.poly([corner(21.5, low), corner(31, low), corner(39, Y.soffit), corner(21.5, Y.soffit)], [wall.n[0], 0, wall.n[1]], WHITE)
  lettering(ctx.paint, wall, 'DELTA', { s: 26.5, y: Y.soffit - 1.25, height: 0.6, width: 3.6, weight: 0.13, d: 0.09, depth: 0.03, colour: FRAME, sides: false })
  const [x, , z] = wall.at(24, 0, 2)
  ctx.field.add(x, Y.soffit - 0.6, z, '#fff0d8', 9, 6)
}
