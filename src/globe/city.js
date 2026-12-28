import { City } from '../city/City.js'
import { chunkOf } from '../town/Chunk.js'
import { keyOf } from '../tiles/grid.js'
import { AREA, CIRCLE, isUnderGlass } from './circle.js'
import { cutMap } from './cutMap.js'
import { globeTerrain } from './ground.js'
import { distanceToSegment } from '../geo/polygon.js'
import { magic } from './magic/magic.js'
import { RACE } from './festive/hill.js'
import { ROOMS } from './festive/streets.js'
import { narrower } from './pathRoom.js'
import { TAKEN } from './square/plan.js'

/** The town stands behind the people's paths only: which files exist, which paths stay under the glass, and how much room they have. */
export function pathsUnderGlass() {
  const [from, to] = [-1, 1].map((side) => chunkOf(CIRCLE.x + side * CIRCLE.radius, CIRCLE.z + side * CIRCLE.radius))
  const chunks = new Map()
  for (let cx = from[0]; cx <= to[0]; cx++) for (let cz = from[1]; cz <= to[1]; cz++) chunks.set(keyOf(cx, cz), { stops: [] })
  const isFree = (a, b) => [...TAKEN, ...RACE, ...ROOMS].every(({ at, r }) => distanceToSegment(...at, a, b) > r)
  const holds = ({ line }) => line.every((p, i) => isUnderGlass(...p) && (!i || isFree(line[i - 1], p)))
  return { exists: chunks, chunks, holds, fit: (path) => (holds(path) ? [narrower(path)] : []) }
}

/** The higher roofs and the snow on them, for the flight of the player. */
const higher = (roofTop, terrain) => (building) => {
  const top = roofTop.call({ terrain }, building)
  const foot = building.base ?? terrain.ground(...building.ring[0])
  return foot + (top - foot) * 1.25 + 1
}

/** The real centre of Tartu under the glass. The page and the worker both use it. `source` and `heights` are those of City. */
export function globeCity(source, heights) {
  const city = new City(cutMap(source), heights)
  const terrain = globeTerrain(city.terrain)
  for (const site of city.landmarks) if (site.module.grades) site.ground = terrain.ground
  // The students of the fountain are made of felt here and skate around it, see felt/heroes/Pair.js.
  for (const [key, things] of city.byTile.things) city.byTile.things.set(key, things.filter(({ kind }) => kind !== 'kissingStudents'))
  const globe = Object.create(city)
  return Object.assign(globe, { terrain, area: AREA, magic: magic({ decks: city.decks, terrain, landmarks: city.landmarks }), roofTop: higher(city.roofTop, terrain) })
}

/** The same with the parts that only the page needs. */
export const pageCity = (source, heights) => Object.assign(globeCity(source, heights), { town: pathsUnderGlass() })
