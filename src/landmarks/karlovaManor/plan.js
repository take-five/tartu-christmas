import { planFrame } from '../parts/blocks.js'
import { leftToRight } from '../parts/frames.js'

// `u` runs along the side of Salme street from the park to the gate, and `v` from the street into the garden. The outline and the heights
// of the eaves and ridges are from the 3D building model. The rest was measured in photos.
export const at = planFrame([511.4, 966.3], [530.4, 1002])
export const wall = (left, right) => leftToRight(at(...left), at(...right))

export const FOOT = 9.4
export const PLINTH = 11.75
/** Sill and height of the windows of the two storeys. */
export const LOW = [12.35, 1.15]
export const HIGH = [14.95, 1.65]

/** The old house, with a cross wing that has a stepped gable at each end. */
export const OLD = { u: [0, 40.4], v: [0, 11.95], eave: 17.1, ridge: 22.5, ends: [2.8, 37.7] }
export const CROSS = { u: [15.2, 24.9], v: [-2.6, 14.95], eave: 19.25, ridge: 23.5 }
/** The house in the English style: a long wing, and a wing with a gable on the street. */
export const LONG = { u: [38.4, 63.1], v: [7.55, 17.05], eave: 17.4, ridge: 21.25, ends: [42.6, 66.5] }
export const GABLE = { u: [63.1, 75.4], v: [-8.1, 9.9], eave: 18.1, ridge: 23.42 }
export const EAST = { u: [63.1, 75.4], v: [9.9, 16.95], eave: 18.1, ridge: 21.93 }
export const TOWER = { at: [75.4, 13.45], r: 3.5 }
/** A look-out of boards on the roof. */
export const HUT = { u: [66.3, 72.4], v: [8.8, 14.6], high: 26.92, low: 25.32 }

/** The wall along the street, from the corner of the gable: a low part, a part with a small door, the gate, and a part with a blind door. */
export const STREET = { low: [75.45, 81.7], door: [81.7, 86.4], gate: [86.4, 91.8], blind: [91.8, 95], stones: [95, 99.6] }
