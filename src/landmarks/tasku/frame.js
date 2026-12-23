import { rgb } from '../../geo/MeshBuilder.js'
import { wallOf } from '../../city/facade.js'
import { face, flatRoof } from '../parts/building.js'
import { poster } from '../parts/shapes.js'
import { FRAME_FRONT, FRAME_SOUTH, ROOF } from './plan.js'
import { darkGlass, frameSide } from './turuFront.js'
import { posterLamp } from './names.js'

const TOP = 24.5
const WALLS = [FRAME_SOUTH, FRAME_FRONT, FRAME_FRONT + 1]
export const isFrame = (i) => WALLS.includes(i)
const CONCRETE = rgb('#a5a49d')
const STEEL = rgb('#5d6972')

/** Concrete frame that stands out from the corner, with a lit picture between its posts. */
export function frame(ctx, ring, { base, low, far, random }) {
  const top = base + TOP
  for (const i of WALLS) {
    const wall = wallOf(ring, i)
    const L = wall.length
    face(ctx.plaster, wall, 0, L, low - 0.4, top, CONCRETE)
    if (!far) for (let y = base + 3.6; y < top; y += 3.6) face(ctx.plaster, wall, 0, L, y, y + 0.05, STEEL, 0.01)
    if (i === FRAME_SOUTH) frameSide(ctx, wall, { base })
    if (i !== FRAME_FRONT) continue
    darkGlass(ctx, wall, { s0: 1, s1: L - 1, y0: base + 0.2, y1: top - 1.4, floors: 6, spandrel: 0.1, lit: 0.08, random, d: 0.03, far })
    // The photo of 2026 has the picture lower than the photo of the opening years.
    poster(ctx, wall, { s0: 0.7, s1: L - 0.7, y0: base + 6, y1: base + 16, d: 0.1, picture: 'ball' })
    posterLamp(ctx, wall, { s0: 0.9, s1: L - 0.9, y: base + 16.4, d: 0.1, steel: STEEL, far })
    ctx.field.add(...wall.at(L / 2, base + 13, 3), '#d9d8ff', 10, 12)
  }
  const [a, b, c, d] = [13, 12, 11, 10].map((i) => ring[i])
  flatRoof(ctx, [d, c, b, a], top - 0.3, CONCRETE, { rim: 0.3, over: 0.02 })
  // The back of the frame shows above the roof.
  const back = wallOf([a, d], 0)
  face(ctx.plaster, back, 0, back.length, base + ROOF - 1, top, CONCRETE)
}
