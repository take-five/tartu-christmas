import { beside } from './place.js'
import { BUS } from './size.js'
import { valueAt } from './Track.js'

const TRACK_WIDTH = 2.1
const EDGE = 0.4
/** The springs of the bus smooth steps of the ground over this time, in seconds, but no more than this far, in metres. */
const [SPRING, TRAVEL] = [0.18, 0.12]

/** Height of the road under one wheel. On a bridge the deck counts, and beside it the ground, because a street can lie under a bridge. */
export function roadAt(terrain, x, z, onDeck) {
  return onDeck ? terrain.walk(x, z, 1e3) : terrain.walk(x, z, terrain.ground(x, z) + 0.3)
}

/** Heights of the front and rear axle, and how much the bus leans to the right: { front, rear, lean }. */
export function wheelsOf({ track, s, place }, terrain) {
  const axle = (back, at) => {
    const onDeck = valueAt(track.deck, at) > 0.5
    const [left, right] = [-1, 1].map((side) => roadAt(terrain, ...beside(place, (side * TRACK_WIDTH) / 2, back), onDeck))
    // Where a wheel is over the edge of a deck, the other one has the height.
    return onDeck && Math.abs(left - right) > EDGE ? [Math.max(left, right), Math.max(left, right)] : [left, right]
  }
  const [[a, b], [c, d]] = [axle(-BUS.wheelbase / 2, s), axle(BUS.wheelbase / 2, s - BUS.wheelbase)]
  return { front: (a + b) / 2, rear: (c + d) / 2, lean: (a + c - b - d) / 2 / TRACK_WIDTH }
}

/** The body moves softly over the wheels. `last` is the pose of the frame before, or null after a jump. */
export function poseOf(bus, terrain, last, dt) {
  const goal = wheelsOf(bus, terrain)
  if (last) {
    const share = 1 - Math.exp(-dt / SPRING)
    for (const [name, limit] of [['front', TRAVEL], ['rear', TRAVEL], ['lean', TRAVEL / TRACK_WIDTH]]) {
      const soft = last[name] + (goal[name] - last[name]) * share
      goal[name] = Math.max(goal[name] - limit, Math.min(goal[name] + limit, soft))
    }
  }
  return { ...goal, y: (goal.front + goal.rear) / 2, pitch: Math.atan2(goal.front - goal.rear, BUS.wheelbase) }
}

/** The axes of a body in the world: right, up and forward, and its place on the ground. */
export function axesOf({ x, z, dx, dz }, { y, pitch, lean }) {
  const [sp, cp] = [Math.sin(pitch), Math.cos(pitch)]
  const [flat, tall] = [[-dz, 0, dx], [-dx * sp, cp, -dz * sp]]
  const size = Math.hypot(1, lean)
  const mix = (a, b, k) => a.map((v, i) => (v + b[i] * k) / size)
  return { right: mix(flat, tall, -lean), up: mix(tall, flat, lean), forward: [dx * cp, sp, dz * cp], origin: [x, y, z] }
}

/** World place of a point in the axes of a body: x to the right, y up, z backwards. */
export const within = ({ right, up, forward, origin }, { x, y, z }) => origin.map((v, i) => v + right[i] * x + up[i] * y - forward[i] * z)
