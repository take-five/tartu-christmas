import { NAME_HEIGHT, signWidth } from '../facade/labels.js'

/** The middle of a sign is about this far from the corner of the house. */
export const FROM_CORNER = 1.2
const STEP = 0.04
/** Metres above the ground. The signs in the photos hang at 2.5 to 3.5 m. Above shop windows only a higher place is free. */
const [BEST, LOWEST, HIGHEST] = [2.9, 1.95, 5.6]
/** A short pier gets a smaller sign. */
const SCALES = [1, 0.85, 0.7]
const GAP = 0.03

/**
 * The place for a street sign on a wall: the middle `s`, the lower edge `y` and the `height`, or null.
 * `taken` has the parts of the wall that are not free: [s0, s1, y0, y1]. `aim` is the best place along
 * the wall, `soil` the height of the ground and `top` the lower edge of the cornice.
 */
export function freePlace({ length, taken, aim, soil, top }, name) {
  for (const scale of SCALES) {
    const height = NAME_HEIGHT * scale
    const half = signWidth(name, height) / 2
    let best = { cost: Infinity }
    for (let s = half + 0.1; s <= length - half - 0.1; s += STEP) {
      const beside = taken.filter(([s0, s1]) => s0 < s + half + GAP && s1 > s - half - GAP)
      for (let y = soil + LOWEST; y <= Math.min(soil + HIGHEST, top - height); y += STEP) {
        const cost = Math.abs(s - aim) + 1.5 * Math.abs(y - soil - BEST)
        if (cost < best.cost && !beside.some(([, , y0, y1]) => y0 < y + height + GAP && y1 > y - GAP)) best = { cost, s, y, height }
      }
    }
    if (best.s !== undefined) return best
  }
  return null
}
