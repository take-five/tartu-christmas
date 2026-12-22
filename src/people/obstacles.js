import { Lookup, boxOf } from '../geo/Lookup.js'
import { closestOnSegment, distanceToSegment, inside } from '../geo/polygon.js'

const BODY = 0.4

const nearRing = (ring, x, z, r) => inside(ring, x, z) || ring.some((p, i) => distanceToSegment(x, z, p, ring[(i + 1) % ring.length]) < r)

/** Returns free(x, z, y), a test whether a person fits between obstacles with the same form as in the walker of the player. */
export function clearOf(colliders, body = BODY) {
  const lookup = new Lookup()
  for (const c of colliders) lookup.add(c, c.ring ? boxOf(c.ring) : c.from ? boxOf([c.from, c.to], c.r) : [c.x - c.r, c.x + c.r, c.z - c.r, c.z + c.r])
  return (x, z, y) => !lookup.at(x, z, body).some((c) => {
    if (y < (c.y0 ?? -Infinity) || y >= (c.y1 ?? Infinity)) return false
    if (c.ring) return nearRing(c.ring, x, z, body)
    const [cx, cz] = c.from ? closestOnSegment(x, z, c.from, c.to) : [c.x, c.z]
    return Math.hypot(x - cx, z - cz) < c.r + body
  })
}

/** The same test for the whole city: no buildings, no obstacles and no river. */
export function clearInCity(city, colliders, body = BODY) {
  const { terrain, buildingLookup } = city
  const free = clearOf(colliders, body)
  // The river bank under a bridge is not water on the map, but it is not a floor either.
  const wet = (x, z, y) => terrain.water(x, z) || (y <= terrain.level + 0.02 && terrain.bed(x, z) < terrain.level)
  const shore = body * 1.5
  const around = [[0, 0], [shore, 0], [-shore, 0], [0, shore], [0, -shore]]
  return (x, z, y) => {
    if (around.some(([dx, dz]) => wet(x + dx, z + dz, y))) return false
    if (buildingLookup.at(x, z, body).some((b) => !b.landmark && nearRing(b.ring, x, z, body))) return false
    return free(x, z, y)
  }
}
