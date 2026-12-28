import { GLASS_HOUSES, LANTERNS, place } from '../../square/layout.js'

/** Places on the square in the form of square/layout.js: `u` runs from the town hall to the river, and `v` across. */

/** An arch of fir branches on a wooden frame, put up for the market at the river end. `open` and `high` are the width and the height of the opening. */
export const ARCH = { u: 138, v: 8.6, open: 6.2, high: 4.7, thick: 0.95, depth: 1.1 }

/** The bell rope of the town hall hangs from a post between the ice and the tree. From here the player sees the tower and both rows of houses. */
export const ROPE = { u: 7.5, v: 4.5, post: { u: 7.5, v: 5.65 } }

/** Wooden booths of the market. `front` is the direction (du, dv) of the counter. */
export const BOOTHS = [
  { u: 14.5, v: -10.9, front: [0.1, 1], colour: '#a8665c', cloth: '#d8c8b0', goods: 'gingerbread' },
  { u: 31, v: -10.4, front: [0, 1], colour: '#6a8f90', cloth: '#c23a40', goods: 'mugs' },
  { u: 40.5, v: -10.7, front: [-0.08, 1], colour: '#b0906a', cloth: '#7a3a68', goods: 'baubles' },
  { u: 73, v: -11.2, front: [0.06, 1], colour: '#8c6a84', cloth: '#d99a3a', goods: 'mittens' },
  { u: 80, v: 9.6, front: [-0.05, -1], colour: '#a8665c', cloth: '#2f6f78', goods: 'mugs' },
  { u: 90, v: 9.7, front: [0.1, -1], colour: '#7284a4', cloth: '#c23a40', goods: 'gingerbread' },
  { u: 98, v: -11, front: [0, 1], colour: '#b0906a', cloth: '#356a58', goods: 'baubles' },
].map((booth, i) => ({ ...booth, seed: i + 1, length: 3.3, width: 2.3 }))

/** Glass balls from the giant tree of the room, which fell into the snow: { u, v, r }. */
export const BAUBLES = [
  { u: 109, v: -8.4, r: 1.25, colour: '#c0283c' }, { u: 107.2, v: -10.2, r: 0.75, colour: '#d99a2c' }, { u: 53, v: -12.4, r: 0.95, colour: '#3f62c0' },
  { u: 6.5, v: 11.6, r: 1.1, colour: '#8a3aa0' }, { u: 146, v: -2.6, r: 1.6, colour: '#d99a2c' }, { u: 38, v: 13.2, r: 0.7, colour: '#c0283c' },
]
export const BRAZIERS = [{ u: 24, v: -7.6 }, { u: 50.5, v: -6.6 }, { u: 92.5, v: -8.6 }, { u: 128, v: 12.4 }]
/** Presents around the tree and beside some booths. */
export const PRESENTS = [{ u: 66.2, v: -5.4 }, { u: 65, v: 1.4 }, { u: 73.75, v: 4.5 }, { u: 93.2, v: 10.6 }, { u: 28.4, v: -11.4 }]
export const SPRUCES = [[36, -11.4], [44, -11.8], [69.5, -12], [76.4, -11.6], [94.6, -11.6], [83.2, 10], [18, -11.6], [134, -1.6], [134.4, 13]].map(([u, v], i) => ({ u, v, height: 1.7 + ((i * 7) % 5) * 0.3 }))
export const SLEDS = [{ u: 48, v: -11.6, turn: 0.4 }, { u: 104, v: 6.8, turn: 2.2 }, { u: 9.5, v: -12.2, turn: 1.2 }]
export const BARRELS = [[33.4, -11.3], [34, -10.6], [75.3, -12], [95.6, -12], [82.4, 10.8], [16.9, -12]]

/** Round lamps hang between the lanterns of each side of the square. */
export const LAMP_LINES = [LANTERNS.filter(({ v }) => v < 0), LANTERNS.filter(({ v }) => v > 0 )]

/** The snowman beside the way from the arch to the tree, and the place [u, v] that he looks at. */
export const SNOWMAN = { u: 118, v: -5.2, to: [132, 3] }

const circle = (r) => ({ u, v }) => ({ at: place(u, v), r })
/** Circles that the paths of the city do not cross, because people do not know about these things. */
export const TAKEN = [
  ...BOOTHS.map(circle(2)), ...BAUBLES.map((b) => circle(b.r + 0.4)(b)), ...BRAZIERS.map(circle(0.8)), circle(1.2)(SNOWMAN), circle(1.2)(ROPE),
  ...[-1, 1].map((side) => circle(1)({ u: ARCH.u, v: ARCH.v + (side * (ARCH.open + ARCH.thick)) / 2 })),
]
/** The roofs of the glass houses, which get their full snow in the globe. */
export { GLASS_HOUSES }
