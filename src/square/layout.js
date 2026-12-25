// The square is a wedge between two facade lines. `u` runs along its middle
// from the town hall towards the river. `v` runs across, towards the south side.
const ORIGIN = [0, -3]
const ANGLE = -0.3363
export const DIR = [Math.cos(ANGLE), Math.sin(ANGLE)]

export const place = (u, v) => [ORIGIN[0] + DIR[0] * u - DIR[1] * v, ORIGIN[1] + DIR[1] * u + DIR[0] * v]
export const locate = (x, z) => {
  const dx = x - ORIGIN[0]
  const dz = z - ORIGIN[1]
  return [dx * DIR[0] + dz * DIR[1], -dx * DIR[1] + dz * DIR[0]]
}
/** Rotation about y that points a model's +z axis along (du, dv). */
export const heading = (du, dv) => Math.atan2(DIR[0] * du - DIR[1] * dv, DIR[1] * du + DIR[0] * dv)

export const FOUNTAIN = { u: -13, v: 0, radius: 4.3 }
export const RINK = { u: -13, v: 0, ru: 14.5, rv: 11.5 }
export const TREE = { u: 25, v: 0, height: 18, radius: 4.3 }

export const PAVILIONS = [
  { u: 40, v: -6.5, length: 7, width: 4 },
  { u: 40, v: 6, length: 7, width: 4 },
  { u: 88, v: -5.2, length: 7, width: 4 },
]

// `side` is the direction the counter faces, across the middle walkway.
export const STALLS = [
  { u: 51, v: -6.6, side: 1, kind: 'tent', stripe: '#a3262a', goods: 'mugs' },
  { u: 57, v: -6.4, side: 1, kind: 'cabin', stripe: '#2f5a44', goods: 'bread' },
  { u: 63, v: -6.2, side: 1, kind: 'tent', stripe: '#2f5a44', goods: 'jars' },
  { u: 69, v: -6.0, side: 1, kind: 'cabin', stripe: '#a3262a', goods: 'toys' },
  { u: 75, v: -5.8, side: 1, kind: 'tent', stripe: '#a3262a', goods: 'bread' },
  { u: 51, v: 5.6, side: -1, kind: 'cabin', stripe: '#a3262a', goods: 'jars' },
  { u: 57, v: 5.4, side: -1, kind: 'tent', stripe: '#2f5a44', goods: 'toys' },
  { u: 63, v: 5.2, side: -1, kind: 'tent', stripe: '#a3262a', goods: 'mugs' },
  { u: 69, v: 5.0, side: -1, kind: 'cabin', stripe: '#2f5a44', goods: 'mugs' },
  { u: 75, v: 4.8, side: -1, kind: 'tent', stripe: '#a3262a', goods: 'jars' },
]
/** Half of the width and of the depth of a stall. */
export const STALL = { W: 1.75, D: 1.15 }
/** A small loudspeaker hangs on the right front post of each cabin: { u, v, side }, and its height above the floor. */
export const SPEAKERS = STALLS.filter(({ kind }) => kind === 'cabin').map(({ u, v, side }) => ({ u: u + side * (STALL.W + 0.12), v: v + side * STALL.D, side }))
export const SPEAKER_HEIGHT = 1.9

/** The lamps before the town hall are in city/townHall/plan.js. */
export const LANTERNS = [
  ...[-8, 10, 26, 42, 58, 74, 90, 106].map((u) => ({ u, v: -13.2 + Math.max(0, u - 30) * 0.03 })),
  ...[-8, 10, 42, 58, 74, 90, 106].map((u) => ({ u, v: 14.6 - Math.max(0, u - 8) * 0.045 })),
]
