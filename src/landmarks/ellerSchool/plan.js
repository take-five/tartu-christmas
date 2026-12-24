import { wallFrame } from '../../geo/MeshBuilder.js'
import { facing } from '../parts/windowWall.js'

// Places are in a frame of the new block: `s` goes east along its south wall and `t` goes south towards Lossi street, in metres.
// Heights in the walls count from EYE, the height of the camera of a panorama from 2016 that shows the whole courtyard.
const CORNER = [-275.07, 11.48]
const EAST = [0.944, -0.33]
const SOUTH = [0.33, 0.944]
export const EYE = 14.1

export const frame = wallFrame(CORNER, EAST, SOUTH)
/** The same frame turned, so that a wall or a railing can go from south to north. */
export const northward = wallFrame(CORNER, [-SOUTH[0], -SOUTH[1]], EAST)
export const at = (s, t) => {
  const [x, , z] = frame.at(s, 0, t)
  return [x, z]
}
const place = (x, z) => {
  const [dx, dz] = [x - CORNER[0], z - CORNER[1]]
  return [dx * EAST[0] + dz * EAST[1], dx * SOUTH[0] + dz * SOUTH[1]]
}
export const ringOf = (s0, s1, t0, t1) => [at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1)]
/** A wall between two places [s, t], from its left end for a viewer in front of it. */
export const wallFrom = (left, right, base = EYE) => facing(at(...left), at(...right), base)

export const NEW = { s1: 27.9, t0: -24.8, brick: 25.55, screen: 27.95 }
/** The glass hall between the old and the new houses. The laser scan has its roof up to 18.3 m, and the map draws it 1.4 m wider. */
export const LINK = { s0: 11.96, s1: 18.3, t1: 14.27, roof: 21.4 }
/** Open space below the first floor of the new block, before the doors. */
export const NICHE = { s1: 22.7, t0: -3.1, top: EYE + 3.1 }

const YARD = 12.5
const RISE = 0.15
export const FLOOR = YARD + 9 * RISE
export const STAIRS = { s0: LINK.s1, s1: 25.5, foot: 5.6, landing: 3.1, top: 1.78 }
/** Tops of the steps as { t0, t1, y } from the courtyard up. The fourth one is the wide landing. */
export const STEPS = Array.from({ length: 9 }, (_, k) => {
  const [from, tread, i] = k < 4 ? [STAIRS.foot, 0.35, k] : [STAIRS.landing, 0.33, k - 4]
  const t1 = from - i * tread
  return { t1, t0: k === 3 ? STAIRS.landing : t1 - tread, y: YARD + (k + 1) * RISE }
})
/** The ramp goes along the south wall, around the corner and down along the east wall. */
export const RAMP = { s1: 29.4, corner: 13.55, end: -7, foot: 13.32 }
const along = (s) => FLOOR + (RAMP.corner - FLOOR) * Math.min(1, Math.max(0, (s - STAIRS.s1) / (RAMP.s1 - STAIRS.s1)))
export const rampAt = (s, t) => (t >= 0 ? along(s) : RAMP.corner + (RAMP.foot - RAMP.corner) * Math.min(1, t / RAMP.end))

function floorAt(s, t) {
  if (s >= STAIRS.s0 && s <= STAIRS.s1 && t <= STAIRS.foot && t > STAIRS.top) return STEPS.find((step) => t <= step.t1 + 1e-9 && t >= step.t0 - 1e-9)?.y
  if (s >= LINK.s1 && s <= NICHE.s1 && t <= STAIRS.top && t >= NICHE.t0) return FLOOR
  if (s >= NICHE.s1 && s <= RAMP.s1 && t >= 0 && t <= STAIRS.top) return rampAt(s, t)
  if (s >= NEW.s1 && s <= RAMP.s1 && t < 0 && t >= RAMP.end) return rampAt(s, t)
  return undefined
}

export const courtyardFloors = () => [{ covers: (x, z) => floorAt(...place(x, z)) !== undefined, height: (x, z) => floorAt(...place(x, z)) ?? FLOOR }]

/** In the survey the ground rises to the level of the doors like a slope, because it has no steps. */
export const courtyardGrades = () => [
  { ring: ringOf(15.5, 27.4, 4.6, 14), height: () => YARD - 0.02 },
  { ring: ringOf(15.5, 26.4, 0.4, 5.6), height: (x, z) => (floorAt(...place(x, z)) ?? YARD) - 0.7 },
  { ring: ringOf(15.5, 24.5, -5, 0.6), height: () => FLOOR - 0.7 },
]
