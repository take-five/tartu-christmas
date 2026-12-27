import { keyOf, tileOf } from '../../tiles/grid.js'
import { postsOn } from '../path/way.js'
import { BAND, GREAT_BELL, LANTERN, OWL, SWITCH } from '../wake/districts.js'
import { addBellFrame } from './bellFrame.js'
import { addBigLantern } from './bigLantern.js'
import { SNOW_LANTERNS, addSnowLantern } from './snowLanterns.js'
import { addBandStage, addOwlStand, addSwitchPost } from './stands.js'
import { GARLANDS, addStreetGarland } from './streetLights.js'
import { addTrailPost } from './trailPost.js'

let placed = null
/** What the town puts up for the story outside the square, by tile. The worker and the page each make this list once. */
function placesIn(terrain) {
  if (placed) return placed
  placed = new Map()
  const put = ([x, z], add) => { const key = keyOf(...tileOf(x, z)); placed.set(key, [...(placed.get(key) ?? []), add]) }
  for (const [at, add] of [[LANTERN, addBigLantern], [SWITCH, addSwitchPost], [OWL, addOwlStand], [BAND, addBandStage], [GREAT_BELL, addBellFrame]]) put(at, (ctx, near) => add(ctx, terrain.ground, near))
  for (const one of GARLANDS) put(one.middle, (ctx, near) => addStreetGarland(ctx, one, terrain.ground, near))
  for (const at of SNOW_LANTERNS) put(at, (ctx, near) => addSnowLantern(ctx, at, terrain.ground, near))
  for (const foot of Object.values(postsOn(terrain)).flat()) put([foot[0], foot[2]], (ctx, near) => addTrailPost(ctx, foot, near))
  return placed
}

/** These things have their snow already, so they come after the snow of the tile. */
export function addEvent(ctx, { near, tx, tz, terrain }) {
  for (const add of placesIn(terrain).get(keyOf(tx, tz)) ?? []) add({ ...ctx, laid: ctx.snow }, near)
}
