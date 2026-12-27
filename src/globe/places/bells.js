import { bellFramePlaces } from '../festive/bellFrame.js'
import { ropePlace } from '../festive/ropePost.js'
import { bellPlace } from '../house/townHall.js'
import { Bell } from '../wake/Bell.js'
import { Rope } from '../wake/Rope.js'
import { GREAT_BELL } from '../wake/districts.js'
import { GREAT_BELL_SWING, TOWN_BELL } from '../wake/swing.js'

const TOWN_HALL = 30236407

const pulled = (rope, bell, foot, look) => ({
  foot,
  look,
  meshes: [rope.mesh, bell.mesh],
  update({ since, time, isCalm }) {
    rope.update(since ?? 0, time, isCalm)
    bell.update(since ?? 0)
  },
})

/** The rope of the town hall bell on the square. */
export function townHall({ city, materials }) {
  const { ground } = city.terrain
  const at = ropePlace(ground)
  const hall = bellPlace(city.landmarks.find(({ id }) => id === TOWN_HALL), ground, city.magic.bend)
  const foot = { x: at[0], y: ground(at[0], at[2]), z: at[2] }
  const [x, y, z] = hall.bell
  return pulled(new Rope(at, foot.y, materials.fabric), new Bell(hall.bell, hall.front.n, { large: 1.4, swing: TOWN_BELL }, materials.metal), foot, [x, foot.y + (y - foot.y) * 0.5, z])
}

/** The great bell in the ruins. The view goes up to the sky, because the lights are there. */
export function ruins({ city, materials }) {
  const { ground } = city.terrain
  const { bell, rope, n } = bellFramePlaces(ground)
  const foot = { x: rope[0], y: ground(...GREAT_BELL), z: rope[2] }
  return pulled(new Rope(rope, foot.y, materials.fabric), new Bell(bell, n, { large: 1.85, swing: GREAT_BELL_SWING }, materials.metal), foot, [bell[0], bell[1] + 2.4, bell[2]])
}
