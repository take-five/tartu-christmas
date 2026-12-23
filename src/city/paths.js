import { inside } from '../geo/polygon.js'
import { clearInCity } from '../people/obstacles.js'
import { splitAtJunctions, walkable, withoutIslands } from '../people/network.js'
import { locate, place } from '../square/layout.js'
import { buildTile } from '../tiles/buildTile.js'
import { tileOf } from '../tiles/grid.js'
import { inOldTown } from './oldTown.js'
import { roadWidth } from './roads.js'

const WALKED = new Set(['footway', 'pedestrian', 'path', 'cycleway', 'steps', 'living_street', 'residential', 'service', 'unclassified'])
/** Nobody goes for a walk on an `idle` way, such as the ones between the beds of a garden. */
export const isWalked = ({ kind, idle }) => WALKED.has(kind) && !idle
export const STEPS_WIDTH = 2
export const SHORTEST = 60

/** The square has its own crowd, so people from the streets turn back at its edge. */
export const onSquare = (x, z) => {
  const [u, v] = locate(x, z)
  return u > -36 && u < 130 && Math.abs(v) < 18
}

const UNIVERSITY = [-130, -150]
const SQUARE = place(40, 0)
/** The top of Toome hill in metres, and the height of the river banks above the water. */
const HILL = 14
const BANK = 4

/** How busy a place is. Most of the town is 1. */
export function busyness(city, { name, bridge }, [x, z]) {
  if (name === 'Rüütli') return 8
  if (bridge) return 1.5
  const close = Math.min(Math.hypot(x - UNIVERSITY[0], z - UNIVERSITY[1]) / 90, Math.hypot(x - SQUARE[0], z - SQUARE[1]) / 170)
  if (close < 1) return 3
  const height = city.terrain.ground(x, z)
  if (height > HILL || height < city.terrain.level + BANK || city.parks.some(({ ring }) => inside(ring, x, z))) return 0.1
  return inOldTown(x, z) ? 1.5 : 0.5
}

/** Obstacles of the whole centre, with the hand-made landmarks. Takes some seconds. */
export function cityColliders(city) {
  const xs = city.area.map((p) => p[0])
  const zs = city.area.map((p) => p[1])
  const [x0, z0] = tileOf(Math.min(...xs), Math.min(...zs))
  const [x1, z1] = tileOf(Math.max(...xs), Math.max(...zs))
  const colliders = []
  for (let tx = x0; tx <= x1; tx++) for (let tz = z0; tz <= z1; tz++) for (const c of buildTile(tx, tz, false, city).colliders) colliders.push(c)
  return colliders
}

/**
 * The arch of Kaarsild stands in the middle of the deck, on the line of the map.
 * People walk on both sides of it, so the bridge becomes two lines that meet at the ends.
 */
export function sidesOfArch(city, road) {
  const [from, to] = [road.line[0], road.line.at(-1)]
  const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
  const deck = city.decks.find((d) => d.landmark && inside(d.ring, ...middle))
  if (!road.bridge || road.kind !== 'pedestrian' || !deck) return [road]
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const [dx, dz] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
  return [-1, 1].map((side) => {
    const [x, z] = [(-dz * deck.width * side) / 4, (dx * deck.width * side) / 4]
    return { ...road, width: deck.width / 2, line: [from, [from[0] + x, from[1] + z], [to[0] + x, to[1] + z], to] }
  })
}

/** Every piece of a footway or street in the centre where people can walk. */
export function cityPaths(city, colliders = cityColliders(city)) {
  const clear = clearInCity(city, colliders)
  const free = (x, z, y) => !onSquare(x, z) && inside(city.area, x, z) && clear(x, z, y)
  const roads = city.roads.filter((r) => isWalked(r) && !r.area && !r.tunnel && !r.ramp)
  const pieces = splitAtJunctions(roads.flatMap((r) => sidesOfArch(city, r))).flatMap((road) => {
    const found = walkable({ ...road, width: road.width ?? (roadWidth(road) || STEPS_WIDTH) }, { free, walk: city.terrain.walk })
    return found.map((piece) => ({ ...piece, crowd: busyness(city, road, piece.line[piece.line.length >> 1]) }))
  })
  return withoutIslands(pieces, SHORTEST)
}
