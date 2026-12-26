import { spruceRope } from '../../geo/spruce.js'
import { rng } from '../../random.js'

/** Spruce branches along a window sill or the rail of a balcony. `s` is the middle and `d` the distance from the wall. */
export function greens(ctx, wall, s, y, w, d) {
  const random = rng(Math.round(s * 100))
  const points = Array.from({ length: Math.ceil(w) + 1 }, (_, k, count = Math.ceil(w)) => wall.at(s - w / 2 + (w * k) / count, y, d + 0.06))
  spruceRope(ctx, points, random, { r: 0.09, step: 0.025, size: 0.2, needles: 9 })
}
