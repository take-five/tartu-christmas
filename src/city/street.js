import { closestOnSegment, inside } from '../geo/polygon.js'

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
