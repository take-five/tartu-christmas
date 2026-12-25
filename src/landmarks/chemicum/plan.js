import { planFrame } from '../parts/blocks.js'

/** `u` goes to the north-east, to the street and the main door, and `v` to the north-west. */
export const at = planFrame([-1747.6, 1477.5], [-1699.2, 1444.8])
export const FOOT = 28.6
export const GROUND = 30.45

const block = (name, u, v, top, y0 = FOOT) => ({ name, u, v, y: [y0, top] })
/** The two high houses begin above the glass of the ground storey at their street end. */
export const BELT = 33.9
export const BLOCKS = [
  block('slab', [0, 58.4], [0, 14.5], 55.2, BELT),
  block('slab', [0, 58.4], [34, 48.5], 55.2, BELT),
  block('core', [45.8, 51.4], [-3.2, 0], 55),
  block('link', [40.8, 49.5], [14.5, 27.9], 55.2, BELT),
  block('link', [47.6, 52.6], [27.9, 34], 55.2, BELT),
  // Under the high houses the glass stands a little behind the wall above it.
  block('ground', [0, 58.1], [0.3, 14.5], BELT),
  block('ground', [0, 58.1], [34, 48.2], BELT),
  block('street', [40.8, 58.1], [14.5, 34], 34.8),
  block('north', [41, 58.4], [48.5, 58.9], 35),
  block('hall', [25.8, 58.3], [-28.4, -10.3], 38.4),
  block('street', [40.7, 57.8], [-10.3, -3.2], 34.8),
  block('street', [51.4, 57.8], [-3.2, 0.3], 34.8),
  block('plain', [40.7, 45.8], [-3.2, 0.3], 34.8),
  block('plant', [40.5, 58.3], [-36.5, -28.4], 34.9),
  block('plain', [17.4, 25.8], [-18.2, -15.2], 37.8),
]
/** The lecture hall is not square. */
export const LECTURE = { ring: [[-4.4, -5.6], [-2.4, -15.7], [-5, -28.5], [17.4, -28.5], [17.4, -5.6]].map((p) => at(...p)), top: 39 }
/** Exhaust pipes on the high roofs and round skylights on the hall. */
export const PIPES = [[8, 5], [20, 5.5], [30, 4], [38, 5], [8, 39], [20, 38.5], [31, 40], [41, 39]]
export const SKYLIGHTS = [0, 1, 2, 3, 4].flatMap((i) => [0, 1, 2, 3].map((j) => [43 + i * 3.2, -25.6 + j * 4]))
