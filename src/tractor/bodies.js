import { TRACTOR } from './size.js'

/** Rows of three bodies along the tractor, so that people step around it as they do around each other. */
const ROWS = [-1, -0.4, 0.2, 0.8, 1.35, 1.8]
const SIDE = TRACTOR.width / 2 - 0.28

/** `place` is { x, z, heading }. */
export function bodiesOf({ x, z, heading }) {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)]
  return ROWS.flatMap((ahead) => [-SIDE, 0, SIDE].map((left) => ({ x: x + sin * ahead + cos * left, z: z + cos * ahead - sin * left, heading })))
}
