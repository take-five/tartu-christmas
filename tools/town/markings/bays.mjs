// Rows of parking spaces in open car parks, at the places where parkCars.mjs can put cars.
import { BAY } from '../../../src/city/markings/sizes.js'
import { Lookup, boxOf } from '../../../src/geo/Lookup.js'
import { area, distanceToSegment, inside } from '../../../src/geo/polygon.js'
import { inCarPark } from '../traffic/places.mjs'

/** A line stays this far from the middle of a lane, from a house and from a crossing. */
const ROOM = { lane: 2.5, house: 0.3, crossing: 3 }

/** Shorter rows are only leftovers between lanes. */
const FEWEST = 3

/** With these numbers `inCarPark` fills each space, and each car stands exactly in the middle. */
function everyone() {
  let first = true
  return () => {
    const v = first ? 1 : 0.5
    first = false
    return v
  }
}

/** Each row as { x, z, dx, dz, count }: the start of its middle line, the direction, and the number of spaces. */
export function findBays(map, city, crossings) {
  const isOpen = ({ amenity, building, parking = 'surface', access }) => amenity === 'parking' && !building && ['surface', 'street_side', 'lane'].includes(parking) && access !== 'no'
  const lanes = new Lookup([...map.ways.values()].filter((w) => w.tags.highway === 'service').flatMap((w) => w.points.slice(1).map((b, i) => ({ a: w.points[i], b }))), ({ a, b }) => [a, b])
  const plots = city.landmarks.filter((l) => l.outside).flatMap((l) => l.module.keepOut?.(l) ?? [])
  const taken = new Lookup()
  const rows = []
  for (const { tags, points } of [...map.ways.values(), ...map.areas]) {
    if (!isOpen(tags) || points.length < 4 || Math.abs(area(points)) <= 12 || !points.every(([x, z]) => inside(city.area, x, z))) continue
    // The two sides of a lane come in turn.
    let recent = []
    for (const { x, z, dx, dz } of inCarPark(points, lanes, everyone())) {
      const corner = (f, r) => [x + dx * f - dz * r, z + dz * f + dx * r]
      const ring = [corner(-2.4, -1.2), corner(2.4, -1.2), corner(2.4, 1.2), corner(-2.4, 1.2)]
      const spots = [...ring, [x, z]]
      const isFree = !spots.some(([a, b]) => lanes.at(a, b, 3).some((s) => distanceToSegment(a, b, s.a, s.b) < ROOM.lane)
        || city.buildingLookup.at(a, b, ROOM.house).some((h) => inside(h.ring, a, b))
        || crossings.at(a, b, ROOM.crossing).some((c) => Math.hypot(c.x - a, c.z - b) < ROOM.crossing)
        || plots.some((p) => inside(p, a, b))
        || taken.at(a, b).some((other) => inside(other, a, b)))
      if (!isFree) continue
      taken.add(ring, boxOf(ring))
      const before = recent.find((p) => Math.abs(Math.hypot(x - p.x, z - p.z) - BAY.period) < 0.05 && Math.abs((x - p.x) * dx + (z - p.z) * dz) < 0.05)
      const row = before?.row ?? []
      if (!before) rows.push(row)
      const place = { x, z, dx, dz, row }
      row.push(place)
      recent = [place, ...recent.slice(0, 2)]
    }
  }
  return rows.filter((row) => row.length >= FEWEST).map((row) => {
    const [p, q] = [row[0], row.at(-1)]
    const length = Math.hypot(q.x - p.x, q.z - p.z)
    const [dx, dz] = [(q.x - p.x) / length, (q.z - p.z) / length]
    return { x: p.x - (dx * BAY.period) / 2, z: p.z - (dz * BAY.period) / 2, dx, dz, count: row.length }
  })
}
