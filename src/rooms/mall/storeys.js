import { inside } from '../../geo/polygon.js'
import { HALF_WIDTH, heightAt } from './escalator.js'
import { rectangle } from './frames.js'

/** An obstacle of one floor goes from a little below it to this high above it, in metres. */
const [BELOW, ABOVE] = [0.6, 2.4]
/** Metres in a second. */
const SPEED = 0.5
const RAIL = 0.08

/** The escalators at [u, v], each with the height of its steps there above the first floor. */
const under = ({ hall }, [u, v]) => hall.escalators
  .filter(({ at, run }) => Math.abs(u - at[0]) < HALF_WIDTH && v >= at[1] && v <= at[1] + run)
  .map((e) => ({ e, y: hall.storeys[e.storey].y + heightAt(e, v - e.at[1]) + 0.02 }))

/** The heights at [u, v] above the first floor on which a person can stand. */
export function heightsAt(room, place) {
  const { storeys, openings } = room.hall
  const isOpen = openings.some(([u0, v0, u1, v1]) => place[0] > u0 && place[0] < u1 && place[1] > v0 && place[1] < v1)
  const upper = isOpen ? [] : storeys.slice(1).filter(({ sides }) => inside(sides.map(({ from }) => from), ...place)).map(({ y }) => y)
  return [0, ...upper, ...under(room, place).map(({ y }) => y)]
}

/** How far an escalator carries a person with the feet at `y` above the first floor in `dt` seconds, as metres [u, v]. */
export function carried(room, place, y, dt) {
  const step = under(room, place).find((s) => Math.abs(s.y - y) < 0.3)
  if (!step) return null
  // People stand on the right, so the right lane goes up.
  return [0, (place[0] > step.e.at[0] ? 1 : -1) * SPEED * dt]
}

/** Where the railing of an opening is open for an escalator, on the edge at `v` of the floor `k`: [u0, u1]. */
export const wayIn = ({ hall }, k, v) => hall.escalators
  .filter(({ at, run, storey }) => (storey === k && Math.abs(at[1] - v) < 0.3) || (storey + 1 === k && Math.abs(at[1] + run - v) < 0.3))
  .map(({ at }) => [at[0] - HALF_WIDTH, at[0] + HALF_WIDTH])

/** The railings, the walls of the upper floors and the sides of the escalators, as obstacles of Walker.js. */
export function hallColliders(room, floor) {
  const { storeys, openings, escalators } = room.hall
  const line = (a, b, limits) => ({ from: room.frame.at(...a), to: room.frame.at(...b), r: RAIL, ...limits })
  const limitsOf = (k) => ({ y0: floor + storeys[k].y - BELOW, y1: floor + storeys[k].y + ABOVE })
  const upper = storeys.slice(1).flatMap(({ sides }, n) => {
    const limits = limitsOf(n + 1)
    const walls = sides.map(({ from }, i) => line(from, sides[(i + 1) % sides.length].from, limits))
    const rails = openings.map(rectangle).flatMap((corners) => corners.flatMap((a, i) => {
      const b = corners[(i + 1) % 4]
      const [way] = a[1] === b[1] ? wayIn(room, n + 1, a[1]) : []
      if (!way) return [line(a, b, limits)]
      const [u0, u1] = [a[0], b[0]].sort((p, q) => p - q)
      return [[u0, way[0]], [way[1], u1]].filter(([p, q]) => q > p).map(([p, q]) => line([p, a[1]], [q, a[1]], limits))
    }))
    return [...walls, ...rails]
  })
  const steps = escalators.flatMap(({ at: [u, v], run, storey }) => [
    ...[-HALF_WIDTH, 0, HALF_WIDTH].map((s) => line([u + s, v], [u + s, v + run], { y0: floor + storeys[storey].y - BELOW, y1: floor + storeys[storey + 1].y + ABOVE })),
    // Nobody walks into the space below the upper end.
    ...(storey ? [] : [line([u - HALF_WIDTH, v + run], [u + HALF_WIDTH, v + run], { y1: floor + ABOVE })]),
  ])
  return [...upper, ...steps]
}
