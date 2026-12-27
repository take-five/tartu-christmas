import { Pair } from './Pair.js'
import { Snowman } from './Snowman.js'

/** The figures of the snow globe that are more than a part of the crowd, for encounters/loadEncounters.js. */
export function heroes({ scene, field, city, square, tiles, people }) {
  const pair = new Pair({ scene, field, ice: square.iceLevel })
  const snowman = new Snowman({ scene, field, city, lists: (x, z) => [square.colliders, ...tiles.colliderLists(x, z)] })
  const update = pair.update.bind(pair)
  pair.update = (dt, player) => {
    update(dt, player)
    const skaters = people()?.visitors.skaters
    if (skaters) [skaters.guests, pair.others] = [pair.bodies, skaters.people]
  }
  return { pair, snowman }
}
