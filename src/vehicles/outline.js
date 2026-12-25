import { beside } from '../bus/place.js'
import { distanceToSegment, inside } from '../geo/polygon.js'
import { TYPES } from './types.js'

/** The corners of a vehicle at a place { x, z, dx, dz }, with some room around it. */
export function outline(place, type, room = 0) {
  const { width, nose, tail } = TYPES[type]
  const half = width / 2 + room
  return [[-half, nose - room], [half, nose - room], [half, tail + room], [-half, tail + room]].map(([right, back]) => beside(place, right, back))
}

/** Distance from a point to an outline, and 0 inside it. */
export const distanceTo = (ring, x, z) => (inside(ring, x, z) ? 0 : Math.min(...ring.map((p, i) => distanceToSegment(x, z, p, ring[(i + 1) % ring.length]))))

const crosses = (a, b, c, d) => {
  // For points on one line the calculation gives a very small number of either sign.
  const side = (p, q, r) => {
    const area = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    return Math.abs(area) < 1e-9 ? 0 : Math.sign(area)
  }
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)
}

/** Distance between a line [a, b] and an outline, and 0 when they cross. */
export function distanceToLine(ring, a, b) {
  if (inside(ring, ...a) || inside(ring, ...b) || ring.some((p, i) => crosses(p, ring[(i + 1) % ring.length], a, b))) return 0
  return Math.min(distanceTo(ring, ...a), distanceTo(ring, ...b), ...ring.map((p) => distanceToSegment(...p, a, b)))
}

/** Distance between two outlines, and 0 when they overlap. */
export const distanceBetween = (one, two) => Math.min(...two.map((p, i) => distanceToLine(one, p, two[(i + 1) % two.length])))
