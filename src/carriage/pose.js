import { roadAt } from '../bus/pose.js'
import { SIZE } from './size.js'

/** The springs smooth steps of the ground over this time, in seconds, but no more than this far, in metres. */
const [SPRING, TRAVEL] = [0.16, 0.06]
/** From the fore feet of the horse to its hind feet, and between its left and its right feet, in metres. */
const [LEGS, FEET] = [1.42, 0.4]

/** Heights of the ground at the left and the right end of an axle, `ahead` metres before a place. */
const ends = (terrain, { x, z, dx, dz }, ahead, half) => [-half, half].map((side) => roadAt(terrain, x + dx * ahead - dz * side, z + dz * ahead + dx * side, false))

/** The slope below four points: { y, pitch, lean } in the middle between two lines across, which are `length` apart. */
const slope = ([a, b], [c, d], length, wide) => ({ y: (a + b + c + d) / 4, pitch: Math.atan2((a + b - c - d) / 2, length), lean: (a + c - b - d) / 2 / wide })

/**
 * How the horse and the carriage stand on the ground, for places from Track.at(): { body, axle, horse, rear }, each { y, pitch, lean }.
 * The body moves softly on its springs. `last` is the result of the frame before, or null after a jump.
 */
export function standOn(terrain, { horse, axle, coach }, last, dt) {
  const [front, rear] = [ends(terrain, axle, 0, SIZE.track / 2), ends(terrain, coach, -SIZE.wheelbase / 2, SIZE.track / 2)]
  const [fore, hind] = [ends(terrain, horse, 0, FEET / 2), ends(terrain, horse, -LEGS, FEET / 2)]
  const legs = slope(fore, hind, LEGS, FEET)
  const wheels = slope(front, rear, SIZE.wheelbase, SIZE.track)
  const body = { ...wheels }
  if (last) {
    const share = 1 - Math.exp(-dt / SPRING)
    for (const name of ['y', 'pitch', 'lean']) {
      const soft = last.body[name] + (wheels[name] - last.body[name]) * share
      body[name] = Math.max(wheels[name] - TRAVEL, Math.min(wheels[name] + TRAVEL, soft))
    }
  }
  return {
    body, wheels,
    axle: { y: (front[0] + front[1]) / 2, pitch: 0, lean: (front[0] - front[1]) / SIZE.track },
    // The horse bends its legs, so only a part of a lean goes to its body.
    horse: { y: (fore[0] + fore[1]) / 2, pitch: legs.pitch, lean: legs.lean * 0.3 },
  }
}
