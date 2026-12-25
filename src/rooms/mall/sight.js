import * as THREE from 'three'
import { closestOnSegment } from '../../geo/polygon.js'
import { holesIn, outlinesOf, storeyAt } from './storeys.js'

/** Metres between two points of an opening that the eye looks for, and the distance of an opening from the wall that it is in. */
const [STEP, NEAR] = [0.3, 0.1]
/** The same step for the holes in the floors, which are larger. */
const HOLE_STEP = 0.6
/** Eyes this many metres above a floor belong to its storey. */
const EYES = 0.3

const side = ([ax, ay], [bx, by], [px, py]) => (bx - ax) * (py - ay) - (by - ay) * (px - ax)
const cross = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0

/**
 * Tells whether the walls of a hall leave a free line from a place on the map to an opening of the same storey. The page draws
 * the whole city behind an opening, so it must not do that for a door around the corner.
 */
export function sightOf(room, opening) {
  const lines = linesOf(room.hall.storeys[storeyAt(room.hall, opening.y ?? 0)])
  const [left, right] = opening.sides.map((s) => room.frame.local(...s.in.at))
  const inWall = (p) => lines.some(({ a, b, isStreet }) => {
    const [u, v] = closestOnSegment(...p, a, b)
    return isStreet && Math.hypot(u - p[0], v - p[1]) < NEAR
  })
  // An opening at the end of a slope or in a wall of its own is not in the outline of the storey.
  if (!inWall(left) || !inWall(right)) return () => true
  const count = Math.ceil(opening.w / STEP)
  const points = Array.from({ length: count + 1 }, (_, k) => left.map((v, i) => v + ((right[i] - v) * (0.02 + (0.96 * k) / count))))
  return clearTo(room, lines, points)
}

/** The outlines of a storey: the walls of the hall and those of the shops that stand free in it. */
const linesOf = (storey) => [...outlinesOf(storey), ...(storey.islands ?? [])].flatMap((list) => list.map((one, i) => ({ a: one.from, b: list[(i + 1) % list.length].from, isStreet: one.isStreet })))

/** Tells whether a place on the map has a free line to one of the `points` [u, v]. */
function clearTo(room, lines, points) {
  const walls = lines.filter(({ isStreet }) => !isStreet)
  return (x, z) => {
    const eye = room.frame.local(x, z)
    return points.some((p) => !walls.some(({ a, b }) => cross(eye, p, a, b)))
  }
}

/**
 * Tells which storeys of a hall somebody sees, as a set of their numbers. Another storey is seen only through the holes in the
 * floors between. `isInPicture(box)` looks at the picture of the camera. `eye` is a place on the map for a person in the hall,
 * and `from` has the storeys whose doors and windows a person on the street sees.
 */
export function storeysSeen(room, floor) {
  const { storeys } = room.hall
  const gaps = storeys.slice(1).map(({ y }, k) => holesIn(room.hall, k + 1).map((ring) => {
    const points = ring.flatMap((a, i) => {
      const b = ring[(i + 1) % ring.length]
      const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / HOLE_STEP)
      return Array.from({ length: count }, (_, n) => a.map((v, j) => v + ((b[j] - v) * n) / count))
    })
    // Eyes that come up an escalator are in the box until they belong to the upper storey.
    const [low, high] = [storeys[k].y + storeys[k].height, y + EYES].map((up) => floor + up)
    const box = new THREE.Box3().setFromPoints(ring.map((p) => room.frame.at(...p)).flatMap(([x, z]) => [new THREE.Vector3(x, low, z), new THREE.Vector3(x, high, z)]))
    return { box, isClear: [k, k + 1].map((n) => clearTo(room, linesOf(storeys[n]), points)) }
  }))
  return ({ eye, from = [] }, isInPicture) => {
    const seen = new Set(from)
    if (eye) {
      const own = storeyAt(room.hall, eye.y - floor - EYES)
      seen.add(own)
      for (let k = own; k < gaps.length && gaps[k].some(({ box, isClear }) => isInPicture(box) && (k > own || isClear[0](eye.x, eye.z))); k++) seen.add(k + 1)
      for (let k = own - 1; k >= 0 && gaps[k].some(({ box, isClear }) => isInPicture(box) && (k < own - 1 || isClear[1](eye.x, eye.z))); k--) seen.add(k)
    }
    // From the street a person looks up through the holes, and the floor hides what lies below it.
    for (const first of from) for (let k = first; k < gaps.length && gaps[k].some(({ box }) => isInPicture(box)); k++) seen.add(k + 1)
    return seen
  }
}
