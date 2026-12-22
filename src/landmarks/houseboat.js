import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { edge } from '../geo/polygon.js'
import { SNOW } from '../city/building.js'
import { face, pane } from './parts/building.js'
import { bar, waterOf } from './parts/span.js'

// The stationary boat of Vabaduse pst 5 has two storeys, a cafe, a pink gable and open
// decks, as in a photo of December 2023. The map gives its outline and the gangway.
export const ids = [688590445]
const PORCH = 3.4
/** Corners of the outline around the part behind the house. */
const TAIL = [3, 4, 5, 6]

const BLACK = rgb('#22262c')
const WHITE = rgb('#e2e1dc')
const PINK = rgb('#d99aa8')

export function build(ctx, site) {
  const { ring, far } = site
  const water = waterOf(site)
  const { a, b, dir, length: beam } = edge(ring, 0)
  // The long axis goes from the open deck in the north to the south end.
  const r = [-dir[1], dir[0]]
  const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const frame = wallFrame([middle[0] + r[0] * PORCH, middle[1] + r[1] * PORCH], r, [-r[1], r[0]])
  const [L, half, deck, upper, eave, ridge] = [edge(ring, 1).length - PORCH, beam / 2 - 0.9, water + 0.8, water + 3.7, water + 6.1, water + 7.4]
  const white = WHITE
  ctx.paint.box(frame, -PORCH, L, water - 0.4, deck, -beam / 2, beam / 2, BLACK, { back: true })
  ctx.snow.box(frame, -PORCH + 0.1, L - 0.1, deck, deck + 0.08, -beam / 2 + 0.1, beam / 2 - 0.1, SNOW, { back: true })
  // The low float behind the house.
  const tail = TAIL.map((i) => ring[i])
  ctx.paint.concave(tail.map(([x, z]) => [x, deck, z]), [0, 1, 0], BLACK)
  ctx.snow.concave(tail.map(([x, z]) => [x, deck + 0.07, z]), [0, 1, 0], SNOW)
  tail.forEach((p, k) => {
    const { b: q, normal } = edge(tail, k)
    ctx.paint.poly([[p[0], water - 0.4, p[1]], [q[0], water - 0.4, q[1]], [q[0], deck + 0.07, q[1]], [p[0], deck + 0.07, p[1]]], [normal[0], 0, normal[1]], BLACK)
  })
  // Railings around the open side decks.
  for (const d of [-beam / 2 + 0.08, beam / 2 - 0.08]) {
    if (!far) for (const h of [0.35, 0.7]) bar(ctx.paint, frame.at(-PORCH, deck + h, d), frame.at(d > 0 ? 1.2 : L, deck + h, d), 0.03, white)
    bar(ctx.paint, frame.at(-PORCH, deck + 1.05, d), frame.at(d > 0 ? 1.2 : L, deck + 1.05, d), 0.04, white)
  }
  ctx.paint.box(frame, -1.8, L, upper - 0.2, upper, -half, half, white, { back: true })
  const side = (k) => wallFrame([frame.at(0, 0, half * k)[0], frame.at(0, 0, half * k)[2]], r, [frame.n[0] * k, frame.n[1] * k])
  for (const k of [-1, 1]) {
    face(ctx.paint, side(k), 0, L, deck, upper - 0.2, BLACK)
    face(ctx.paint, side(k), 0, L, upper, eave, PINK)
    for (let s = 1; s < L - 1.6; s += 2.4) for (const y of [deck + 0.8, upper + 0.7]) pane(ctx, side(k), s, s + 1.6, y, y + 1.2, 0.02 + (s % 5) / 30, s % 3 < 1.6 ? 0.6 : 0.012, 0.03)
    const slope = [frame.n[0] * k * 0.34, 0.94, frame.n[1] * k * 0.34]
    ctx.snow.poly([frame.at(-0.6, eave - 0.1, (half + 0.35) * k), frame.at(L + 0.3, eave - 0.1, (half + 0.35) * k), frame.at(L + 0.3, ridge, 0), frame.at(-0.6, ridge, 0)], slope, SNOW)
  }
  for (const [s, k] of [[0, -1], [L, 1]]) {
    const out = [r[0] * k, 0, r[1] * k]
    ctx.paint.poly([frame.at(s, upper, -half), frame.at(s, upper, half), frame.at(s, eave, half), frame.at(s, ridge, 0), frame.at(s, eave, -half)], out, PINK)
    ctx.paint.poly([frame.at(s, deck, -half), frame.at(s, deck, half), frame.at(s, upper - 0.2, half), frame.at(s, upper - 0.2, -half)], out, BLACK)
    const gable = wallFrame([frame.at(s, 0, half * k)[0], frame.at(s, 0, half * k)[2]], [-frame.n[0] * k, -frame.n[1] * k], [r[0] * k, r[1] * k])
    for (const y of [deck + 0.3, upper + 0.3]) for (let q = 0; q < 4; q++) pane(ctx, gable, 1.2 + q * 1.25, 2.3 + q * 1.25, y, y + 1.7, 0.02 + q * 0.09, 0.65, 0.03)
  }
  if (!far) for (const [s, y] of [[-PORCH + 0.1, deck], [-1.7, upper]]) for (const h of [0.35, 0.7, 1.05]) bar(ctx.paint, frame.at(s, y + h, -half), frame.at(s, y + h, half), 0.04, white)
  for (const d of [-half, half]) for (const s of [-1.7, 0]) bar(ctx.paint, frame.at(s, deck, d), frame.at(s, eave - 0.1, d), 0.07, white)
  ctx.bulbs.line([frame.at(-0.6, eave, -half - 0.35), frame.at(-0.6, ridge + 0.1, 0), frame.at(-0.6, eave, half + 0.35)], 0.25, [3.4, 2.1, 0.9], 0.04)
  ctx.field.add(...frame.at(-2.2, upper + 1.6, 0), '#ffc27a', 9, 10)
  ctx.field.add(...frame.at(-3, deck + 1.8, 0), '#ffc27a', 9, 9)
}
