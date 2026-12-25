import { rgb, wallFrame } from '../../geo/MeshBuilder.js'

export const GREY = rgb('#a9a9a4')
export const DOT = rgb('#f2f2ee')
export const WHITE = rgb('#d4d5d2')
export const DARK = rgb('#23282c')
export const STEEL = rgb('#767d82')
export const RED = rgb('#c23a22')
export const LAMP = '#ffdba6'
export const BULB = [2.2, 1.8, 1.1]
export const COOL = '#dfeaff'

/** Height of the flat roof, from the laser scan. The ground is at about -5. */
export const ROOF = 3.65
export const FOOT = -5.6

/** Wall from `a` to `b` with the open side towards the place `out`. */
export function wallBetween(a, b, out) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
  const length = Math.hypot(dx, dz)
  const r = [dx / length, dz / length]
  const side = Math.sign((out[0] - a[0]) * -r[1] + (out[1] - a[1]) * r[0])
  return { ...wallFrame(a, r, [-r[1] * side, r[0] * side]), length }
}

// Corners of the main walls. The names give the direction in which each corner looks.
export const NORTH = [688.9, 356.2]
export const WEST = [663, 397.6]
const SQUARE = [640, 360]
const PROMENADE = [660, 440]
const EAST = [760, 410]

/** The front to the square, from the car park entrance to the main door. */
export const FRONT = wallBetween(NORTH, [667.3, 389.5], SQUARE)
export const DOORS = wallBetween([667.3, 389.5], WEST, SQUARE)
const [END, CORNER] = [[700.8, 442.2], [708.8, 440.6]]
/** The long glass front to the promenade. The terrace and its roof go on past its end, and a footpath passes below them. */
export const LONG = wallBetween(WEST, END, PROMENADE)
/** The short wall below the roof of the terrace. */
export const SHORT = wallBetween(END, CORNER, [710, 455])

export const PLAIN = [
  [CORNER, [745.5, 428.5]], [[745.5, 428.5], [738.9, 408.4]], [[738.9, 408.4], [725.2, 412.9]],
  [[725.2, 412.9], [724.3, 407]], [[724.3, 407], [730.4, 405.2]], [[730.4, 405.2], [728.5, 398.9]], [[728.5, 398.9], [738, 390.6]],
  [[738, 390.6], [717.4, 367.9]], [[717.4, 367.9], [712.9, 372.6]], [[712.9, 372.6], NORTH],
]
const outside = [[740, 460], EAST, [735, 395], [735, 409], [728, 409], [740, 402], [745, 402], [745, 365], [700, 360], [705, 355]]
export const plainWalls = () => PLAIN.map(([a, b], i) => wallBetween(a, b, outside[i]))

/** Outline of the whole house without the roofs that hang over the square and the terrace. */
export const HOUSE = [NORTH, [667.3, 389.5], WEST, END, CORNER, ...PLAIN.slice(0, 9).map(([, b]) => b)]
