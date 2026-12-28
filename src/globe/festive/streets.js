import { DIR, locate } from '../../square/layout.js'

/** What the town puts up for the scenes in the side streets, and the room that these scenes take, in metres of the map. */

/** The direction of Küütri street to the river, and the one from its houses to the open ground, [x, z]. */
export const KUUTRI = [0.951, -0.309]
const TO_STREET = [-0.309, -0.951]
const turned = ([x, z]) => [x * DIR[0] + z * DIR[1], -x * DIR[1] + z * DIR[0]]
/** The booth of the fox with hot chocolate looks at Küütri street, in the form of square/plan.js. */
const COCOA_AT = [16.9, -112.5]
export const COCOA = { at: COCOA_AT, out: TO_STREET, u: locate(...COCOA_AT)[0], v: locate(...COCOA_AT)[1], front: turned(TO_STREET), look: [1, 1, 0, 1], goods: ['Ginger'], length: 3.3, width: 2.3 }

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
/** Munga street: the ball of snow begins at `low` and rolls `long` metres up along the fence to the west. `out` is the direction to the houses. */
export const BALL = { low: [-16, -246.4], up: [-0.959, 0.282], out: [0.282, 0.959], long: 14 }

/** The fiddler in Gildi street stands under the eaves of number 12, whose edge is `eaves` metres above sea level, and looks at the street. */
export const FIDDLER = { at: [-9.6, -186.9], out: [0.17, 0.985], along: [0.985, -0.17], eaves: 7.7 }

/** The row with the candles before the south wall of Jaani kirik: its first place, the direction of the row, and the one to the street. */
export const CANDLES = { from: [-150.6, -269.5], way: [-0.967, 0.256], out: [0.256, 0.967] }

/** The three ways down the bank to the promenade north of Kaarsild: `top` and `foot` are the lines across the bank, x of the map, `z` the places of the ways, and `fires` are logs that burn beside them. */
export const SLIDES = { top: 148.6, foot: 156.4, z: [-96.6, -94.7, -92.8], fires: [[150.6, -98.6], [150.6, -90.8]] }

/** On the ice before the bank, so far from Kaarsild that its railing does not hide it: who fishes looks along `ahead`. The bucket is beside the box, and a heap of snow hides the thief. */
export const ICE_HOLE = { at: [186.8, -48], ahead: [0.94, 0.34], heap: [183.9, -43.5] }

/**
 * Lai street: number 28 and number 26 are neighbours, and each has a fir before the house. `at` is the place of the fir, and `out` is the direction from
 * the wall to the street. `toys` are the colours of what hangs in it, and the first one is that of the best bauble.
 */
export const NEIGHBOURS = [
  { at: [-200.8, -372.5], out: [0.416, 0.909], toys: ['#2f6fd0', '#dfe8f4'] },
  { at: [-192.3, -376.1], out: [0.32, 0.947], toys: ['#d0202c', '#e2a83c'] },
]

/** Vallikraavi street, up along the foot of Toome hill: the way of the sledge, the direction to the houses, and logs that burn along the wall. */
export const UPHILL = { low: [30.4, 195.9], up: [-0.556, 0.831], aside: [0.831, 0.556], fires: [[24.9, 200.3], [19.4, 209.5], [13.5, 218.6]] }

/** Magasini street: the way along the fence in the east, the direction from the fence to the street, and the firs that stand in the way, in metres from its start. */
export const PARCELS = (() => {
  const [from, to] = [[-43.8, -245], [-45.7, -270]]
  const long = Math.hypot(to[0] - from[0], to[1] - from[1])
  const way = [(to[0] - from[0]) / long, (to[1] - from[1]) / long]
  const firs = [long * 0.33, long * 0.67]
  return { from, way, out: [way[1], -way[0]], long, firs, trees: firs.map((s) => [from[0] + way[0] * s, from[1] + way[1] * s]) }
})()

/** The bus stop Raeplats on Vabaduse puiestee, which is in public/town: `turn` is as in town/furniture.js, `ahead` is the direction of the bus, and `street` the one to the street. */
export const BUS_STOP = { at: [134.8, -112.7], turn: 1.89, ahead: [-0.314, -0.949], street: [-0.949, 0.314] }
/** A row of lamps and flags for Christmas behind the people who wait. */
export const STOP_LAMPS = (() => {
  const { at: [x, z], ahead, street } = BUS_STOP
  const on = (s, d) => [x + ahead[0] * s + street[0] * d, z + ahead[1] * s + street[1] * d]
  return { high: 2.9, posts: [on(2.4, -3.1), on(-7.2, -3.1)] }
})()

/** The gingerbread man hides behind two firs, one on each side of the way from Angel's Bridge to the Devil's Bridge. */
export const GINGER = { firs: [[-316.9, 65.2], [-311.1, 81.2]] }

/**
 * The museum in the choir of the ruins: `wall` is below the pair of windows in the east of its south front, `out` is the direction from the wall, and `shelf` is the
 * height of the upper side of the shelf above sea level, just below the windowsill.
 */
export const MICE = { wall: [-425.75, -0.47], out: [-0.042, 0.999], shelf: 29.42 }

/** The porch at the door of Rüütli 2, and the direction from the door to the street. */
export const PORCH = { door: [-25.34, -67.23], out: [0.953, -0.303] }

/** The paths of people do not lead through the scenes: circles as in square/plan.js. */
export const ROOMS = [
  ...along(SNEAK, [0, -1], 0, 4, 8, 12, 15).map((at) => ({ at, r: 2.6 })),
  { at: [-88.6, -19.4], r: 3.2 },
  ...along(COCOA_AT, TO_STREET, 0, 3).map((at) => ({ at, r: 2.4 })), ...along([COCOA_AT[0] + TO_STREET[0] * 2.6, COCOA_AT[1] + TO_STREET[1] * 2.6], KUUTRI, 2, 5, 8).map((at) => ({ at, r: 2.2 })),
  ...along(TREE_GATE.middle, TREE_GATE.ahead, -4, 0, 4).map((at) => ({ at, r: 3 })),
  ...along(BALL.low, BALL.up, -2, 1.5, 5, 8.5, 12, 15).map((at) => ({ at, r: 2.1 })),
  ...along(FIDDLER.at, FIDDLER.out, 0.3, 2.9).map((at) => ({ at, r: 2 })),
  ...along(CANDLES.from, CANDLES.way, 0, 3, 6, 9).map((at) => ({ at, r: 2 })),
  ...SLIDES.z.flatMap((z) => [148, 150.5, 153, 155.5].map((x) => ({ at: [x, z], r: 1.5 }))),
  ...along(NEIGHBOURS[0].at, [0.921, -0.39], -1, 1.5, 4.5, 7.5, 10).map(([x, z]) => ({ at: [x + 0.6, z + 1.6], r: 2.3 })),
  ...along(UPHILL.low, UPHILL.up, -1, 3, 7, 11, 15, 19, 22).map((at) => ({ at, r: 2.6 })),
  ...along(PARCELS.from, PARCELS.way, -1, 3, 7, 11, 15, 19, 23, 26).map((at) => ({ at, r: 2.4 })),
  ...along(GINGER.firs[0], [0.341, 0.94], -0.5, 3, 7, 10, 14, 17.5).map((at) => ({ at, r: 2.4 })),
  ...along(MICE.wall, MICE.out, 1.5, 4).map((at) => ({ at, r: 2.8 })),
  ...along(PORCH.door, PORCH.out, 1, 3.5, 6).map((at) => ({ at, r: 1.7 })),
  ...along(BUS_STOP.at, BUS_STOP.ahead, 1.5, -1.5, -4.5, -7).map(([x, z]) => ({ at: [x + 0.5, z - 0.2], r: 2.4 })),
]
