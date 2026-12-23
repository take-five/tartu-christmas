/**
 * Kassitoome org, a round hollow west of Toome hill. The slope and the trees are from the survey: the north side below
 * Oru street falls 7.4 m over 34 m and has no trees. Which part of it children use is a guess.
 * `s` runs down the slope from the top of the sled lanes, and `o` across it, positive to the right of a rider.
 */
const TOP = [-614, -137.5]
const ANGLE = 0.12
const DOWN = [-Math.sin(ANGLE), Math.cos(ANGLE)]
const RIGHT = [-DOWN[1], DOWN[0]]

/** Rotation about y of a person who looks down the slope. */
export const DOWNHILL = Math.atan2(DOWN[0], DOWN[1])
export const place = (s, o) => [TOP[0] + DOWN[0] * s + RIGHT[0] * o, TOP[1] + DOWN[1] * s + RIGHT[1] * o]
export const locate = (x, z) => {
  const [dx, dz] = [x - TOP[0], z - TOP[1]]
  return [dx * DOWN[0] + dz * DOWN[1], dx * RIGHT[0] + dz * RIGHT[1]]
}

/** Children walk up along these lines beside the lanes. */
const [LEFT_WAY, RIGHT_WAY] = [-9, 9]

/**
 * The lanes. Children wait at the points of `queue`, the first one is next. `ends` is where they stop.
 * `up` is the way from the end of the ride to the queue. The middle lane goes on behind the ends of the right one.
 */
export const LANES = [
  { o: -4, ends: [36, 42], up: (s) => [[s, LEFT_WAY], [1, LEFT_WAY]], queue: [[-1.6, -6], [-1.5, -8], [-1.4, -10]] },
  { o: 0, ends: [46, 48], up: () => [[48, 0], [48.5, RIGHT_WAY], [0.5, RIGHT_WAY + 3], [-3.9, RIGHT_WAY + 2]], queue: [[-3.5, 1.5], [-3.7, 3.4], [-3.9, 5.3]] },
  { o: 4, ends: [36, 42], up: (s) => [[s, RIGHT_WAY], [1, RIGHT_WAY]], queue: [[-1.5, 6], [-1.5, 7.9], [-1.4, 9.8]] },
]

/** Parents who stand and watch: the place and the point that they look at. */
export const WATCHERS = [
  { at: [-3.2, -2.4], to: [-3.9, -1.3], act: 'talk' },
  { at: [-3.9, -1.3], to: [-3.2, -2.4], act: 'talk' },
  { at: [12, -12.2], to: [16, 0], act: 'drink' },
  { at: [26, -12.4], to: [12, -3], act: 'idle' },
  { at: [27, 14.2], to: [8, 2], act: 'idle' },
]

/**
 * No photo and no map shows a lamp in the hollow, so all of these are a guess. They stand beside the slope and
 * at the real path around the hollow. A lamp with `string` holds one end of a string of lights to that lamp.
 */
const SLOPE = [-14.5, 15].map((o) => [2, 19, 36].map((s) => place(s, o)))
const PATH = [[-673.5, -108], [-682, -89], [-672, -51.5], [-631.5, -44.5], [-606.5, -65.5], [-588, -92.5]]
export const LAMPS = [
  ...SLOPE.flatMap((row) => row.map(([x, z], i) => ({ x, z, kind: 'lantern', facing: [DOWN[0], DOWN[1]], power: 62, reach: 30, guess: true, ...(row[i + 1] && { string: row[i + 1] }) }))),
  ...PATH.map(([x, z]) => ({ x, z, kind: 'park', facing: [1, 0], guess: true })),
]
