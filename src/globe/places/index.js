import { ANGEL, LANTERN } from '../wake/districts.js'
import { angelsBridge } from './angel.js'
import { devilsBridge } from './devil.js'
import { leaningHouse } from './house.js'
import { ruins, townHall } from './bells.js'
import { garlands } from './ruutli.js'

/**
 * What the player finds at the place of each stage, by its id:
 * - `foot` { x, y, z } is where the beam stands and the player presses the key.
 * - `look` is the point [x, y, z] of the reward. The view turns there after the press.
 * - `puppet` is its figure of felt, see FeltPuppet.js.
 * - `meshes` are what moves there, and update({ since, isAwake, time, dt, isCalm, player }) moves them. `since` is the seconds after the press, or null without a press in the last minute.
 * The things that do not move are parts of the tiles, see festive/event.js, and figures are in path/scenes.
 */
export function createPlaces(world) {
  const { ground, walk } = world.city.terrain
  const on = ([x, z]) => ({ x, y: ground(x, z), z })
  /** A place whose figures and lamps do all of the work. */
  const still = (at, look) => ({ foot: on(at), look, meshes: [], update() {} })
  const angel = angelsBridge(world)
  return {
    bridge: still(LANTERN, [198, 0, -71]),
    house: leaningHouse(world),
    square: townHall(world),
    ruutli: garlands(world),
    university: still([-119.6, -90], [-120, ground(-120, -98) + 1.5, -99]),
    music: still([-153.6, 14.4], [-151, ground(-151, 20) + 1.7, 21]),
    angel: { ...angel, foot: { ...on([-269, 50]), y: walk(-269, 50, 19) }, look: [ANGEL[0], angel.high + 1.2, ANGEL[1]] },
    devil: devilsBridge(world, angel),
    ruins: ruins(world),
  }
}
