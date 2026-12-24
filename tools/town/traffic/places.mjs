// Places where people would park, before the test whether something is in the way. A place is { x, z, dx, dz, kind }.
import { closestOnSegment, inside } from '../../../src/geo/polygon.js'

/** A parking space across the lane, and one along the street, in metres. */
const [WIDE, DEEP, LONG] = [2.6, 5, 6.2]
/** Half of the lane between two rows. */
const AISLE = 3
/** Streets without a word about parking on the map have few parked cars. */
const SELDOM = 0.1

const lineLength = (points) => points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0)

/** Places at equal distances along a line: { x, z, dx, dz }. */
function every(points, step, from = step / 2) {
  const out = []
  let next = from
  let s = 0
  for (let i = 1; i < points.length; i++) {
    const [[ax, az], [bx, bz]] = [points[i - 1], points[i]]
    const size = Math.hypot(bx - ax, bz - az)
    if (!size) continue
    const [dx, dz] = [(bx - ax) / size, (bz - az) / size]
    for (; next < s + size; next += step) out.push({ x: ax + dx * (next - s), z: az + dz * (next - s), dx, dz })
    s += size
  }
  return out
}

/** Nobody parks exactly. */
const loosely = (place, random) => {
  const a = Math.atan2(place.dz, place.dx) + (random() - 0.5) * 0.06
  const s = (random() - 0.5) * 0.35
  return { ...place, x: place.x + place.dx * s, z: place.z + place.dz * s, dx: Math.cos(a), dz: Math.sin(a) }
}
/** A place beside a line, with the car across it. Some cars stand with their back to the lane. */
const across = ({ x, z, dx, dz }, side, away, random) => {
  const [nx, nz] = [-dz * side, dx * side]
  const flip = random() < 0.72 ? 1 : -1
  return loosely({ x: x + nx * away, z: z + nz * away, dx: nx * flip, dz: nz * flip }, random)
}

const contains = (ring, { x, z, dx, dz }, room = -0.4) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([f, r]) => {
  const [a, b] = [f * (DEEP / 2 - 0.3 + room), r * (0.95 + room / 2)]
  return inside(ring, x + dx * a - dz * b, z + dz * a + dx * b)
})

/** Rows of cars in a mapped car park, beside its lanes, or in rows along its longest side when no lane is mapped. */
export function inCarPark(ring, aisles, random) {
  const [xs, zs] = [0, 1].map((k) => ring.map((p) => p[k]))
  const [cx, cz] = [xs, zs].map((v) => (Math.min(...v) + Math.max(...v)) / 2)
  const reach = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + 8
  const share = 0.24 + random() * 0.4
  const taken = () => random() < share
  const near = aisles.at(cx, cz, reach).filter(({ a, b }) => {
    const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    return inside(ring, mx, mz) || inside(ring, ...a) || inside(ring, ...b) || ring.some((p) => Math.hypot(...closestOnSegment(...p, a, b).map((v, k) => v - p[k])) < 4)
  })
  const places = near.flatMap(({ a, b }) => every([a, b], WIDE).flatMap((at) => [1, -1].map((side) => across(at, side, AISLE + DEEP / 2 - 0.1, random)))).filter((p) => contains(ring, p) && taken())
  if (places.length) return places.map((p) => ({ ...p, kind: 'park' }))

  // The direction of the longest side, and the size of the car park along and across it.
  const [dx, dz] = ring.slice(1).map((b, i) => [b[0] - ring[i][0], b[1] - ring[i][1]]).sort((p, q) => Math.hypot(...q) - Math.hypot(...p)).map(([x, z]) => [x / Math.hypot(x, z), z / Math.hypot(x, z)])[0]
  const [along, over] = [ring.map(([x, z]) => x * dx + z * dz), ring.map(([x, z]) => -x * dz + z * dx)]
  const [s0, s1, d0, d1] = [Math.min(...along), Math.max(...along), Math.min(...over), Math.max(...over)]
  const at = (s, d) => ({ x: s * dx - d * dz, z: s * dz + d * dx, dx, dz })
  if (d1 - d0 < 4.2) {
    const out = []
    for (let s = s0 + LONG / 2; s < s1 - LONG / 2 + 0.6; s += LONG) if (taken()) out.push(loosely(at(s, (d0 + d1) / 2), random))
    return out.map((p) => ({ ...p, kind: 'park' }))
  }
  const out = []
  // A row, a lane, and then two rows between the next lanes.
  for (let d = d0 + DEEP / 2 + 0.1, k = 0; d < d1 - DEEP / 2 + 0.5; d += k % 2 ? DEEP : DEEP + AISLE * 2, k++) {
    for (let s = s0 + WIDE / 2; s < s1; s += WIDE) {
      const place = across(at(s, d), k % 2 ? 1 : -1, 0, random)
      if (contains(ring, place) && taken()) out.push({ ...place, kind: 'park' })
    }
  }
  return out
}

/** Cars at the edge of a street. The map tells for some streets on which side parking is allowed. */
export function alongStreet({ tags, points }, width, random) {
  const key = (side) => tags[`parking:${side}`] ?? tags['parking:both'] ?? tags[`parking:lane:${side}`]
  const isQuiet = /^(residential|unclassified|living_street)$/.test(tags.highway)
  const favourite = random() < 0.5 ? 'left' : 'right'
  return ['left', 'right'].flatMap((side) => {
    const rule = key(side)
    const mapped = ['lane', 'street_side', 'half_on_kerb', 'on_kerb', 'parallel', 'marked'].includes(rule)
    if (!mapped && (rule !== undefined || !isQuiet || side !== favourite || tags.tunnel || tags.bridge || Number.parseInt(tags.maxspeed, 10) > 50)) return []
    const share = mapped ? 0.62 : SELDOM
    const sign = side === 'right' ? 1 : -1
    const out = width / 2 + (rule === 'street_side' ? 1.1 : width > 8 ? -1 : 0.55)
    // On a one-way street all cars look in the direction of the traffic.
    const way = tags.oneway === 'yes' ? 1 : sign
    return every(points, LONG, LONG * (0.6 + random())).filter(() => random() < share)
      .map(({ x, z, dx, dz }) => ({ ...loosely({ x: x - dz * out * sign, z: z + dx * out * sign, dx: dx * way, dz: dz * way }, random), kind: 'edge' }))
  })
}

/** Rows beside the roads between blocks of flats and other large houses. */
export function inYard({ points }, houses, random) {
  const out = []
  let row = null
  for (const at of every(points, WIDE + 0.1)) {
    if (!row || row.left-- <= 0) {
      const large = houses(at.x, at.z, 22).some(({ ring, height, levels }) => (height ?? levels * 3) > 8 && lineLength(ring) > 60)
      row = { left: 3 + Math.floor(random() * 6), side: random() < 0.5 ? 1 : -1, open: large && random() < 0.34 }
    }
    if (row.open && random() < 0.7) out.push({ ...across(at, row.side, 1.75 + DEEP / 2, random), kind: 'yard' })
  }
  return out
}

/** One car on the way to a garage, some metres before the house. */
export function onDriveway({ points }, houses, random) {
  const length = lineLength(points)
  if (length < 9 || length > 60 || random() > 0.4) return []
  const line = houses(...points.at(-1), 4).length ? points : points.toReversed()
  const [place] = every(line, 1e6, length - 3.4 - random() * 2)
  if (!place) return []
  const car = { ...loosely(place, random), kind: 'drive' }
  // A driveway with no house at its end goes on to somewhere, and a car would close it.
  return houses(...line.at(-1), 4).length ? [car] : []
}
