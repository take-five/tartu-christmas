import { bellFramePlaces } from '../festive/bellFrame.js'
import { ropePlace } from '../festive/ropePost.js'
import { Bell } from '../felt/things/Bell.js'
import { bellPlace } from '../house/townHall.js'
import { GREAT_BELL } from '../wake/districts.js'
import { GREAT_BELL_SWING, TOWN_BELL } from '../wake/swing.js'

const TOWN_HALL = 30236407

const pulled = (bell, foot, look) => ({
  foot,
  look,
  meshes: [],
  puppet: bell,
  update({ since, time, isCalm }) {
    bell.update(since ?? 0, time, isCalm)
  },
})

/** The rope of the town hall bell on the square. */
export function townHall({ city, prepare, ...world }) {
  const { ground } = city.terrain
  const rope = ropePlace(ground)
  const hall = bellPlace(city.landmarks.find(({ id }) => id === TOWN_HALL), ground, city.magic.bend)
  const foot = { x: rope[0], y: ground(rope[0], rope[2]), z: rope[2] }
  const [x, y, z] = hall.bell
  return pulled(new Bell(world, { at: hall.bell, n: hall.front.n, large: 1.4, swing: TOWN_BELL, rope, ground: foot.y }, prepare), foot, [x, foot.y + (y - foot.y) * 0.5, z])
}

/** The great bell in the ruins. The view goes up to the sky, because the lights are there. */
export function ruins({ city, prepare, ...world }) {
  const { ground } = city.terrain
  const { bell, rope, n, sides, bows } = bellFramePlaces(ground)
  const foot = { x: rope[0], y: ground(...GREAT_BELL), z: rope[2] }
  return pulled(new Bell(world, { at: bell, n, large: 1.85, swing: GREAT_BELL_SWING, rope, ground: foot.y, sides, bows }, prepare), foot, [bell[0], bell[1] + 2.4, bell[2]])
}
