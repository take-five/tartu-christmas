import { BRAND } from './brands.js'
import { SANS, SERIF, arc } from './glyphs.js'

const [, ...BOWL_A] = SANS.a
const [, ...E] = SANS.E
const B = [0.58, [[0, 0], [0, 1], [0.28, 1], ...arc(0.28, 0.76, 0.24, 0.24, 90, -90), [0, 0.52]], [[0.28, 0.52], ...arc(0.3, 0.26, 0.28, 0.26, 90, -90), [0, 0]]]

/** Letters on the signs along the river that the other fonts lack. */
export const RIVER = {
  ...BRAND,
  B,
  É: [0.52, ...E, [[0.2, 1.14], [0.42, 1.32]]],
  ä: [0.44, ...BOWL_A, [[0.1, 0.9], [0.1, 0.98]], [[0.34, 0.9], [0.34, 0.98]]],
}
export const RIVER_SERIF = { ...SERIF, B }
