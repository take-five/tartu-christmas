import { edge, simplify } from '../../geo/polygon.js'
import { sharedWith, streetFrom } from '../street.js'
import { FROM_CORNER } from './freePlace.js'
import { isStreet, signText } from './names.js'

const NO_SIGN = new Set(['garage', 'garages', 'shed', 'carport', 'kiosk', 'service', 'greenhouse', 'parking', 'ruins'])
/** A wall must have room for the shortest sign and a downpipe. */
const SHORTEST_WALL = 3.2
/** A street that ends or crosses this near to a corner of a house makes it a street corner. */
const CROSSING = 17
/** Two walls belong to one corner of a house when their ends are this near. Some corners are cut off. */
const SAME_CORNER = 5
/** The light of a lamp this near makes a sign too bright to read, and the post covers it. */
const LAMP_GAP = 2.5
/** One house has the signs of a crossing. A house on the other side of a wide crossing has its own. */
const [PAIR_GAP, CORNER_GAP, STREET_GAP] = [20, 45, 110]

const apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1])
const carriesSign = (b) => !NO_SIGN.has(b.kind) && !(b.height < 4.2)
/** A low wall often has no room above or beside its windows. */
const isLow = (b) => b.height < 5.6

/** The ends of the walls of one house that face a street: { house, wall, end, at, name, other, distance }. */
function wallEnds(house, { buildings, roads }) {
  const others = buildings.filter((b) => b.id !== house.id)
  const streets = roads.filter(isStreet)
  const ring = simplify(house.ring)
  if (ring.length < 3) return []
  return ring.flatMap((_, i) => {
    const { a, b, dir, normal, length } = edge(ring, i)
    if (length < SHORTEST_WALL || sharedWith(ring, i, others)) return []
    return [0, 1].flatMap((end) => {
      const s = end ? length - Math.min(FROM_CORNER, length / 2) : Math.min(FROM_CORNER, length / 2)
      const at = [a[0] + dir[0] * s, a[1] + dir[1] * s]
      const name = streetFrom(at, normal, { roads: streets, buildings: others })
      if (!name) return []
      const corner = end ? b : a
      const other = streets.filter((r) => signText(r.name) !== signText(name))
        .map((r) => ({ name: r.name, distance: distanceToLine(corner, r) }))
        .reduce((best, r) => (r.distance < best.distance ? r : best), { distance: CROSSING })
      return [{ house: house.id, wall: i, end, at, name, text: signText(name), other: other.name && signText(other.name), distance: other.distance }]
    })
  })
}

function distanceToLine([x, z], { line }) {
  let best = Infinity
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]]
    const [dx, dz] = [bx - ax, bz - az]
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z))
  }
  return best
}

/**
 * Chooses the walls with a street sign. The street that the wall faces gives the name.
 * 1. A house at a crossing has the names of both streets, one on each wall.
 * 2. Other houses at a crossing have one name, if no sign of that street is near.
 * 3. Along a street the name comes again after `STREET_GAP`. Low houses come last.
 * The result is a map from the id of a house to its signs: { wall, end, text }.
 */
export function placeSigns(city) {
  const besideLamp = ({ at }) => city.lamps.some(({ x, z }) => apart(at, [x, z]) < LAMP_GAP)
  const endsOf = (houses) => houses.flatMap((b) => wallEnds(b, city.around(b.ring))).filter((c) => !besideLamp(c))
  const [low, usual] = [true, false].map((v) => endsOf(city.buildings.filter((b) => carriesSign(b) && isLow(b) === v)))
  const placed = []
  const free = (c, gap) => !placed.some((p) => p.text === c.text && apart(p.at, c.at) < gap)
  const byDistance = (a, b) => a.distance - b.distance || a.house - b.house || a.wall - b.wall || a.end - b.end

  const atCrossing = usual.filter((c) => c.other).sort(byDistance)
  const pairs = []
  for (const first of atCrossing) {
    const second = atCrossing.find((c) => c.house === first.house && c.wall !== first.wall && c.text === first.other && c.other === first.text && apart(c.at, first.at) < SAME_CORNER)
    if (!second) continue
    const key = [first.text, second.text].sort().join('|')
    if (pairs.some((p) => p.key === key && apart(p.at, first.at) < PAIR_GAP)) continue
    pairs.push({ key, at: first.at })
    placed.push(first, second)
  }
  for (const c of atCrossing) if (free(c, CORNER_GAP)) placed.push(c)
  for (const c of [...usual.sort(byDistance), ...low.sort(byDistance)]) if (free(c, STREET_GAP)) placed.push(c)

  return Map.groupBy(placed, (p) => p.house)
}
