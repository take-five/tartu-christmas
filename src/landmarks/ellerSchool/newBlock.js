import { SNOW } from '../../city/building.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { curtain, face, flatRoof } from '../parts/building.js'
import { windowWall } from '../parts/windowWall.js'
import { EYE, FLOOR, LINK, NEW, NICHE, at, frame, ringOf, wallFrom } from './plan.js'

export const BRICK = rgb('#86604f')
export const DARK = rgb('#3b2a24')
export const CONCRETE = rgb('#8f8d88')
const RUST = [rgb('#97532f'), rgb('#8a4a29'), rgb('#a35c33')]
const HOLE = rgb('#3f2016')
const ROOF = rgb('#4a4543')

// Openings as [left, right, bottom, top] in metres from the left end of the wall and from EYE, measured in the panorama from 2016.
const EAST = [
  [6.9, 10.6, [[1.1, 2.4, 7.7, 9.1], [4, 5.2, 6.95, 9], [6.2, 7.25, 7.75, 9], [9.5, 11, 7.5, 9.1], [13.8, 15.05, 7.75, 9.1], [17.35, 18.55, 7.05, 9.1], [20, 20.7, 9.2, 10.15]]],
  [3, 6.9, [[1.3, 3.1, 3.5, 5.4], [5.3, 6.8, 3.9, 5.45], [8.4, 9.4, 4, 5], [10.85, 12, 3.1, 5.3], [14.6, 16.2, 3.8, 5.35], [17.35, 18.55, 3.8, 5.05], [20, 21, 5.55, 6.85]]],
  [-0.55, 3, [[3.65, 4.7, 0.9, 2.2], [8.2, 9.4, 0.2, 1.5], [10.85, 12.45, 0.15, 2], [14.1, 15.35, 0.75, 2], [17.1, 19, -0.5, 2.1, 'door']]],
]
const SOUTH_HIGH = [[12.1, 13.5, 8.4, 9.45], [17.95, 19.4, 7.15, 9.4], [21.6, 22.8, 7.8, 9.1], [26.2, 27, 8.2, 9]]
const SOUTH_LOW = [[23.5, 24.2, 0.9, 1.75], [26, 27.4, 2.15, 3.5]]
const GLASS = [3.35, 5.9]

const opening = ([a, b, y0, y1, door], shift = 0) => ({ x: (a + b) / 2 + shift, w: b - a, y: y0, h: y1 - y0, ...(door && { solid: DARK }) })

/** Block of dark brick from 2014 with windows in no order, and a screen of rusted steel with holes around its roof. */
export function newBlock(ctx, { ground, far, random }) {
  const look = { far, random, frame: DARK, panes: 'side', lit: 0.45 }
  const top = NEW.brick - EYE
  const { s1, t0 } = NEW
  const foot = (a, b) => Math.min(ground(...at(...a)), ground(...at(...b))) - EYE - 0.5
  const [south, east, north, west] = [[[0, 0], [s1, 0]], [[s1, 0], [s1, t0]], [[s1, t0], [0, t0]], [[0, t0], [0, 0]]].map(([a, b]) => ({ ...wallFrom(a, b), low: foot(a, b) }))
  const flush = (wall, x0, x1, y0, y1, openings) => windowWall(ctx, wall, [x0, x1, y0, y1], openings, BRICK, look)

  ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.55)
  for (const [y0, y1, list] of EAST) flush(east, 0, east.length, y0, y1, list.map((o) => opening(o)))
  // No photo shows the walls to the north and to the west from close by. Their windows are a guess, like those in the east.
  for (const [y0, y1, list] of EAST) flush(north, 0, north.length, y0, y1, list.filter((o) => !o[4]).map((o) => opening(o, 2.6)))
  EAST.slice(0, 2).forEach(([y0, y1, list]) => flush(west, 0, west.length, y0, y1, list.map(([a, b, ...y]) => opening([west.length - b, west.length - a, ...y]))))
  flush(west, 0, west.length, -0.55, 3, [])
  for (const wall of [east, north, west]) {
    face(ctx.plaster, wall, 0, wall.length, 10.6, top, BRICK)
    if (wall.low < -0.55) face(ctx.plaster, wall, 0, wall.length, wall.low, -0.55, CONCRETE, 0.02)
  }
  flush(south, 0, south.length, GLASS[1], top, SOUTH_HIGH.map((o) => opening(o)))
  flush(south, NICHE.s1, south.length, -0.55, GLASS[1], SOUTH_LOW.map((o) => opening(o)))
  face(ctx.plaster, south, 0, south.length - NICHE.s1, south.low, -0.55, CONCRETE, 0.02)
  const [a, b] = [south.length - NICHE.s1, south.length - LINK.s1]
  face(ctx.plaster, south, a, b, NICHE.top - EYE, GLASS[0], BRICK)
  // The glass hall hides this part.
  face(ctx.plaster, south, b, south.length, south.low, GLASS[1], BRICK)
  niche()
  ctx.plaster.surface = 0
  for (const wall of [east, north, west, south]) if (!far) ctx.metal.box(wall, -0.1, wall.length + 0.1, top - 0.02, top + 0.1, 0, 0.12, DARK)
  screen()
  roof()

  /** Glass on three sides below the first floor, with the doors in it. */
  function niche() {
    const back = wallFrom([LINK.s1, NICHE.t0], [NICHE.s1, NICHE.t0])
    const side = wallFrom([NICHE.s1, NICHE.t0], [NICHE.s1, 0])
    const [y0, y1] = [FLOOR - EYE, NICHE.top - EYE]
    face(ctx.plaster, side, 0, side.length, y0 - 0.5, y1, BRICK)
    ctx.plaster.surface = 0
    curtain(ctx, back, { y0, y1, floors: 1, spandrel: 0, bay: 1.1, random, lit: 1, levels: [0.75, 1], colour: DARK, shelves: false, far })
    curtain(ctx, south, { s0: a, s1: b, y0: GLASS[0], y1: GLASS[1], floors: 1, spandrel: 0, bay: 1.1, random, lit: 1, levels: [0.6, 0.85], colour: DARK, shelves: false, far, d: -0.12 })
    const deep = ringOf(LINK.s1, NICHE.s1, NICHE.t0, 0)
    ctx.paint.poly(deep.map(([x, z]) => [x, NICHE.top, z]), [0, -1, 0], CONCRETE)
    ctx.field.add(...frame.at(20.5, NICHE.top - 0.5, -1.4), '#ffdcae', 12, 9)
    if (far) return
    for (const s of [19.4, 21.6]) ctx.glow.box(frame, s - 0.12, s + 0.12, NICHE.top - 0.05, NICHE.top - 0.01, -1.5, -1.26, [2.6, 2.1, 1.4], { back: true })
    // The reveals of the glass band.
    for (const [y, up] of [[GLASS[0], 1], [GLASS[1], -1]]) ctx.metal.poly([south.at(a, y, -0.12), south.at(b, y, -0.12), south.at(b, y, 0), south.at(a, y, 0)], [0, up, 0], DARK)
  }

  function screen() {
    const [y0, y1] = [top + 0.1, NEW.screen - EYE]
    const PLATE = 1.24
    for (const wall of [south, east, north, west]) {
      const count = far ? 1 : Math.round(wall.length / PLATE)
      const w = wall.length / count
      for (let k = 0; k < count; k++) {
        const [p, q] = [k * w, (k + 1) * w]
        const colour = RUST[Math.floor(random() * 3)]
        const n = [wall.n[0], 0, wall.n[1]]
        ctx.metal.poly([wall.at(p, y0, 0.05), wall.at(q, y0, 0.05), wall.at(q, y1, 0.05), wall.at(p, y1, 0.05)], n, colour)
        ctx.metal.poly([wall.at(p, y0, -0.02), wall.at(q, y0, -0.02), wall.at(q, y1, -0.02), wall.at(p, y1, -0.02)], n.map((v) => -v), RUST[1])
        if (far) continue
        face(ctx.metal, wall, p - 0.015, p + 0.015, y0, y1, HOLE, 0.062)
        // Real plates have thousands of small holes. These few make the same uneven pattern from the courtyard.
        for (let i = 0; i < 7; i++) {
          const [s, y, size] = [p + 0.12 + random() * (w - 0.34), y0 + 0.12 + random() * (y1 - y0 - 0.5), 0.05 + random() * 0.07]
          face(ctx.metal, wall, s, s + size, y, y + size * 2.4, HOLE, 0.062)
        }
      }
      ctx.snow.box(wall, 0, wall.length, y1, y1 + 0.04, -0.03, 0.06, SNOW, { back: true })
    }
  }

  /** The middle of the roof is as high as the screen, and three roof lights stand on it. */
  function roof() {
    flatRoof(ctx, ringOf(0.1, s1 - 0.1, t0 + 0.1, -0.1), NEW.brick, ROOF, { rim: 0.1, over: 0 })
    const [p, q, r, u] = [1, 21.4, -19.3, -6.4]
    const high = NEW.screen - 0.35
    for (const [m, n] of [[[p, u], [q, u]], [[q, u], [q, r]], [[q, r], [p, r]], [[p, r], [p, u]]]) {
      const wall = wallFrom(m, n, 0)
      face(ctx.metal, wall, 0, wall.length, NEW.brick, high, ROOF)
    }
    flatRoof(ctx, ringOf(p, q, r, u), high, ROOF, { rim: 0.15, over: 0.05 })
    if (!far) for (const s of [5, 11, 17]) ctx.metal.box(frame, s - 0.7, s + 0.7, high, high + 0.6, -13.5, -12.3, CONCRETE, { back: true, topColour: SNOW })
  }
}
