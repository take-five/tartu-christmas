import { keyOf, tileOf } from '../../tiles/grid.js'
import { postsOn } from '../path/trails.js'
import { GREAT_BELL, LANTERN } from '../wake/districts.js'
import { addBellFrame } from './bellFrame.js'
import { addBigLantern } from './bigLantern.js'
import { addTrailPost } from './trailPost.js'

let placed = null
/** What the town puts up for the story outside the square, by tile. The worker and the page each make this list once. */
function placesIn(terrain) {
  if (placed) return placed
  placed = new Map()
  const put = ([x, z], add) => { const key = keyOf(...tileOf(x, z)); placed.set(key, [...(placed.get(key) ?? []), add]) }
  put(LANTERN, (ctx, near) => addBigLantern(ctx, terrain.ground, near))
  put(GREAT_BELL, (ctx, near) => addBellFrame(ctx, terrain.ground, near))
  for (const foot of postsOn(terrain)) put([foot[0], foot[2]], (ctx, near) => addTrailPost(ctx, foot, near))
  return placed
}

/** These things have their snow already, so they come after the snow of the tile. */
export function addEvent(ctx, { near, tx, tz, terrain }) {
  for (const add of placesIn(terrain).get(keyOf(tx, tz)) ?? []) add({ ...ctx, laid: ctx.snow }, near)
}
