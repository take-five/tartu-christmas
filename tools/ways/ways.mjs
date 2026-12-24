// The ways for people on foot and the service roads of the map.
import { STEPS_WIDTH } from '../../src/city/paths.js'
import { roadWidth } from '../../src/city/roads.js'
import { inside } from '../../src/geo/polygon.js'
import { CHUNK } from '../../src/town/Chunk.js'
import { clip } from '../../src/town/paths.js'

const KINDS = new Set(['footway', 'pedestrian', 'path', 'cycleway', 'steps', 'living_street', 'service', 'track'])

const isWay = (r) => KINDS.has(r.kind) && !r.area && !r.tunnel && !r.ramp
export const halfWidth = (road) => (roadWidth(road) || STEPS_WIDTH) / 2

export const centreWays = (city) => city.roads.filter(isWay)
export const tunnelsOf = (city) => city.roads.filter((r) => r.tunnel && !r.area)

/** The ways of the loaded chunks without the centre. Each one belongs to one chunk. */
export const townWays = (city, chunks = [...city.town.chunks.values()]) => chunks.flatMap(({ cx, cz, roads }) => {
  const box = [cx * CHUNK, (cx + 1) * CHUNK, cz * CHUNK, (cz + 1) * CHUNK]
  return roads.filter(isWay).flatMap((r) => clip(r.line, box).filter((line) => line.every((p) => inside(city.area, ...p))).map((line) => ({ ...r, line })))
})
