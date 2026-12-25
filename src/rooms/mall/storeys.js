import { closestOnSegment, inside } from '../../geo/polygon.js'
import { HALF_WIDTH, clearFrom, heightAt } from './escalator.js'
import { rectangle } from './frames.js'

/** An obstacle of one floor goes from a little below it to this high above it, in metres. */
const [BELOW, ABOVE] = [0.6, 2.4]
/** Metres in a second. */
const SPEED = 0.5
const RAIL = 0.08

export const ringOf = (sides) => sides.map(({ from }) => from)
/** The outlines of a storey: the main one, and those of parts that only stairs or lifts connect with it. */
export const outlinesOf = ({ sides, annexes = [] }) => [sides, ...annexes]
const edgesOf = (ring) => ring.map((a, i) => [a, ring[(i + 1) % ring.length]])

/** The glass roof: `at` is its place [u0, v0, u1, v1], `turn` turns it as in `turned`, `storey` is the one that it stands on, the last one if there is no other, and `eaves` is its lower edge in metres above the ceiling there. A hall with `skylight: null` has none. */
export const skylightOf = (hall) => (hall.skylight === null ? null : { at: hall.openings[0], storey: hall.storeys.length - 1, eaves: 0.5, ...hall.skylight })

/** The corners of a hole go clockwise from above, as those of a room do. */
const hole = (box) => rectangle(box).reverse()

/** The corners of a box that is turned around the start of the room. Its second axis goes the way that an escalator with this `turn` goes up. */
export function turned(box, turn = 0) {
  if (!turn) return hole(box)
  const [s, c] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)]
  return hole(box).map(([p, q]) => [p * c + q * s, q * c - p * s])
}

/** The holes in the floor `k`. */
export function holesIn(hall, k) {
  return hall.openings.flatMap((o) => (Array.isArray(o) ? (k ? [hole(o)] : []) : o.storeys.includes(k) ? [o.ring] : []))
}

/** The holes in the ceiling of the storey `k`: those of the next floor, and the shaft of the glass roof. */
export function holesAbove(hall, k) {
  const roof = skylightOf(hall)
  return [...(k + 1 < hall.storeys.length ? holesIn(hall, k + 1) : []), ...(roof?.storey === k ? [turned(roof.at, roof.turn)] : [])]
}

/** How far a sloping part of a floor lies above the rest of the floor at [u, v], and 0 beside it. */
export function riseAt({ storeys }, k, place) {
  const slope = place && storeys[k].slopes?.find(({ ring }) => inside(ring, ...place) || edgesOf(ring).some(([a, b]) => {
    const [u, v] = closestOnSegment(...place, a, b)
    return Math.hypot(u - place[0], v - place[1]) < 0.02
  }))
  return slope ? heightOn(slope, place) : 0
}

/** A slope goes up from the line through `from` to the line through `to`. */
export function heightOn({ from, to, rise }, [u, v]) {
  const way = [to[0] - from[0], to[1] - from[1]]
  const share = ((u - from[0]) * way[0] + (v - from[1]) * way[1]) / (way[0] ** 2 + way[1] ** 2)
  return rise * Math.max(0, Math.min(1, share))
}

/** Adds to each escalator the direction `along` it, the height `y` of its foot and its `rise`. A storey without a `height` has that of the room. */
export const withFeet = (hall, height) => ({
  ...hall,
  storeys: hall.storeys.map((storey) => ({ height, ...storey })),
  escalators: hall.escalators.map((e) => {
    const { storey, at, turn = 0 } = e
    const a = (turn * Math.PI) / 180
    const y = hall.storeys[storey].y + riseAt(hall, storey, at)
    return { ...e, turn, along: [Math.sin(a), Math.cos(a)], y, rise: e.rise ?? hall.storeys[storey + 1].y - y }
  }),
})

/** A place as [metres to the right, metres up along the escalator] from its foot. */
const onSteps = ({ at, along: [s, c] }, [u, v]) => [(u - at[0]) * c - (v - at[1]) * s, (u - at[0]) * s + (v - at[1]) * c]
const beside = ({ at, along: [s, c] }, right, far) => [at[0] + right * c + far * s, at[1] - right * s + far * c]

/** The escalators at [u, v], each with the height of its steps there above the first floor. */
const under = ({ hall }, place) => hall.escalators.flatMap((e) => {
  const [right, far] = onSteps(e, place)
  return Math.abs(right) < HALF_WIDTH && far >= 0 && far <= e.run ? [{ e, right, y: e.y + heightAt(e, far) + 0.02 }] : []
})

/** The number of the storey that a height above the first floor belongs to. */
export const storeyAt = ({ storeys }, y) => Math.max(0, storeys.findLastIndex((storey) => y >= storey.y))

/** The heights at [u, v] above the first floor on which a person can stand. */
export function heightsAt(room, place) {
  const { hall } = room
  const spot = room.frame.at(...place)
  const doors = room.doors.filter((_, i) => inside(room.ways[i], ...spot)).map(({ y }) => y)
  const floors = hall.storeys.flatMap((storey, k) => {
    const { y, islands = [] } = storey
    const isFloor = outlinesOf(storey).some((sides) => inside(ringOf(sides), ...place)) && ![...holesIn(hall, k), ...islands.map(ringOf)].some((hole) => inside(hole, ...place))
    return isFloor ? [y + riseAt(hall, k, place)] : []
  })
  const all = [...doors, ...floors, ...under(room, place).map(({ y }) => y)]
  return all.length ? all : [0]
}

/** How far an escalator carries a person with the feet at `y` above the first floor in `dt` seconds, as metres [u, v]. */
export function carried(room, place, y, dt) {
  const step = under(room, place).find((s) => Math.abs(s.y - y) < 0.3)
  if (!step || step.e.isStairs) return null
  // People stand on the right, so the right lane goes up.
  return step.e.along.map((k) => k * (step.right > 0 ? 1 : -1) * SPEED * dt)
}

/** Where the railing from `a` to `b` on the floor `k` is open for escalators, as [s0, s1] in metres from `a`. */
export function waysIn({ hall }, k, a, b) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const dir = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  return hall.escalators.flatMap((e) => {
    const end = e.storey === k ? e.at : e.storey + 1 === k ? beside(e, 0, e.run) : null
    if (!end || Math.abs(dir[0] * e.along[0] + dir[1] * e.along[1]) > 0.3) return []
    const [u, v] = [end[0] - a[0], end[1] - a[1]]
    const s = u * dir[0] + v * dir[1]
    return Math.abs(u * dir[1] - v * dir[0]) < 0.3 && s > 0 && s < length ? [[s - HALF_WIDTH, s + HALF_WIDTH]] : []
  })
}

/** The parts of a railing of this length that stay closed. */
export function railParts(length, gaps) {
  if (!gaps.length) return [[0, length]]
  return [[0, gaps[0][0]], [gaps[0][1], length]].filter(([a, b]) => b - a > 0.1)
}

/** True when the outline of the first floor is the outline of the whole room. Otherwise it needs walls of its own. */
const isWhole = ({ plan, hall: { storeys: [{ sides }] } }) => plan.length === sides.length && sides.every(({ from }, i) => from[0] === plan[i][0] && from[1] === plan[i][1])

/** The railings, the inner walls and the sides of the escalators, as obstacles of Walker.js. */
export function hallColliders(room, floor) {
  const { hall } = room
  const { storeys, escalators } = hall
  const line = (a, b, limits) => ({ from: room.frame.at(...a), to: room.frame.at(...b), r: RAIL, ...limits })
  const walls = storeys.flatMap((storey, k) => {
    const { y, islands = [] } = storey
    if (!k && isWhole(room)) return []
    const limits = { y0: floor + y - BELOW, y1: floor + y + ABOVE }
    // The outline of the house is the obstacle beside the doors.
    const solid = [...outlinesOf(storey), ...islands].flatMap((list) => edgesOf(ringOf(list)).filter((_, i) => !list[i].isStreet))
    const rails = holesIn(hall, k).flatMap(edgesOf).flatMap(([a, b]) => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      const at = (s) => a.map((p, i) => p + ((b[i] - p) * s) / length)
      return railParts(length, waysIn(room, k, a, b)).map((part) => part.map(at))
    })
    return [...solid, ...rails].map(([a, b]) => line(a, b, limits))
  })
  const steps = escalators.flatMap((e) => {
    const sides = (d0, d1, low) => [-HALF_WIDTH, ...(e.isStairs ? [] : [0]), HALF_WIDTH].map((s) => line(beside(e, s, d0), beside(e, s, d1), { y0: floor + e.y + low - BELOW, y1: floor + e.y + Math.max(0, e.rise) + ABOVE }))
    const across = (d, y1) => line(beside(e, -HALF_WIDTH, d), beside(e, HALF_WIDTH, d), { y1 })
    if (e.isOpenBelow) {
      const d = clearFrom(e)
      return [...sides(0, d, 0), ...sides(d, e.run, heightAt(e, d)), { ...across(d, floor + e.y + 1), y0: floor + e.y - BELOW }]
    }
    // Nobody walks into the space below the upper end.
    return [...sides(0, e.run, Math.min(0, e.rise)), ...(e.storey ? [] : [{ ...across(e.run, floor + e.y + ABOVE), y0: floor + e.y - BELOW }])]
  })
  return [...walls, ...steps]
}
