import { roadAt, axesOf } from '../bus/pose.js'
import { TYPES } from './types.js'

/** Half the distance between the left and the right wheels. */
const HALF = 0.76
/** Where a wheel is over the edge of a deck, the other one has the height. */
const EDGE = 0.4

/** How a vehicle stands on the road at a place { x, z, dx, dz }: { y, pitch, lean }. */
export function standOn(terrain, { x, z, dx, dz }, type, onDeck = false) {
  const half = TYPES[type].wheelbase / 2
  const heights = [half, -half].map((ahead) => {
    const [left, right] = [-HALF, HALF].map((side) => roadAt(terrain, x + dx * ahead - dz * side, z + dz * ahead + dx * side, onDeck))
    return onDeck && Math.abs(left - right) > EDGE ? [Math.max(left, right), Math.max(left, right)] : [left, right]
  })
  const [front, rear] = heights.map(([a, b]) => (a + b) / 2)
  return { y: (front + rear) / 2, pitch: Math.atan2(front - rear, half * 2), lean: (heights[0][0] + heights[1][0] - heights[0][1] - heights[1][1]) / 4 / HALF }
}

/** The 16 numbers of a body in the world. */
export function matrixOf(place, pose, out = new Float32Array(16)) {
  const { right, up, forward, origin } = axesOf(place, pose)
  out.set([...right, 0, ...up, 0, -forward[0], -forward[1], -forward[2], 0, ...origin, 1])
  return out
}
