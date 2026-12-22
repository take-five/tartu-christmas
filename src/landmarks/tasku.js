import { rgb } from '../geo/MeshBuilder.js'
import { wallOf } from '../city/facade.js'
import { simplify } from '../geo/polygon.js'
import { rng } from '../random.js'
import { curtain, face, flatRoof, footing, punched, sign } from './parts/building.js'

// Shopping centre with a long curved glass front towards the street. The south
// side has light stone panels and a tall stone slab at the corner.
export const ids = [30237894]
const [ROOF, FLOORS] = [23.5, 5]
const STONE = rgb('#a69e90')
const STEEL = rgb('#5d6972')

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const { far } = site
  const random = rng(ids[0])
  const { base, low } = footing(site)
  const ring = simplify(site.ring, 0.15)
  const walls = ring.map((_, i) => wallOf(ring, i))
  const floor = ROOF / FLOORS

  for (const wall of walls) {
    const L = wall.length
    face(ctx.plaster, wall, 0, L, low - 0.4, base + 0.2, STEEL)
    const [glass, south] = [wall.n[0] < -0.3 && wall.n[1] < 0.6 || wall.n[1] < -0.75, wall.n[0] < 0 && L > 25]
    if (glass) {
      curtain(ctx, wall, { y0: base + 0.2, y1: base + floor, floors: 1, spandrel: 0, bay: 2, random, lit: 0.9, levels: [0.7, 1.1], run: 5, colour: STEEL, far })
      curtain(ctx, wall, { y0: base + floor, y1: base + ROOF - 0.5, floors: FLOORS - 1, spandrel: 0.25, bay: 2, random, lit: 0.4, levels: [0.3, 0.8], run: 6, colour: STEEL, far })
    } else if (south) {
      // Lit shop floors behind glass, with a stone panel in the middle of the wall.
      curtain(ctx, wall, { y0: base + 0.2, y1: base + floor, floors: 1, spandrel: 0, bay: 2.4, random, lit: 0.9, levels: [0.7, 1.1], run: 5, colour: STEEL, far })
      curtain(ctx, wall, { y0: base + floor, y1: base + ROOF - 0.5, floors: FLOORS - 1, spandrel: 0.25, bay: 2.4, random, lit: 0.35, levels: [0.3, 0.8], run: 6, colour: STEEL, far })
      ctx.plaster.box(wall, L * 0.35, L * 0.92, base + floor + 0.6, base + floor * 3.1, 0, 0.4, STONE)
    } else {
      punched(ctx, wall, { y0: base + 0.2, y1: base + ROOF - 0.5, floors: FLOORS, bay: 5, width: 2.2, height: 1.5, sill: 1.5, random, lit: 0.25, colour: STONE, far })
    }
    if (glass || south) for (let s = 5; s < L; s += 9) ctx.field.add(...wall.at(s, base + 2.8, 2.2), '#ffe0b6', 13, 13)
  }
  flatRoof(ctx, ring, base + ROOF - 0.5, STEEL, { rim: 0.5, over: 0.15 })

  // Corner slab, taller than the glass, next to the entrance.
  const corner = walls.reduce((best, w) => (w.at(0, 0)[0] < best.at(0, 0)[0] ? w : best))
  const slab = walls.find((w) => w.length > 5 && w.length < 10 && w.n[0] < -0.5 && w.n[1] < 0) ?? corner
  ctx.plaster.box(slab, 0.4, Math.min(slab.length - 0.4, 6), low - 0.4, base + ROOF + 0.9, -0.4, 0.5, STONE, { back: true })

  const front = walls.filter((w) => w.n[0] < -0.6 && w.n[1] < -0.3 && w.length > 3)
  const board = front.at(-1)
  sign(ctx, board, { s: board.length / 2, y: base + ROOF + 0.3, height: 1.7, count: 5, gap: 0.3, glow: [0.25, 0.75, 0.8], d: -1 })
}
