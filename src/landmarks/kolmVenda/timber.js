import { rgb } from '../../geo/MeshBuilder.js'
import { SNOW } from '../../city/building.js'
import { railing } from '../parts/railing.js'

const TIMBER = rgb('#a87642')
const SLATS = rgb('#96683a')
const RAIL = rgb('#9a9ea2')
const SLAB = rgb('#d9d7d2')

/**
 * Glued beams and posts in front of a wall, from `x0` to `x1` for a viewer. `decks` are the heights of the balconies, and
 * the last one is the roof. A bay in `open` has no balcony, and one in `screens` has wooden slats too.
 */
export function timberFrame(ctx, wall, { x0, x1, bays, foot, decks, depth = 2.1, open = [], screens = [], far }) {
  const s = (x) => wall.length - x
  const width = (x1 - x0) / bays
  const box = (a, b, y0, y1, d0, d1, colour = TIMBER) => ctx.wood.box(wall, s(b), s(a), y0, y1, d0, d1, colour, { back: true })
  for (let k = 0; k <= bays; k++) {
    const x = Math.min(x1 - 0.17, Math.max(x0 + 0.17, x0 + k * width))
    box(x - 0.17, x + 0.17, foot, decks.at(-1), depth - 0.3, depth)
  }
  decks.forEach((y, n) => {
    const isRoof = n === decks.length - 1
    box(x0, x1, y - 0.42, y, depth - 0.26, depth - 0.04)
    for (let k = 0; k < bays; k++) {
      const [a, b] = [x0 + k * width, x0 + (k + 1) * width]
      const id = k + n
      if (open.includes(k) && !isRoof) continue
      box(a, b, y - 0.3, y - 0.08, 0, depth - 0.26, isRoof ? TIMBER : SLATS)
      if (isRoof) {
        ctx.snow.poly([[s(b), 0], [s(a), 0], [s(a), depth], [s(b), depth]].map(([p, d]) => wall.at(p, y + 0.03, d)), [0, 1, 0], SNOW)
        continue
      }
      railing(ctx, wall, { s0: s(b) + 0.17, s1: s(a) - 0.17, d: depth - 0.12, height: () => y, posts: 4, post: 0.02, top: 1.05, rails: [[0.1, 0.03], [1.05, 0.04]], bars: 0.2, colour: RAIL, far })
      if (!far && screens.includes(k) && id % 2) for (let x = a + 0.3; x < a + width * 0.45; x += 0.16) box(x, x + 0.06, y, decks[n + 1] - 0.42, depth - 0.2, depth - 0.12, SLATS)
    }
  })
}

/** White balcony on brackets, 3 m wide, in front of a door at `x`. */
export function balcony(ctx, wall, x, y, far) {
  const s = wall.length - x
  const [w, depth] = [1.55, 1.5]
  ctx.plaster.box(wall, s - w, s + w, y - 0.28, y, 0, depth, SLAB, { topColour: SNOW })
  railing(ctx, wall, { s0: s - w, s1: s + w, d: depth - 0.06, height: () => y, posts: 3, post: 0.02, top: 1.05, rails: [[1.05, 0.04]], bars: 0.2, colour: RAIL, far })
}
