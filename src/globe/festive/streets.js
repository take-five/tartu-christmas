import { DIR, locate } from '../../square/layout.js'

/** What the town puts up for the scenes in the side streets, and the room that these scenes take, in metres of the map. */

/** The direction of Küütri street to the river, and the one from its houses to the open ground, [x, z]. */
export const KUUTRI = [0.951, -0.309]
const TO_STREET = [-0.309, -0.951]
const turned = ([x, z]) => [x * DIR[0] + z * DIR[1], -x * DIR[1] + z * DIR[0]]
/** The booth of the fox with hot chocolate looks at Küütri street, in the form of square/plan.js. */
const COCOA_AT = [16.9, -112.5]
export const COCOA = { at: COCOA_AT, out: TO_STREET, u: locate(...COCOA_AT)[0], v: locate(...COCOA_AT)[1], front: turned(TO_STREET), colour: '#a8665c', cloth: '#c23a40', goods: 'mugs', seed: 12, length: 3.3, width: 2.3 }

/** The gate on Kompanii street, the direction to the square through it, and the direction to its side. */
export const TREE_GATE = (() => {
  const [middle, ahead, half] = [[90.4, -72], [0.559, 0.829], 1.75]
  const aside = [-ahead[1], ahead[0]]
  return { middle, ahead, aside, high: 3.2, posts: [-half, half].map((k) => [middle[0] + aside[0] * k, middle[1] + aside[1] * k]) }
})()

/** Where the scenes at the university are: the owl on the forecourt of the main building, and the two heaps of snow behind the town hall. */
export const SNEAK = [-134.8, -121]
export const HEAPS = [[-89.6, -18.4], [-87.6, -20.4]]

/** The low fence between the two heaps, across the line from one to the other. */
export const FENCE = (() => {
  const [[ax, az], [bx, bz]] = HEAPS
  const [dx, dz] = [(bx - ax) / 2, (bz - az) / 2]
  return { high: 0.95, hasStar: false, posts: [-1.5, 1.5].map((k) => [ax + dx - dz * k, az + dz + dx * k]) }
})()

const along = ([x, z], [dx, dz], ...steps) => steps.map((s) => [x + dx * s, z + dz * s])
/** The paths of people do not lead through the scenes: circles as in square/plan.js. */
export const ROOMS = [
  ...along(SNEAK, [0, -1], 0, 4, 8, 12, 15).map((at) => ({ at, r: 2.6 })),
  { at: [-88.6, -19.4], r: 3.2 },
  ...along(COCOA_AT, TO_STREET, 0, 3).map((at) => ({ at, r: 2.4 })), ...along([COCOA_AT[0] + TO_STREET[0] * 2.6, COCOA_AT[1] + TO_STREET[1] * 2.6], KUUTRI, 2, 5, 8).map((at) => ({ at, r: 2.2 })),
  ...along(TREE_GATE.middle, TREE_GATE.ahead, -4, 0, 4).map((at) => ({ at, r: 3 })),
]
