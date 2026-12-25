import { planFrame } from '../parts/blocks.js'
import { leftToRight } from '../parts/frames.js'

// `u` runs along the front on Lina street from its left end, and `v` from the street into the yard. The outline and the heights of the
// eaves and ridges are from the 3D building model. The heights of the storeys were measured in photos.
export const at = planFrame([643.6, 969.7], [680, 947.9])
export const wall = (left, right) => leftToRight(at(...left), at(...right))

export const FOOT = -0.9
/** The band around the house between the basement and the first storey, and the cornice above the first storey. */
export const Y = { plinth: 3.8, belt: 8.1, eave: 16.7 }
/** Sill and height of the windows in each storey. */
export const ROWS = { basement: [1.05, 1.9], first: [4.9, 2.4], middle: [9.2, 2.4], upper: [13.2, 2.1] }

export const DEEP = 13
/** The middle of the front stands forward below its gable. */
export const MIDDLE = { u: [10.6, 31.85], out: 1.3, eave: 17.9, top: 22.74 }
export const EAST = { u: [29.6, 42.45], v: [0, 41.65] }
/** The stairs of the pupils stand out on the side of the school yard. */
export const BAY = { v: [6.6, 12.2], out: 0.9, middle: 9.4 }
export const HALL = { u: [0, 13.2], v: [17.6, 38.45], eave: 10.5, ridge: 14.4 }
export const LINK = { u: [0, 16.1], v: [DEEP, 17.6], eave: 15.85 }
export const STAIR = { u: [26.2, 29.6], v: [DEEP, 17.4], eave: 16.05 }
/** The north part from a later time, with an attic of dark red sheets. */
export const NEW = { u: [30.1, 41.05], v: [41.65, 70.75], top: 16.75, attic: 19.4 }
