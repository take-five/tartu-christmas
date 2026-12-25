import { shopSeed } from '../../city/facade/shopKinds.js'
import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { addOpening, measuredOpenings } from '../../rooms/front.js'
import { face, pane } from '../parts/building.js'
import { WIDE } from '../parts/glyphs.js'
import { lettering } from '../parts/lettering.js'
import { BLACK, FRAME, RED, STRIP, WHITE } from './look.js'

const LIME = [0.95, 1, 0.22]
const BOARD = rgb('#d9d9d4')
/** The glass corner has a black band between its two floors, and the canopy lies on it. */
const [BAND, UPPER, CANOPY] = [[2.75, 3.75], 7.4, { top: 9.1, reach: 4.6 }]

/** The openings of the rooms in the line of one wall, each with its place [a, b] along it. */
const openingsIn = (wall, rooms, ring, ground) => rooms.flatMap((room) => measuredOpenings(room, ring, ground)).flatMap((o) => {
  const places = o.ends[0].corners.map(([x, z]) => {
    const [x0, , z0] = wall.at(0, 0)
    return [(x - x0) * wall.r[0] + (z - z0) * wall.r[1], (x - x0) * wall.n[0] + (z - z0) * wall.n[1]]
  })
  if (places.some(([s, d]) => Math.abs(d) > 0.05)) return []
  const [a, b] = places.map(([s]) => s).sort((p, q) => p - q)
  return [{ ...o, a, b }]
}).sort((p, q) => p.a - q.a)

/** The front between `s0` and `s1` and between two heights, with the doors and windows of the hall. `draw(a, b, y0, y1)` makes the wall around them. `isUpper` is for the front of a floor above the street. */
export function openFront(ctx, wall, [s0, s1, y0, y1], draw, { rooms, ring, ground, far, colour = BLACK, isUpper }) {
  let s = s0
  for (const o of openingsIn(wall, rooms, ring, ground).filter(({ a, b, top, floor, opening }) => a > s0 - 0.01 && b < s1 + 0.01 && top > y0 && floor + opening.y < y1)) {
    if (o.a - s > 0.001) draw(s, o.a, y0, y1)
    draw(o.a, o.b, o.top, y1)
    addOpening(ctx, o, { ground, colour, near: !far, ...(isUpper && { foot: y0 }) })
    s = o.b
  }
  if (s1 - s > 0.001) draw(s, s1, y0, y1)
}

/**
 * The glass corner at Aleksandri street with the doors to floor 1, from an evening photo of Tõnu Tunnel on
 * https://www.kta.ee/kvartal. `riia` is its wall to Riia street, and the last `side` metres of `aleksandri` belong to it.
 */
export function glassCorner(ctx, riia, aleksandri, side, room) {
  const { far, ground } = room
  const [x, , z] = riia.at(0, 0, 1)
  const low = ground(x, z) - 0.6
  const A = aleksandri.length
  for (const [wall, s0, s1] of [[riia, 0, riia.length], [aleksandri, A - side, A]]) {
    openFront(ctx, wall, [s0, s1, low, BAND[0]], (a, b, y0, y1) => face(ctx.plaster, wall, a, b, y0, y1, BLACK), room)
    face(ctx.plaster, wall, s0, s1, BAND[0], BAND[1], BLACK)
    pane(ctx, wall, s0, s1, BAND[1], UPPER, shopSeed('empty', 0.3), 0.7)
    if (!far) for (let k = 0; k <= 5; k++) {
      const s = s0 + ((s1 - s0) * k) / 5
      ctx.metal.box(wall, s - 0.04, s + 0.04, BAND[1], UPPER, 0, 0.08, FRAME)
    }
    if (!far) for (const y of [BAND[1] + 1.8]) ctx.metal.box(wall, s0, s1, y - 0.03, y + 0.03, 0, 0.06, FRAME)
    ctx.field.add(...wall.at((s0 + s1) / 2, 2.2, 2.6), '#fff0de', 26, 13)
    const up = [0, 1, 0]
    ctx.snow.poly([[s0, 0], [s1, 0], [s1, CANOPY.reach], [s0, CANOPY.reach]].map(([s, d]) => wall.at(s, CANOPY.top + 0.02, d)), up, SNOW)
  }
  // The canopy goes around the corner. The wall to Aleksandri street ends where the wall to Riia street starts.
  const { reach, top } = CANOPY
  ctx.plaster.box(riia, -reach, riia.length, UPPER, top, 0, reach, BLACK)
  ctx.plaster.box(aleksandri, A - side, A, UPPER, top, 0, reach, BLACK)
  const strip = (wall, s, d, along) => {
    const [p, q] = along ? [0.8, 0.05] : [0.05, 0.8]
    ctx.glow.poly([[s - p, d - q], [s + p, d - q], [s + p, d + q], [s - p, d + q]].map(([a, e]) => wall.at(a, UPPER - 0.01, e)), [0, -1, 0], STRIP)
  }
  if (!far) for (let k = 0; k < 9; k++) strip(riia, -3.4 + k * 1.3, 0.9 + ((k * 7) % 5) * 0.65, k % 3 > 0)
  if (!far) for (let k = 0; k < 5; k++) strip(aleksandri, A - side + 1 + k * 1.3, 1 + ((k * 3) % 4) * 0.8, k % 2 > 0)
  const name = { y: 7.85, height: 0.85, width: 5, weight: 0.11, d: reach + 0.02, depth: 0.08, colour: LIME, font: WIDE, sides: !far }
  lettering(ctx.glow, riia, 'kvartal', { ...name, s: 1.4 })
  lettering(ctx.glow, aleksandri, 'kvartal', { ...name, s: A - side / 2 })
  // The white board with the two largest shops, at the end of the canopy.
  const edge = A - side
  ctx.plaster.box(aleksandri, edge - 0.2, edge, 3.2, UPPER, 0.1, reach, BOARD, { back: true })
  const board = { n: aleksandri.r.map((v) => -v), r: aleksandri.n, at: (s, y, d = 0) => aleksandri.at(edge - 0.2 - d, y, s) }
  lettering(ctx.glow, board, 'H&M', { s: reach / 2, y: 5.5, height: 1.3, width: 2.5, weight: 0.17, lean: 0.2, d: 0.02, depth: 0.05, colour: RED, sides: false })
  if (far) return
  face(ctx.plaster, board, 0.5, reach - 0.4, 3.5, 5.1, BLACK, 0.01)
  lettering(ctx.glow, board, 'MAKSIMARKET', { s: reach / 2, y: 4.1, height: 0.4, width: 3.1, weight: 0.17, d: 0.02, depth: 0.03, colour: WHITE, sides: false })
}
