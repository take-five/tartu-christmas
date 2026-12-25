import { wallFrame } from '../../geo/MeshBuilder.js'
import { leftToRight } from '../parts/frames.js'
import { lerp } from '../parts/span.js'

// The outline and the height of the roof are from the 3D building model. The other places were measured in photos.
/** The front edge of the roof, from left to right for a person on the pitch. Negative distances go under the roof, towards Tamme street. */
export const W = leftToRight([-528.4, 1588.3], [-584.2, 1515.2])
export const spot = (s, d) => {
  const [x, , z] = W.at(s, 0, d)
  return [x, z]
}
export const placeOf = (x, z) => {
  const [ax, , az] = W.at(0, 0)
  return [(x - ax) * W.r[0] + (z - az) * W.r[1], (x - ax) * W.n[0] + (z - az) * W.n[1]]
}
export const rect = (s0, s1, d0, d1) => [spot(s0, d0), spot(s1, d0), spot(s1, d1), spot(s0, d1)]
/** The wall across the stand at `s`. Its places count from the front edge of the roof to the back. */
export const across = (s) => wallFrame(spot(s, 0), W.n.map((v) => -v), W.r)

export const FOOT = 24
export const ROOF = { top: 38.3, under: 38, back: -18.4 }
/** Each beam lies on a pillar of concrete in the middle and on a steel post at the back. */
export const BEAMS = Array.from({ length: 11 }, (_, k) => 0.5 + 9.05 * k)

/** The lower rows of seats: `count` steps of concrete between the ends, with aisles between the blocks and a tunnel for the players. */
export const LOWER = { s0: 0.3, s1: 91.5, d: -0.9, first: 25.3, count: 8, depth: 0.8, aisles: [[6, 8.2], [20.2, 22.4], [36.6, 38.8], [51.9, 54.1], [67.1, 69.4], [82.9, 85.2]] }
export const RISE = (27.7 - LOWER.first) / (LOWER.count - 1)
export const DECK = 27.7
/** The level place behind the seats ends here, and a slope leads from it to the street. */
export const [EDGE, STREET] = [-17.6, -23]
export const TUNNEL = [27.8, 31.2, -5.6]
/** The upper seats stand on a house of concrete. */
export const UPPER = { s0: 51.2, s1: 90.7, front: -8.5, back: -14.8, floor: 30.1, first: 30.5, rise: 0.46, depth: 0.8, count: 5, from: -10, top: 33.3, aisles: [[62, 64.8], [72.6, 74.4], [80.3, 82.6]] }
export const BOX = { s0: 0, s1: 28.4, front: -7.8, back: -15.9, y0: 29.9, y1: 35.1 }
export const CLUB = { s0: 0.6, s1: 19.6, front: -9.6, back: -15.2 }
export const STAIR_HOUSE = { s0: 91.7, s1: 95.1, front: -10.8, back: -17, y0: 30.3, y1: 35.7 }

/** The lower end of the slope at `s`. */
export const foot = (ground, s) => ground(...spot(s, STREET)) + 0.03

/** Height of the steps, of the level place and of the slope, which ends on the ground at the street. */
export const heightOn = (ground) => (x, z) => {
  const [s, d] = placeOf(x, z)
  if (s > TUNNEL[0] && s < TUNNEL[1] && d > TUNNEL[2]) return -99
  if (d >= LOWER.d - LOWER.count * LOWER.depth) return LOWER.first + RISE * Math.min(LOWER.count - 1, Math.max(0, Math.floor((LOWER.d - d) / LOWER.depth)))
  return d > EDGE ? DECK : lerp(DECK, foot(ground, s), (d - EDGE) / (STREET - EDGE))
}
export const DECK_RING = [spot(LOWER.s0, LOWER.d), spot(LOWER.s1, LOWER.d), spot(LOWER.s1, STAIR_HOUSE.front), spot(STAIR_HOUSE.s1, STAIR_HOUSE.front), spot(STAIR_HOUSE.s1, STREET), spot(LOWER.s0, STREET)]
/** Tall masts with lamps, from the aerial photo. */
export const MASTS = [[-597, 1497], [-511, 1599], [-431, 1538], [-514, 1432]]
/** The middle of each goal line, from the aerial photo, and the way that the goal looks. */
export const GOALS = [[[-543.7, 1474.4], [0.61, 0.79]], [[-480.3, 1558.6], [-0.61, -0.79]]]
