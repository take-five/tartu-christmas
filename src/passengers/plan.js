import { ROWS } from '../bus/model/cabin.js'
import { SEATS } from '../bus/seats.js'
import { BUS, DOORS } from '../bus/size.js'

const HALF = BUS.width / 2
/** Height of the cushion above the floor below a seat. */
const CUSHION = 0.455
/** The feet of somebody who gets up stand this far before the middle of the seat, and the hips of somebody who sits are this far before it. */
const [LEGS, HIPS] = [0.42, 0.02]
/** The place where people wait beside a door, and the edge of the floor inside. */
export const BESIDE = HALF + 0.75
export const EDGE = 1

const isOfPlayer = (x, z) => SEATS.some((s) => Math.hypot(s.x - x, s.z - z) < 0.35)

/**
 * The seats for passengers, in the axes of the bus: { x, z, floor, cushion, front, hips, inner }. The seats of the player stay free.
 * `inner` is the seat between this one and the aisle.
 */
export const PLACES = ROWS.flatMap(({ z, raise, xs }) => xs.filter((x) => !isOfPlayer(x, z)).map((x) => {
  const floor = BUS.floor + raise
  return { x, z, floor, cushion: floor + CUSHION, front: z - LEGS, hips: z - HIPS }
}))
for (const seat of PLACES) seat.inner = PLACES.find((s) => s.z === seat.z && Math.sign(s.x) === Math.sign(seat.x) && Math.abs(s.x) < Math.abs(seat.x))

/** Points from a seat to the ground beside a door. */
export const wayOut = (seat, door) => [{ x: 0, z: seat.front }, { x: 0, z: DOORS[door] }, { x: EDGE, z: DOORS[door] }, { x: BESIDE, z: DOORS[door] }]

export const wayIn = (seat, door) => [...wayOut(seat, door).slice(0, 3).reverse(), { x: seat.x, z: seat.front }]

/** The number of the door that is nearest to a place along the bus, out of the allowed ones. */
export const nearestDoor = (z, allowed) => allowed.reduce((best, d) => (Math.abs(DOORS[d] - z) < Math.abs(DOORS[best] - z) ? d : best))
