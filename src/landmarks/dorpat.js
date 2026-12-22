import { rgb } from '../geo/MeshBuilder.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { curtain, face, flatRoof, footing, frontFrame, punched, rectangle, sign } from './parts/building.js'

// Hotel by the river: a dark panel front, a rounded corner with bands of
// windows, a long glass side and a restaurant on the ground floor.
export const ids = [30234913]
const [ROOF, UPPER, GROUND, FLOORS] = [20.4, 22.3, 3.9, 6]
const PANEL = rgb('#2d3337')
const BRICK = rgb('#6b4436')
const STEEL = rgb('#59626a')

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const { far } = site
  const random = rng(ids[0])
  const { base, low } = footing(site)
  const { ring } = site
  const walls = ring.map((_, i) => wallOf(ring, i))
  const main = walls.reduce((best, w) => (w.n[0] < -0.5 && w.n[1] < -0.5 && w.length > 25 ? w : best), walls[0])
  const [y0, y1] = [base + GROUND, base + ROOF - 0.4]

  for (const wall of walls) {
    const L = wall.length
    face(ctx.plaster, wall, 0, L, low - 0.4, base + 0.3, STEEL)
    const riverside = wall.n[0] > 0.6 && wall.n[1] < -0.5
    if (wall === main) {
      face(ctx.plaster, wall, 0, 4.2, base + 0.3, base + ROOF - 0.4, BRICK)
      curtain(ctx, wall, { s0: 1.6, s1: 3, y0, y1, floors: FLOORS, spandrel: 0.4, random, lit: 0.3, levels: [0.3, 0.7], colour: STEEL, far, d: 0.02 })
      punched(ctx, wall, { s0: 4.2, s1: L, y0, y1, floors: FLOORS, bay: 2.85, width: 1.5, height: 1.65, sill: 0.62, random, lit: 0.42, levels: [0.3, 0.85], colour: PANEL, frame: STEEL, far })
      restaurant(ctx, wall, 4.2, L, base, random, far)
    } else if (riverside) {
      restaurant(ctx, wall, 0, L, base, random, far)
      curtain(ctx, wall, { y0, y1, floors: FLOORS, spandrel: 0.34, bay: 1.7, random, lit: 0.36, levels: [0.3, 0.8], run: 2, drapes: true, colour: STEEL, far })
      // Metal fins below the roof.
      if (!far) for (let s = 1; s < L; s += 1.7) ctx.metal.box(wall, s - 0.05, s + 0.05, base + ROOF - 0.5, base + ROOF - 0.35, 0, 0.9, STEEL)
    } else if (L < 3) {
      // The corner is round and has one window band per floor.
      restaurant(ctx, wall, 0, L, base, random, far)
      curtain(ctx, wall, { y0, y1, floors: FLOORS, spandrel: 0.4, bay: 3, random, lit: 0.4, levels: [0.3, 0.8], colour: PANEL, far })
    } else {
      punched(ctx, wall, { y0: base + 0.3, y1, floors: FLOORS + 1, bay: 3.2, width: 1.3, height: 1.6, sill: 0.7, random, lit: 0.35, levels: [0.3, 0.8], colour: BRICK, frame: STEEL, far })
    }
  }
  flatRoof(ctx, ring, base + ROOF - 0.4, STEEL, { rim: 0.4, over: 0.3 })
  // The top floor stands back from the edges.
  const upper = rectangle(frontFrame(ring, walls.indexOf(main)), 13.5, 27, 6, 67)
  upper.forEach((_, i) => face(ctx.plaster, wallOf(upper, i), 0, wallOf(upper, i).length, base + ROOF - 0.4, base + UPPER - 0.3, STEEL))
  flatRoof(ctx, upper, base + UPPER - 0.3, STEEL, { rim: 0.3 })

  sign(ctx, main, { s: 17, y: base + ROOF + 0.7, height: 1.25, count: 12, breakAt: 6, gap: 0.3, glow: [1.1, 0.03, 0.03], d: 0.1 })
}

/** Ground floor glass with an icicle garland above it. */
function restaurant(ctx, wall, s0, s1, base, random, far) {
  curtain(ctx, wall, { s0, s1, y0: base + 0.3, y1: base + GROUND - 0.3, floors: 1, spandrel: 0, bay: 2.4, random, lit: 1, levels: [0.7, 1], run: 6, colour: STEEL, far })
  ctx.plaster.box(wall, s0, s1, base + GROUND - 0.35, base + GROUND, 0, 0.3, PANEL)
  if (s1 - s0 < 3) return
  const count = Math.floor((s1 - s0) / 0.3)
  for (let k = 0; k < count; k++) {
    const s = s0 + (k + 0.5) * 0.3
    const drop = 0.25 + 0.55 * random()
    ctx.bulbs.line([wall.at(s, base + GROUND - 0.36, 0.34), wall.at(s, base + GROUND - 0.36 - drop, 0.34)], 0.16, [3.4, 2, 0.8], 0.03, 0.15)
  }
  for (let s = s0 + 3; s < s1; s += 6) ctx.field.add(...wall.at(s, base + GROUND - 1, 1.8), '#ffb765', 9, 10)
}
