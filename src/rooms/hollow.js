import { closestOnSegment, inside } from '../geo/polygon.js'
import { along } from '../passages/cut.js'

/** The place on a ring that is nearest to a point, `d` metres from it: { d, i, t, at }. */
export function nearestOn(ring, [x, z]) {
  let best = { d: Infinity }
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    const at = closestOnSegment(x, z, a, b)
    const d = Math.hypot(at[0] - x, at[1] - z)
    if (d < best.d) best = { d, i, at, t: Math.hypot(at[0] - a[0], at[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]) }
  })
  return best
}

const apart = (points) => points.filter((p, i) => {
  const q = points[(i + 1) % points.length]
  return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3
})

/** One room cut out of one outline. With one door the wall is one ring around the room, and each other door divides it once more. */
function cut(outline, room) {
  // An outline runs from the right to the left, as a person in front of the wall sees it. So does the near wall of the room.
  const doors = room.doors.map(({ sides: [left, right] }) => ({
    from: { out: nearestOn(outline, right.out), in: right.in },
    to: { out: nearestOn(outline, left.out), in: left.in },
  })).sort((a, b) => a.from.out.i - b.from.out.i || a.from.out.t - b.from.out.t)
  return doors.map((door, k) => {
    const next = doors[(k + 1) % doors.length]
    return apart([...along(outline, door.to.out, next.from.out), ...along(room.ring, door.to.in, next.from.in).reverse()])
  })
}

/**
 * The walls around rooms, for the player alone: the outlines `rings` with the rooms and their doorways cut out. People and dogs
 * use the whole outlines, so none of them comes into a room. A landmark adds the result to its collider as `hollow`.
 */
export const hollowed = (rings, rooms) => rooms.reduce((parts, room) => parts.flatMap((part) => (inside(part, ...room.ring[0]) ? cut(part, room) : [part])), rings)
