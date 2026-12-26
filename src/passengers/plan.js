import { NEWS, ROWS } from '../bus/model/cabin.js'
import { SEATS } from '../bus/seats.js'
import { BUS, DOORS } from '../bus/size.js'

const HALF = BUS.width / 2
/** Height of the cushion above the floor below a seat. */
const CUSHION = 0.455
/** The feet of somebody who gets up stand this far before the middle of the seat, and the hips of somebody who sits are this far before it. */
const [LEGS, HIPS] = [0.42, 0.02]
/** Middle of the head above the cushion. */
const HEAD = 0.82
/** The place where people wait beside a door, and the edge of the floor inside. */
export const BESIDE = HALF + 0.75
export const EDGE = 1

const isOfPlayer = (x, z) => SEATS.some((s) => Math.hypot(s.x - x, s.z - z) < 0.35)

/** Somebody in the seat before the player would fill half of the picture with a dark back. */
const isBeforePlayer = (x, z) => SEATS.some((s) => Math.abs(s.x - x) < 0.2 && z < s.z && z > s.z - 1)

/** The cover of a rear wheel is where the feet of somebody in this window seat would be. */
const hasNoFootroom = (x, z) => Math.abs(x) > 0.75 && z - LEGS > BUS.wheelbase / 2 - 0.6 && z - LEGS < BUS.wheelbase / 2 + 0.6

/** Two seats of one row are side by side when they are nearer than this, in metres. */
const PAIR = 0.6

/** Somebody in this seat has the head between the eyes of the player and the panel with the next stop. */
const coversNews = ({ x, cushion, hips }) => SEATS.some((eye) => {
  const panel = NEWS.filter(({ z }) => z < eye.z - 1).sort((a, b) => b.z - a.z)[0]
  const share = (eye.z - hips) / (eye.z - panel.z)
  if (share <= 0 || share >= 1) return false
  const outside = (at, from, [a, b]) => Math.max(from + (a - from) * share - at, at - from - (b - from) * share, 0)
  return Math.hypot(outside(x, eye.x, panel.x), outside(cushion + HEAD, eye.y, panel.y)) < 0.2
})

/**
 * The seats for passengers, in the axes of the bus: { x, z, floor, cushion, front, hips, inner }. The seats of the player stay free,
 * and so do those right before them, those that would hide the panel with the next stop, and one behind the cover of a wheel.
 * `inner` is the seat between this one and the aisle.
 */
export const PLACES = ROWS.flatMap(({ z, raise, xs }) => xs.filter((x) => !isOfPlayer(x, z) && !isBeforePlayer(x, z) && !hasNoFootroom(x, z)).map((x) => {
  const floor = BUS.floor + raise
  return { x, z, floor, cushion: floor + CUSHION, front: z - LEGS, hips: z - HIPS }
}).filter((place) => !coversNews(place)))
for (const seat of PLACES) seat.inner = PLACES.find((s) => s.z === seat.z && Math.sign(s.x) === Math.sign(seat.x) && Math.abs(s.x) < Math.abs(seat.x))

const isBesidePlayer = ({ x, z }) => SEATS.some((s) => Math.abs(s.z - z) < 0.15 && Math.abs(s.x - x) < PAIR)

/** How much a person dislikes a free seat. The window seat of an empty pair comes before the aisle seat, because nobody could pass later. */
function company(seat, taken) {
  if (isBesidePlayer(seat)) return 3
  if ([...taken].some((s) => s.z === seat.z && Math.abs(s.x - seat.x) < PAIR)) return 2
  return PLACES.some((s) => s.inner === seat) ? 1 : 0
}

/** The seats that people in Estonia choose first: away from others, and beside the player only when no other seat is free. */
export function quietest(seats, taken) {
  const costs = seats.map((seat) => company(seat, taken))
  const least = Math.min(...costs)
  return seats.filter((_, i) => costs[i] === least)
}

/** Points from a seat to the ground beside a door. */
export const wayOut = (seat, door) => [{ x: 0, z: seat.front }, { x: 0, z: DOORS[door] }, { x: EDGE, z: DOORS[door] }, { x: BESIDE, z: DOORS[door] }]

export const wayIn = (seat, door) => [...wayOut(seat, door).slice(0, 3).reverse(), { x: seat.x, z: seat.front }]

/** The number of the door that is nearest to a place along the bus, out of the allowed ones. */
export const nearestDoor = (z, allowed) => allowed.reduce((best, d) => (Math.abs(DOORS[d] - z) < Math.abs(DOORS[best] - z) ? d : best))
