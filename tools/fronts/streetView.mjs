import { inside } from '../../src/geo/polygon.js'

/** The height of the eyes of a player above the ground. */
export const EYE = 1.68

/** A place on the street in front of the longest described street wall, and the point to look at. */
export function streetView(city, house, front) {
  const described = new Set(front?.walls?.map((w) => w.ringPoint))
  const walls = house.walls.map((w) => ({ ...w, score: w.length * (w.street ? 4 : 1) * (described.has(w.ringPoint) ? 4 : 1) })).filter((w) => !w.shared)
  const { left, right, normal, length, eaves } = walls.toSorted((a, b) => b.score - a.score)[0]
  const middle = left.map((v, i) => (v + right[i]) / 2)
  const aside = Math.min(5, length / 4)
  const spot = (d, along) => middle.map((v, i) => v + normal[i] * d + ((right[i] - left[i]) / length) * along)
  // `buildings` has no landmarks, and the lookup has them too.
  const outside = (x, z) => city.buildingLookup.at(x, z).every((b) => !inside(b.ring, x, z))
  const free = (d) => [0.25, 0.5, 0.75, 1, 1.1].every((k) => outside(...spot(d * k, aside * k)))
  const [x, z] = spot([16, 13, 10, 8, 6, 4, 3, 2].find(free) ?? 1, aside)
  const up = Math.min(eaves[0] === 60 ? 8 : eaves[0], 14) * 0.45
  return { from: [x, city.terrain.ground(x, z) + EYE, z], to: [middle[0], house.base + up, middle[1]] }
}
