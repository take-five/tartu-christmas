import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { WATER, bar } from '../landmarks/parts/span.js'
import { face, pane } from '../landmarks/parts/building.js'

const BLACK = rgb('#22262c')
const HULL = rgb('#e2e1dc')
const NAVY = rgb('#25394f')

/** Hull with a pointed bow, from the outline at the deck to a narrower one at the water. */
function hull(ctx, frame, length, half, y0, y1, colour, stern = 0) {
  const shape = (k, inset) => [[stern, -half * inset], [length * 0.72, -half * inset], [length * (0.9 + 0.1 * inset), 0], [length * 0.72, half * inset], [stern, half * inset]].map(([s, d]) => frame.at(s, k, d))
  const [low, high] = [shape(y0, 0.78), shape(y1, 1)]
  high.forEach((p, i) => {
    const j = (i + 1) % high.length
    const [dx, dz] = [high[j][0] - p[0], high[j][2] - p[2]]
    const l = Math.hypot(dx, dz)
    const m = [(p[0] + high[j][0]) / 2 - frame.at(length * 0.4, 0, 0)[0], (p[2] + high[j][2]) / 2 - frame.at(length * 0.4, 0, 0)[2]]
    const flip = m[0] * dz - m[1] * dx < 0 ? -1 : 1
    ctx.paint.poly([low[i], low[j], high[j], p], [(dz / l) * flip, 0, (-dx / l) * flip], colour)
  })
  ctx.snow.poly(high, [0, 1, 0], SNOW)
}

/** River boat, moored for the winter. `at` is the stern and `heading` the direction in radians. */
export function riverBoat(ctx, at, heading, { water = WATER, length = 19, far = false }) {
  const r = [Math.cos(heading), Math.sin(heading)]
  const frame = wallFrame(at, r, [-r[1], r[0]])
  const half = 2.1
  const deck = water + 0.95
  hull(ctx, frame, length, half, water - 0.3, deck, HULL)
  hull(ctx, frame, length + 0.06, half + 0.06, deck - 0.3, deck - 0.12, NAVY, -0.02)
  cabin(1.4, length * 0.66, half - 0.4, deck, deck + 1.95, 1.35, 0.05)
  cabin(length * 0.46, length * 0.62, half - 0.75, deck + 2.05, deck + 3.6, 1.1, 0.012)
  ctx.bulbs.line([frame.at(0.3, deck + 1, 0), frame.at(length * 0.54, deck + 4.3, 0), frame.at(length - 0.4, deck + 0.7, 0)], 0.4, [3.2, 2, 0.9], 0.04, 0.2)
  ctx.field.add(...frame.at(length * 0.35, deck + 1.6, half + 1.4), '#ffc988', 5, 8)
  ctx.field.add(...frame.at(length * 0.35, deck + 1.6, -half - 1.4), '#ffc988', 5, 8)

  function cabin(s0, s1, w, y0, y1, bay, level) {
    for (const side of [-1, 1]) {
      const wall = { ...wallFrame([frame.at(0, 0, w * side)[0], frame.at(0, 0, w * side)[2]], r, [frame.n[0] * side, frame.n[1] * side]) }
      face(ctx.paint, wall, s0, s1, y0, y1, HULL)
      for (let s = s0 + 0.2; s + bay < s1; s += bay) pane(ctx, wall, s, s + bay - 0.16, y0 + 0.85, y1 - 0.25, 0.4, level * 6, 0.02)
    }
    for (const [s, k] of [[s0, -1], [s1, 1]]) ctx.paint.poly([frame.at(s, y0, -w), frame.at(s, y0, w), frame.at(s, y1, w), frame.at(s, y1, -w)], [r[0] * k, 0, r[1] * k], HULL)
    ctx.paint.box(frame, s0 - 0.2, s1 + 0.2, y1, y1 + 0.09, -w - 0.15, w + 0.15, NAVY, { back: true })
    if (!far) ctx.snow.box(frame, s0 - 0.15, s1 + 0.15, y1 + 0.09, y1 + 0.2, -w - 0.1, w + 0.1, SNOW, { back: true })
  }
}

/** A boat at the quay: { x, z, heading }. */
export const addBoat = (ctx, { x, z, heading }, near) => riverBoat(ctx, [x, z], heading, { far: !near })
