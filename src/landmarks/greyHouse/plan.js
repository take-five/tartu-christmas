import { leftToRight } from '../parts/frames.js'

// Outline and heights are from the 3D building model. Places on the fronts are in metres from the left end, measured in photos.
export const RING = [[-140.7, 770.7], [-153.5, 744.6], [-157.5, 746.6], [-156.9, 747.8], [-164.1, 751.4], [-155.6, 767.9], [-159.2, 770.8], [-151.6, 780.4]]
export const FOOT = 19.8
export const Y = { sill: 20.75, shops: 24.1, band: 24.5, eaves: 36.55, cap: 37.6 }

/** The long front is on Pepleri street. */
export const FRONT = leftToRight(RING[0], RING[1])
/** The end wall is on Riia street, and the round corner starts at `TURN`. */
const END = leftToRight(RING[7], [-142.1, 773.2])
export const TURN = 10.05
const corner = END.at(TURN, 0)
export const RIIA = leftToRight(RING[7], [corner[0], corner[2]])

/** The round corner as flat strips: piers and windows by turns. */
const [HALF, RADIUS] = [0.73, 3.52]
const WIDTHS = [0.6, 0.95, 0.42, 0.95, 0.42, 0.95, 0.6]
const TOTAL = WIDTHS.reduce((a, b) => a + b)
const [P, Q] = [[corner[0], corner[2]], RING[0]]
const chord = Math.hypot(Q[0] - P[0], Q[1] - P[1])
const u = [(Q[0] - P[0]) / chord, (Q[1] - P[1]) / chord]
const out = [-u[1], u[0]]
/** A place on the round corner, or `d` metres in front of it. `t` goes from 0 on Riia street to 1 on Pepleri street. */
export const bend = (t, d = 0) => {
  const a = (2 * t - 1) * HALF
  const [s, h] = [(Math.sin(a) / Math.sin(HALF)) * (chord / 2) * (1 + d / RADIUS), (RADIUS + d) * Math.cos(a) - RADIUS * Math.cos(HALF)]
  return [P[0] + u[0] * (chord / 2 + s) + out[0] * h, P[1] + u[1] * (chord / 2 + s) + out[1] * h]
}
let sum = 0
const STOPS = [0, ...WIDTHS.map((w) => (sum += w) / TOTAL)]
/** The strips of the corner, `d` metres in front of the wall. */
export const strips = (d = 0) => STOPS.slice(1).map((t, k) => leftToRight(bend(STOPS[k], d), bend(t, d)))

/** The stairs stand back between two rounded edges of the long front. */
const DEEP = 0.55
const PATH = [[11.55, 0], [11.95, -0.15], [12.15, -DEEP], [14.4, -DEEP], [14.6, -0.15], [15, 0]].map(([s, d]) => { const [x, , z] = FRONT.at(s, 0, d); return [x, z] })
export const STAIRS = PATH.slice(1).map((p, k) => leftToRight(PATH[k], p))
export const BLOCKS = [[0, 11.55, [1.4, 4.2, 7, 9.75]], [15, FRONT.length, [17.45, 20.35, 23.25, 26.15]]]
/** The middle of the door, on the long front. */
export const DOOR = 13.28
