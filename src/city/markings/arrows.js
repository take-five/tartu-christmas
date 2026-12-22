import { TURN } from './sizes.js'

/**
 * Arrows 951 to 956a, measured in annex 9 of the regulation. The arrow points along +t and starts at t = 0, and d is
 * to the right. A part is [t0, d0, t1, d1, half width at the start, half width at the end].
 */
const STEM = 0.12
const HEAD = [3.05, 0, 5, 0, 0.62, 0]
/** The bar and the head of a turn. `t` is where the bar leaves the stem. */
const turn = (t, side) => [
  [t, 0, t + 0.62, side * 1.1, 0.4, 0.4],
  [t + 0.62, side * 1.08, t + 0.62, side * 1.68, 1.25, 0],
]

const SHAPES = {
  [TURN.ahead]: [[0, 0, 3.05, 0, STEM, STEM], HEAD],
  [TURN.right]: [[0, 0, 3.3, 0, STEM, STEM], ...turn(3.05, 1)],
  [TURN.left]: [[0, 0, 3.3, 0, STEM, STEM], ...turn(3.05, -1)],
  [TURN.ahead | TURN.right]: [[0, 0, 3.05, 0, STEM, STEM], HEAD, ...turn(1.05, 1)],
  [TURN.ahead | TURN.left]: [[0, 0, 3.05, 0, STEM, STEM], HEAD, ...turn(1.05, -1)],
  [TURN.left | TURN.right]: [[0, 0, 3.2, 0, STEM, STEM], ...turn(3.05, 1), ...turn(3.05, -1)],
  [TURN.left | TURN.ahead | TURN.right]: [[0, 0, 3.05, 0, STEM, STEM], HEAD, ...turn(1.05, 1), ...turn(1.05, -1)],
}

/** The middle of the shape is in the middle of the lane. */
const shiftOf = (bits) => (bits & TURN.left ? 0.75 : 0) - (bits & TURN.right ? 0.75 : 0)

export function arrowParts(bits) {
  const shift = shiftOf(bits)
  return SHAPES[bits].map(([t0, d0, t1, d1, w0, w1]) => [t0, d0 + shift, t1, d1 + shift, w0, w1])
}
