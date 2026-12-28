import { keyOf, tileOf } from '../../tiles/grid.js'
import { addStop } from '../../town/furniture.js'
import { postsOn } from '../path/way.js'
import { BAND, GREAT_BELL, LANTERN, OWL, SWITCH } from '../wake/districts.js'
import { addBellFrame } from './bellFrame.js'
import { addBigLantern } from './bigLantern.js'
import { addGate } from './gate.js'
import { FINISH, FIRES, SPRUCE, TEA, TREES, addFire, addHillTree, addSides, addTeaTable, lightSpruce } from './hill.js'
import { addMiceStage } from './miceStage.js'
import { BUS_STOP, FENCE, MICE, STOP_LAMPS, TREE_GATE } from './streets.js'
import { SNOW_LANTERNS, STREET_LANTERNS, addSnowLantern } from './snowLanterns.js'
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
  for (const at of [...SNOW_LANTERNS, ...STREET_LANTERNS]) put(at, (ctx, near) => addSnowLantern(ctx, at, terrain.ground, near))
  for (const foot of Object.values(postsOn(terrain)).flat()) put([foot[0], foot[2]], (ctx, near) => addTrailPost(ctx, foot, near))
  for (const at of FIRES) put(at, (ctx, near) => addFire(ctx, at, terrain.ground, near))
  for (const tree of TREES) put(tree.at, (ctx, near) => addHillTree(ctx, tree, terrain.ground, near))
  put(FINISH.posts[0], (ctx, near) => addGate(ctx, FINISH, terrain.ground, near))
  put(FINISH.posts[0], (ctx) => addSides(ctx, terrain.ground))
  put(MICE.wall, (ctx) => addMiceStage(ctx, terrain.ground))
  put(TEA, (ctx, near) => addTeaTable(ctx, terrain.ground, near))
  put(FENCE.posts[0], (ctx, near) => addGate(ctx, FENCE, terrain.ground, near))
  put(TREE_GATE.posts[0], (ctx, near) => addGate(ctx, TREE_GATE, terrain.ground, near))
  const { at: [x, z], turn } = BUS_STOP
  put([x, z], (ctx, near) => addStop(ctx, { x, z, turn }, terrain.ground, near))
  put(STOP_LAMPS.posts[0], (ctx, near) => addGate(ctx, STOP_LAMPS, terrain.ground, near))
  return placed
}

/** These things have their snow already, so they come after the snow of the tile. */
export function addEvent(ctx, { near, tx, tz, terrain, trees }) {
  for (const add of placesIn(terrain).get(keyOf(tx, tz)) ?? []) add({ ...ctx, laid: ctx.snow }, near)
  const spruce = trees.find(({ x, z }) => Math.hypot(x - SPRUCE[0], z - SPRUCE[1]) < 0.5)
  if (spruce) lightSpruce(ctx, spruce, near)
}
