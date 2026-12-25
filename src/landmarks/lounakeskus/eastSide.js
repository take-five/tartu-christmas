import { SNOW } from '../../city/building.js'
import { face } from '../parts/building.js'
import { edge } from '../../geo/polygon.js'
import { lamp } from './carPark.js'
import { CONCRETE, LIGHT, STEEL } from './looks.js'
import { name } from './letters.js'
import { FRAME, SOUTH_DECK, at, deckAt, east, south } from './plan.js'
import { shopWindows } from './walls.js'

const { s0, s1, d0, d1, top, thick, slope } = SOUTH_DECK
/** East of this line the deck is too low to walk under. */
const CLOSED = 252
/** Round corners at the south side. */
const OUTLINE = [[s0, d1], [s1, d1], [s1, d0 + 6], [s1 - 1.8, d0 + 1.8], [s1 - 6, d0], [s0 + 6, d0], [s0 + 1.8, d0 + 1.8], [s0, d0 + 6]]

/** The car park behind the cinema, where cars and people also go onto the roof. */
export const deckFloor = () => ({ ring: OUTLINE.map((p) => at(...p)), height: (x, z) => deckAt((x - at(0, 0)[0]) * FRAME.r[0] + (z - at(0, 0)[1]) * FRAME.r[1]) })

function carDeck(c) {
  const { ctx, near } = c
  const p = ([s, d], lift = 0) => FRAME.at(s, deckAt(s) + lift, d)
  const flat = OUTLINE.filter(([s]) => s <= slope)
  const level = [[slope, d1], [slope, d0], ...flat.filter(([, d]) => d < d1), [s0, d1]]
  const sloped = [[slope, d1], [s1, d1], [s1, d0 + 6], [s1 - 1.8, d0 + 1.8], [s1 - 6, d0], [slope, d0]]
  for (const part of [level, sloped]) {
    ctx.snow.poly(part.map((q) => p(q)), [0, 1, 0], SNOW)
    ctx.plaster.poly(part.map((q) => p(q, -thick)), [0, -1, 0], CONCRETE)
  }
  // The north side stands against the cinema and the hotel. The east side is open, because the lanes go down there.
  const line = [[s0, d1], [s0, d0 + 6], [s0 + 1.8, d0 + 1.8], [s0 + 6, d0], [slope, d0], [s1 - 6, d0]]
  for (const [i, b] of line.slice(1).entries()) {
    const a = line[i]
    const e = edge([at(...a), at(...b)], 0)
    const n = [e.normal[0], 0, e.normal[1]]
    // The normal of this line looks away from the deck.
    const middle = at((s0 + s1) / 2, (d0 + d1) / 2)
    const away = (e.a[0] - middle[0]) * n[0] + (e.a[1] - middle[1]) * n[2] > 0 ? 1 : -1
    for (const way of [away, -away]) ctx.plaster.poly([p(a, way === away ? -thick : 0), p(b, way === away ? -thick : 0), p(b, 1), p(a, 1)], n.map((v) => v * way), CONCRETE)
    c.solid({ from: at(...a), to: at(...b), r: 0.15, y0: Math.min(deckAt(a[0]), deckAt(b[0])) - 1 })
  }
  // The low end stands on the ground, and nobody can go below it.
  const low = (s, d) => c.ground(...at(s, d)) - 0.4
  const skirt = (a, b, n) => ctx.plaster.poly([FRAME.at(a[0], low(...a), a[1]), FRAME.at(b[0], low(...b), b[1]), p(b), p(a)], n, CONCRETE)
  const [r, n] = [[FRAME.r[0], 0, FRAME.r[1]], [FRAME.n[0], 0, FRAME.n[1]]]
  skirt([s1, d0 + 6], [s1, d1], r)
  skirt([s1 - 6, d0], [s1, d0 + 6], r)
  skirt([CLOSED, d0], [CLOSED, d1], r.map((v) => -v))
  skirt([CLOSED, d1], [s1, d1], n)
  skirt([CLOSED, d0], [s1 - 6, d0], n.map((v) => -v))
  c.solid({ ring: [[CLOSED, d0], [CLOSED, d1], [s1, d1], [s1, d0 + 6], [s1 - 6, d0]].map((q) => at(...q)), y1: SOUTH_DECK.foot - 0.4 })
  for (let s = s0 + 2; s < slope; s += 9) for (const d of [d0 + 0.6, -167]) {
    const [x, z] = at(s, d)
    ctx.plaster.box(FRAME, s - 0.25, s + 0.25, c.ground(x, z) - 0.4, deckAt(s) - thick, d - 0.25, d + 0.25, CONCRETE, { back: true })
    c.solid({ x, z, r: 0.4, y1: top - 2 })
  }
  for (let s = 160; s < slope; s += 20) {
    if (near) ctx.glow.box(FRAME, s - 0.7, s + 0.7, top - thick - 0.1, top - thick - 0.02, -163.1, -162.9, [2.6, 2.5, 2.2])
    const [x, z] = at(s, -163)
    ctx.field.add(x, c.ground(x, z) + 2.6, z, '#f2efe4', 24, 14)
  }
}

export function eastSide(c) {
  const { ctx } = c
  carDeck(c)
  for (const s of [168, 200, 232]) lamp(c, s, -165.5, top)
  const wall = east(294.3)
  shopWindows(c, wall, -66, -56, 39.6, { step: 12, lit: 1, d: 0.05 })
  ctx.plaster.box(wall, -67, -55, 39.6, 40, 0, 2.4, STEEL, { back: true, topColour: SNOW })
  shopWindows(c, east(298.5), -143, -136, 41.4, { step: 12, lit: 1, d: 0.05 })
  name(c, east(298.5), 'HOTELL', { s: -139.5, y: 41.7, height: 0.7, colour: LIGHT.white })
  // A black strip gives the entrance from the roof of the car park its place in the plain wall.
  face(ctx.plaster, south(-148), 222, 231, 41.05, 44.4, STEEL, 0.02)
  shopWindows({ ...c, ground: () => top }, south(-148), 223, 230, 44, { step: 12, lit: 1, d: 0.05 })
  for (const [s, d] of [[297, -40], [297.5, -61], [297, -90], [297, -115], [301.5, -139.5], [135, -151], [226.5, -151]]) c.light(s, d, 3.4, 28, 15)
}
