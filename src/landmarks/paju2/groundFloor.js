import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { offset } from '../../geo/polygon.js'
import { face, pane, plainSeed } from '../parts/building.js'
import { facing } from '../parts/windowWall.js'
import { SOUTH_EAST, SOUTH_WEST, TOWER, WEST, Y } from './plan.js'
import { SLAT, slats } from './slats.js'
import { wallOf } from './tower.js'

export const CONCRETE = { colour: rgb('#a29d98'), surface: surfaceValue(SURFACE.plaster, 0.7) }
const FRAME = rgb('#24272b')
const SOFFIT = rgb('#6d6f73')
/** The glass stands this far behind the storeys above. */
const BACK = 1.2
const FLUSH = 0.25
const FLOOR = 0.95

/** Place [x, z] behind wall `i`, at `x` metres from its left end for a viewer. */
function placeOf(i, x, depth) {
  const wall = wallOf(i, 0)
  const [a, , c] = wall.at(wall.length - x, 0, -depth)
  return [a, c]
}

/** Outline of the ground floor, from the garage around the south corner to the garage. The corner itself is open and has a column. */
function outline() {
  const inner = offset(TOWER, -BACK)
  return [
    placeOf(WEST, 0, FLUSH), placeOf(WEST, 10.7, FLUSH), placeOf(WEST, 10.7, BACK), inner[0],
    placeOf(SOUTH_WEST, 23.5, BACK), placeOf(SOUTH_EAST, 4.5, BACK), placeOf(SOUTH_EAST, 12.6, BACK),
    placeOf(SOUTH_EAST, 12.6, FLUSH), placeOf(SOUTH_EAST, 17.5, FLUSH),
  ]
}
/** What each side of the outline is. The doors [from, to] are guesses, except the one to the south-east. */
const SIDES = [
  { kind: 'slats' }, { kind: 'dark' }, { kind: 'glass', doors: [1.6, 3.5] }, { kind: 'glass', doors: [11, 13] },
  { kind: 'glass' }, { kind: 'glass', doors: [4.8, 7.4] }, { kind: 'dark' }, { kind: 'dark' },
]
const COLUMNS = [[SOUTH_WEST, 0.4], [SOUTH_WEST, 7.2], [SOUTH_WEST, 13.7], [SOUTH_WEST, 20.2], [SOUTH_EAST, 0.4], [SOUTH_EAST, 8.4]]
const LAMPS = [[WEST, 14], [SOUTH_WEST, 4], [SOUTH_WEST, 12], [SOUTH_WEST, 20], [SOUTH_EAST, 3], [SOUTH_EAST, 10]]

export function groundFloor(ctx, { base, foot, far, random }) {
  const points = outline()
  ctx.colliders.push({ ring: [...points, TOWER[2], TOWER[1]] })
  ctx.metal.poly(TOWER.map(([x, z]) => [x, base + Y.skirt, z]), [0, -1, 0], SOFFIT)
  SIDES.forEach(({ kind, doors }, i) => {
    const wall = facing(points[i], points[i + 1], base)
    if (kind === 'glass') return glass(ctx, wall, { doors, foot, far, random })
    ctx.plaster.surface = CONCRETE.surface
    if (kind === 'dark') return face(ctx.metal, wall, 0, wall.length, foot, Y.skirt, SLAT)
    const window = [5.2, 9.4, 2.1, 3.1]
    face(ctx.plaster, wall, 0, wall.length, foot, Y.skirt, CONCRETE.colour)
    pane(ctx, wall, wall.length - window[1], wall.length - window[0], window[2], window[3], plainSeed(random, false), 0.8, 0.03)
    slats(ctx, wall, [0, wall.length], [1.1, () => Y.skirt - 0.1], { far, free: [window], bay: 2.6 })
  })
  for (const [i, x] of COLUMNS) {
    const wall = wallOf(i, base)
    const s = wall.length - x
    ctx.metal.box(wall, s - 0.3, s + 0.3, foot, Y.skirt, -0.7, -0.1, FRAME, { back: true })
    const [a, b] = placeOf(i, x, 0.4)
    ctx.colliders.push({ x: a, z: b, r: 0.4 })
  }
  for (const [i, x] of LAMPS) {
    const wall = wallOf(i, base)
    ctx.field.add(...wall.at(wall.length - x, 3.6, 0.6), '#ffdfb8', 13, 11)
    ctx.glow.poly([[-0.5, -0.4], [0.5, -0.4], [0.5, -0.55], [-0.5, -0.55]].map(([s, d]) => wall.at(wall.length - x + s, Y.skirt - 0.02, d)), [0, -1, 0], [4, 3.3, 2.4])
  }
}

function glass(ctx, wall, { doors, foot, far, random }) {
  const L = wall.length
  face(ctx.metal, wall, 0, L, foot, FLOOR, FRAME)
  const bays = Math.max(2, Math.round(L / 1.5))
  const step = L / bays
  for (let k = 0; k < bays; k++) pane(ctx, wall, k * step, (k + 1) * step, FLOOR, Y.skirt, plainSeed(random, false), random.range(0.5, 0.85))
  if (far) return
  const bar = (s0, s1, y0, y1, d = 0.07) => ctx.metal.box(wall, s0, s1, y0, y1, 0, d, FRAME)
  for (let k = 0; k <= bays; k++) bar(Math.max(0, k * step - 0.035), Math.min(L, k * step + 0.035), FLOOR, Y.skirt)
  bar(0, L, 3.2, 3.28, 0.06)
  if (!doors) return
  const [a, b] = [L - doors[1], L - doors[0]]
  for (const s of [a, (a + b) / 2, b]) bar(s - 0.06, s + 0.06, foot, 3.2, 0.12)
  bar(a, b, 3.1, 3.24, 0.12)
  for (const s of [(a + b) / 2 - 0.2, (a + b) / 2 + 0.14]) ctx.metal.box(wall, s, s + 0.05, 1.6, 2.6, 0.08, 0.16, SOFFIT)
}
