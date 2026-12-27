import { bellFramePlaces } from '../festive/bellFrame.js'
import { ropePlace } from '../festive/ropePost.js'
import { bellPlace } from '../house/townHall.js'
import { Bell } from './Bell.js'
import { Rope } from './Rope.js'
import { GREAT_BELL, LANTERN } from './districts.js'
import { GREAT_BELL_SWING, TOWN_BELL } from './swing.js'

const TOWN_HALL = 30236407

/**
 * What the player finds at the place of each stage, by its id: `foot` { x, y, z } is where they press the key, `meshes` move there,
 * and update(since, time, isCalm) moves them. `since` is the seconds after the press.
 */
export function createPlaces({ city, materials }) {
  const { ground } = city.terrain
  const on = (x, z) => ({ x, y: ground(x, z), z })
  const pulled = (rope, bell, foot) => ({
    foot,
    meshes: [rope.mesh, bell.mesh],
    update(since, time, isCalm) {
      rope.update(since, time, isCalm)
      bell.update(since)
    },
  })
  const square = () => {
    const at = ropePlace(ground)
    const hall = bellPlace(city.landmarks.find(({ id }) => id === TOWN_HALL), ground, city.magic.bend)
    const foot = on(at[0], at[2])
    return pulled(new Rope(at, foot.y, materials.fabric), new Bell(hall.bell, hall.front.n, { large: 1.4, swing: TOWN_BELL }, materials.metal), foot)
  }
  const rest = () => {
    const { bell, rope, n } = bellFramePlaces(ground)
    const foot = on(...GREAT_BELL)
    return pulled(new Rope(rope, foot.y, materials.fabric), new Bell(bell, n, { large: 1.85, swing: GREAT_BELL_SWING }, materials.metal), { ...foot, x: rope[0], z: rope[2] })
  }
  const river = () => ({ foot: on(...LANTERN), meshes: [], update() {} })
  return { square: square(), river: river(), rest: rest() }
}
