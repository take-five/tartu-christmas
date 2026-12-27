import { TREE, locate, place } from '../../square/layout.js'

/**
 * A district is a part of the town that wakes up as one. Its area is a rectangle with round corners, `middle` and `half` in metres of the
 * square, see square/layout.js. `from` is where the wave starts, [x, z], and `last` is what lights up at the end, from the ground to its top.
 */
export const SQUARE = {
  id: 'square',
  middle: [45, -3],
  half: [108, 48],
  corner: 12,
  from: place(-33, 0),
  last: { at: place(TREE.u, TREE.v), reach: TREE.radius + 1.2, height: TREE.height },
}

/** All districts that can wake up. The rest of the town wakes only from the menu. */
export const DISTRICTS = [SQUARE]

/** Metres in which the light of a district ends. */
export const EDGE = 9

/** How much a place belongs to a district, from 0 to 1. shader.js has the same formula. */
export function shareOf({ middle, half, corner }, x, z) {
  const [u, v] = locate(x, z)
  const across = [Math.abs(u - middle[0]) - half[0] + corner, Math.abs(v - middle[1]) - half[1] + corner]
  const outside = Math.hypot(Math.max(across[0], 0), Math.max(across[1], 0)) + Math.min(Math.max(...across), 0) - corner
  const t = Math.min(1, Math.max(0, -outside / EDGE))
  return t * t * (3 - 2 * t)
}
