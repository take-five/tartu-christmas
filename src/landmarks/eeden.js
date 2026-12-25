import { rng } from '../random.js'
import { hollowed } from '../rooms/hollow.js'
import { roomsOf } from '../rooms/list.js'
import { entrance, low, north, northWest, pylon, roofs, south, west } from './eeden/fronts.js'
import { GROUND, PYLON } from './eeden/plan.js'
import { blocks } from './eeden/walls.js'

// Eeden, the shopping centre at Kalda tee 1c, as rebuilt in 2018. The heights and roofs are from the 3D building model of the
// Land Board. The fronts were measured in the photos of Maris Tomba for Ruukki ("Eeden shopping centre in Tartu looks good
// also in the dark", ruukki.com) and in street photos of 2019 to 2021 on Mapillary, which were only looked at.
export const ids = [734874]

const { at: [px, pz] } = PYLON
export const keepOut = () => [[[px - 2.5, pz - 2.5], [px + 2.5, pz - 2.5], [px + 2.5, pz + 2.5], [px - 2.5, pz + 2.5]]]

export function build(ctx, site) {
  const { ground, far } = site
  const rooms = roomsOf(ids[0])
  const c = {
    ctx, ground, rooms, near: !far, random: rng(site.id),
    /** Light in front of a wall, `high` metres above the ground. */
    lamp(wall, s, d, power, reach, high = 3) {
      const [x, , z] = wall.at(s, 0, d)
      ctx.field.add(x, ground(x, z) + high, z, '#ffe2b4', power, reach)
    },
  }
  // `hollowed` needs the other direction of the outline.
  ctx.colliders.push({ ring: GROUND, hollow: hollowed([GROUND.toReversed()], rooms) })
  blocks(c)
  entrance(c)
  north(c)
  northWest(c)
  west(c)
  south(c)
  low(c)
  roofs(c)
  pylon(c)
}
