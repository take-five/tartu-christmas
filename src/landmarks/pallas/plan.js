import { wallFrame } from '../../geo/MeshBuilder.js'

// Everything is placed in metres along Riia street from the corner of Kalevi street, and in metres out from the front.
// Places behind the front are negative. Heights are those of the town, where the pavement falls from 3.8 to 0.1.
const ORIGIN = [236.46, 400.87]
const ALONG = [0.7436, -0.6687]
const OUT = [-0.6687, -0.7436]

export const spot = ([s, d]) => [ORIGIN[0] + ALONG[0] * s + OUT[0] * d, ORIGIN[1] + ALONG[1] * s + OUT[1] * d]

/** Wall between two places. `left` and `right` are those of a person who looks at it from outside. */
export function wallBetween(left, right) {
  const [p, q] = [spot(left), spot(right)]
  const length = Math.hypot(q[0] - p[0], q[1] - p[1])
  const r = [(q[0] - p[0]) / length, (q[1] - p[1]) / length]
  return { ...wallFrame(p, r, [-r[1], r[0]]), length }
}

export const box = (s0, s1, d0, d1) => [[s0, d0], [s1, d0], [s1, d1], [s0, d1]]

/** Outlines, all in the same direction as the map. */
export const MAIN = { ring: box(0, 48.9, 0, -15.7), top: 22.6 }
export const TOWER = { ring: box(48.9, 55.2, -1.6, -9), top: 26.4 }
export const PAVILION = { ring: [[48.9, -2.8], [67, -2.8], [67, -21.9], [62.3, -27.6], [48.9, -27.6]], top: 11.3 }
export const ANNEX = { ring: box(0, 9.2, -15.7, -26), top: 17.1 }
export const STOREY = { ring: box(0, 20, -6, -15.6), top: 26.4 }
/** The round room with a balcony stands on columns above the yard. */
export const ROUND = { centre: [68.4, -28], r: 6.3, under: 3.3, top: 7.6 }
/** The long flat roof above the entrances. */
export const CANOPY = { s0: 32, s1: 63.5, out: 3.6, under: 4.15, top: 4.65 }
