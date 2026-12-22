import { closestOnSegment, edge, inside } from '../geo/polygon.js'

// `reach` is the largest distance from the middle of the road to a facade.
// Sidewalks and paths are left out because they run in front of most streets.
const SHOPPING = { reach: 12, shops: true, light: 7.5 }
const MAIN = { reach: 20, shops: true, light: 5 }
const TRUNK = { reach: 24, shops: false, light: 4 }
const YARD = { reach: 12 }
const ROADS = {
  pedestrian: SHOPPING,
  living_street: SHOPPING,
  residential: { reach: 12, shops: true, light: 5 },
  unclassified: { reach: 12, shops: true, light: 5 },
  tertiary: MAIN,
  secondary: MAIN,
  primary: MAIN,
  trunk: TRUNK,
  service: YARD,
}

/** The street that a wall looks onto, or null for a wall that looks onto a yard or another house. */
export function streetInFront({ a, b, normal }, { roads, buildings }) {
  const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  let best = Infinity
  let street
  let nearest
  for (const { kind, line, area } of roads) {
    const type = ROADS[kind]
    if (!type || area) continue
    for (let i = 1; i < line.length; i++) {
      const p = closestOnSegment(x, z, line[i - 1], line[i])
      const [dx, dz] = [p[0] - x, p[1] - z]
      const d = Math.hypot(dx, dz)
      const ahead = dx * normal[0] + dz * normal[1] > d * 0.7
      if (ahead && d < best && d <= type.reach) [best, street, nearest] = [d, type, p]
    }
  }
  if (!street?.light) return null
  for (let d = 0.8; d < best; d += 1.5) {
    const t = d / best
    if (buildings.some((o) => inside(o.ring, x + (nearest[0] - x) * t, z + (nearest[1] - z) * t))) return null
  }
  return street
}

/** A wall that a neighbour covers has no windows and no eaves. */
export function sharedWith(ring, i, others) {
  const { a, b, normal, length } = edge(ring, i)
  const covered = [0.2, 0.5, 0.8].map((t) => {
    const [x, z] = [a[0] + (b[0] - a[0]) * t + normal[0] * 0.7, a[1] + (b[1] - a[1]) * t + normal[1] * 0.7]
    return others.find((o) => inside(o.ring, x, z))
  }).filter(Boolean)
  return covered.length >= 2 || (length < 2 && covered.length) ? covered[0] : null
}

/** Named footpaths with houses, such as Lüübeki, are narrow. */
const PATH_REACH = 8

/**
 * The name of the street that a wall faces at one point, or null. Unlike `streetInFront`, this ignores
 * yard lanes, because a sign has the name of the street behind the lane.
 */
export function streetFrom([x, z], normal, { roads, buildings }) {
  let best = { distance: Infinity }
  for (const { kind, name, line, area } of roads) {
    if (area && inside(line, x + normal[0], z + normal[1])) return name
    const reach = ROADS[kind]?.reach ?? PATH_REACH
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]]
      const [px, pz] = closestOnSegment(x, z, a, b)
      const [dx, dz] = [px - x, pz - z]
      const distance = Math.hypot(dx, dz)
      const across = Math.abs((b[0] - a[0]) * normal[0] + (b[1] - a[1]) * normal[1]) > Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.6
      if (across || distance > reach || distance >= best.distance || dx * normal[0] + dz * normal[1] < distance * 0.7) continue
      best = { distance, name, px, pz }
    }
  }
  if (!best.name) return null
  for (let d = 0.8; d < best.distance; d += 1.5) {
    const t = d / best.distance
    if (buildings.some((o) => inside(o.ring, x + (best.px - x) * t, z + (best.pz - z) * t))) return null
  }
  return best.name
}
