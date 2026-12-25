import { closestOnSegment } from '../../geo/polygon.js'

/** Metres between two points of an opening that the eye looks for, and the distance of an opening from the wall that it is in. */
const [STEP, NEAR] = [0.3, 0.1]

const side = ([ax, ay], [bx, by], [px, py]) => (bx - ax) * (py - ay) - (by - ay) * (px - ax)
const cross = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0

/**
 * Tells whether the walls of a hall leave a free line from a place on the map to an opening of the same storey. The page draws
 * the whole city behind an opening, so it must not do that for a door around the corner.
 */
export function sightOf(room, opening) {
  const { sides, islands = [] } = room.hall.storeys.findLast(({ y }) => (opening.y ?? 0) >= y)
  const lines = [sides, ...islands].flatMap((list) => list.map((one, i) => ({ a: one.from, b: list[(i + 1) % list.length].from, isStreet: one.isStreet })))
  const walls = lines.filter(({ isStreet }) => !isStreet)
  const [left, right] = opening.sides.map((s) => room.frame.local(...s.in.at))
  const inWall = (p) => lines.some(({ a, b, isStreet }) => {
    const [u, v] = closestOnSegment(...p, a, b)
    return isStreet && Math.hypot(u - p[0], v - p[1]) < NEAR
  })
  // An opening at the end of a slope or in a wall of its own is not in the outline of the storey.
  if (!inWall(left) || !inWall(right)) return () => true
  const count = Math.ceil(opening.w / STEP)
  const points = Array.from({ length: count + 1 }, (_, k) => left.map((v, i) => v + ((right[i] - v) * (0.02 + (0.96 * k) / count))))
  return (x, z) => {
    const eye = room.frame.local(x, z)
    return points.some((p) => !walls.some(({ a, b }) => cross(eye, p, a, b)))
  }
}
