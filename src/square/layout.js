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
export const TREE = { u: 70.5, v: -1, height: 18, radius: 4.3 }

/**
 * The white glass houses of the market. The roof falls from one end to the other. `front` is the direction (du, dv) of the
 * long side, and the high end is at the right hand of a person who looks at it. The first three are in photos of 25 December 2026.
 */
export const GLASS_HOUSES = [
  { u: 46.35, v: 7.3, front: [-0.37, -0.93], length: 5.4, width: 3, high: 4.04, low: 2.15, goods: 'coffee' },
  { u: 19.3, v: 10.1, front: [0, -1], length: 5.4, width: 3, high: 4.04, low: 2.15, goods: 'jars' },
  { u: 58.2, v: -10.3, front: [0.02, 1], length: 5.4, width: 2.6, high: 3.9, low: 2.15, goods: 'bread' },
  { u: 60, v: 8.5, front: [0, -1], length: 5.4, width: 2.8, high: 4.04, low: 2.15, goods: 'toys' },
  { u: 88, v: -5.2, front: [0, 1], length: 5.4, width: 2.8, high: 4.04, low: 2.15, goods: 'mugs' },
]
/** A low glass room with a table, open to all. */
export const GLASS_ROOM = { u: 33.1, v: 9.7, front: [0.963, 0.27], length: 2.6, width: 2.6, high: 2.64, low: 2.05 }
/** Wooden steps to sit on, in a white frame. */
export const SEAT_STEPS = { u: 36.4, v: 10.3, front: [0.406, -0.914], length: 2, width: 2.34 }
/** The round pavilion with the garlands. */
export const GARLANDS = { u: 26.3, v: 8.4, radius: 3.5 }
/** The glass case with the crib, and an open box of the same form beside it. */
export const CRIB = { u: 75, v: 0.3, front: [0.93, 0.36] }
export const CRIB_BOX = { u: 75.5, v: -2.8, front: [0.8, -0.6] }

/** A small loudspeaker hangs on the high front corner of each glass house: { u, v, front }, and its height above the floor. */
export const SPEAKERS = GLASS_HOUSES.map(({ u, v, front: [du, dv], length, width }) => {
  const [s, d] = [length / 2 + 0.16, width / 2]
  return { u: u + dv * s + du * d, v: v - du * s + dv * d, front: [du, dv] }
})
export const SPEAKER_HEIGHT = 2.35

/** The lamps before the town hall are in city/townHall/plan.js. */
export const LANTERNS = [
  ...[-8, 10, 26, 42, 58, 74, 90, 106].map((u) => ({ u, v: -13.2 + Math.max(0, u - 30) * 0.03 })),
  ...[-8, 10, 42, 58, 74, 90, 106].map((u) => ({ u, v: 14.6 - Math.max(0, u - 8) * 0.045 })),
]
