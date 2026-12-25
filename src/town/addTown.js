import { addBarrier } from '../city/barriers.js'
import { addBuilding } from '../city/building.js'
import { addLamp } from '../city/lampPosts.js'
import { boxOf } from '../geo/Lookup.js'
import { TILE, keyOf, tileOf } from '../tiles/grid.js'
import { clampTo } from './Chunk.js'
import { addDeckPart, addRails, addStop } from './furniture.js'
import { addHouse } from './house.js'

const REACH = 2
const UP = [0, 1, 0]
const WHITE = [1, 1, 1]

/**
 * Adds everything of the town that stands in one tile. `lifted(ctx, y, build)` raises what `build` makes.
 * Returns the trees of the tile, in the form of the map.
 */
export function addTown(ctx, city, tx, tz, near, lifted) {
  const { town, terrain, fronts = {}, labels } = city
  const [x0, z0] = [tx * TILE, tz * TILE]
  const chunk = town?.at(x0 + 1, z0 + 1)
  if (!chunk) return []
  const of = (kind) => chunk.of(kind, tx, tz)
  for (const house of of('houses')) {
    const { base, ring } = house
    const scene = { near, others: chunk.buildingLookup.near(boxOf(ring, REACH)), ground: (x, z) => terrain.ground(x, z) - base }
    const front = fronts[house.id]
    // Without roads the house gets no lamps on its walls. The streets of the town have their own lamps.
    if (front) lifted(ctx, base, () => addBuilding(ctx, { ...house, roof: house.roof?.(), front }, { ...scene, buildings: scene.others, roads: [], plainRest: true, texts: labels.signs }))
    else lifted(ctx, base, () => addHouse(ctx, house, scene))
  }
  for (const part of of('decks')) addDeckPart(ctx, part, terrain, near)
  for (const piece of of('rails')) addRails(ctx, piece, terrain, near)
  for (const barrier of of('barriers')) addBarrier(ctx, barrier, city, near)
  for (const stop of of('stops')) addStop(ctx, stop, terrain.ground, near)
  for (const lamp of of('lamps')) addLamp(ctx, lamp, terrain.ground, near)
  for (const { river, ring, level } of chunk.water) {
    // A pond can begin in the strip beyond the border of the chunk. The nearest tile inside draws it then.
    const [x, z] = [clampTo(ring[0][0], chunk.cx), clampTo(ring[0][1], chunk.cz)]
    if (river || keyOf(...tileOf(x, z)) !== keyOf(tx, tz)) continue
    ctx.water.concave(ring.map(([x, z]) => [x, level + 0.05, z]), UP, WHITE)
  }
  return of('trees')
}
