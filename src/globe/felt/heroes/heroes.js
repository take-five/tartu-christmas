import { Pair } from './Pair.js'
import { Snowman } from './Snowman.js'

/** The figures of the snow globe that are more than a part of the crowd, for encounters/loadEncounters.js. They stand still until `wake` reaches them. */
export function heroes({ scene, field, city, square, tiles, people }, wake) {
  const pair = new Pair({ scene, field, ice: square.iceLevel })
  const snowman = new Snowman({ scene, field, city, lists: (x, z) => [square.colliders, ...tiles.colliderLists(x, z)] })
  const far = (player, { x, z }) => Math.hypot(player.x - x, player.z - z)
  const update = pair.update.bind(pair)
  pair.update = (dt, player) => {
    if (!wake.isAwake(pair.at.x, pair.at.z)) return pair.puppet.show(far(player, pair.at))
    update(dt, player)
    const skaters = people()?.visitors.skaters
    if (skaters) [skaters.guests, pair.others] = [pair.bodies, skaters.people]
  }
  const [x, , z] = snowman.at
  const watch = snowman.update.bind(snowman)
  let isAwake = wake.isAwake(x, z)
  snowman.update = (dt, player) => {
    const was = isAwake
    isAwake = wake.isAwake(x, z)
    if (!isAwake) return snowman.puppet.show(far(player, { x, z }))
    if (!was) snowman.wakeUp()
    watch(dt, player)
  }
  return { pair, snowman }
}
