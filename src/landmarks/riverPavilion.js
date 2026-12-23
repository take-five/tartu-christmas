import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { curtain, face, flat, footing, rectangle } from './parts/building.js'
import { railing } from './parts/railing.js'
import { disc } from './parts/shapes.js'
import { chairStack, deckBoards, slats } from './parts/summerCafe.js'

// The middle one of the three summer pavilions at Vabaduse pst 1c. No source gives the name of the cafe that uses it
// today, so it has only the ring that hangs on its end. The form is from aerial and street photos.
// That it is closed in winter is a guess.
export const ids = [720196528]
const ROOF = 3.2

const DARK = rgb('#2b2a29')
const RIB = rgb('#3b3937')
const TIMBER = rgb('#a5794c')
const BEIGE = rgb('#b9a98f')
const DECK = rgb('#8a6a4b')
const CHAIR = rgb('#6f5a45')
const RING = [1.2, 1, 0.7]

export const keepOut = (site) => [rectangle(wallOf(site.ring, 0), 0.6, 3, -0.9, 0)]

export function build(ctx, site) {
  const { ring, far, ground } = site
  ctx.colliders.push({ ring })
  const random = rng(ids[0])
  const { base, low } = footing(site)
  const top = base + ROOF
  const [front, end, , other] = ring.map((_, i) => wallOf(ring, i))
  ring.forEach((_, i) => {
    const wall = wallOf(ring, i)
    face(ctx.wood, wall, 0, wall.length, low - 0.3, top, DARK)
    if (i) slats(ctx.wood, wall, { y0: low - 0.3, y1: top - 0.3, step: 0.26, width: 0.1, depth: 0.04, colour: RIB, far })
    ctx.plaster.box(wall, 0, wall.length, top - 0.3, top + 0.12, 0, 0.14, BEIGE)
    railing(ctx, wall, { s0: 0.1, s1: wall.length - 0.1, d: -0.08, height: () => top, rails: [[0.5, 0.02], [0.95, 0.045]], posts: 1.9, post: 0.03, top: 0.95, colour: DARK, handrail: TIMBER, far })
  })
  flat(ctx.snow, ring, top + 0.08, SNOW)
  // Timber frame with glass. Curtains hang behind it, and only a night lamp burns inside.
  curtain(ctx, front, { s0: 0.3, s1: front.length - 0.3, y0: base + 0.08, y1: base + 2.7, floors: 1, spandrel: 0, bay: 1.5, random, lit: 1, levels: [0.06, 0.14], colour: TIMBER, far, d: 0.02, drapes: true, shelves: false })
  const posts = far ? 5 : 10
  for (let k = 0; k <= posts; k++) {
    const s = 0.12 + ((front.length - 0.24) * k) / posts
    ctx.wood.box(front, s - 0.09, s + 0.09, low - 0.3, top - 0.3, 0, 0.16, TIMBER)
  }
  disc(ctx.glow, end, { s: end.length / 2, y: base + 1.75, r: 0.95, inner: 0.88, d: 0.09, colour: RING, parts: far ? 12 : 32 })
  ctx.field.add(...end.at(end.length / 2, base + 1.8, 1), '#ffd9a0', 6, 6)
  ctx.field.add(...front.at(front.length / 2, base + 2.6, 1.4), '#ffd0a0', 6, 7)

  deckBoards(ctx, front, { s0: 0, s1: front.length, d0: 0.02, d1: 2.2, ground, colour: DECK })
  deckBoards(ctx, end, { s0: 0.3, s1: end.length - 0.3, d0: 0.05, d1: 2.4, ground, colour: DECK, snow: 0.6 })
  deckBoards(ctx, other, { s0: 0.3, s1: other.length - 0.3, d0: 0.05, d1: 2, ground, colour: DECK, snow: 0.6 })
  for (const s of [0.9, 1.6, 2.3]) {
    const [x, , z] = front.at(s, 0, 0.5)
    chairStack(ctx, front, { s, d: 0.25, y: ground(x, z) + 0.08, colour: CHAIR, far })
  }
}
