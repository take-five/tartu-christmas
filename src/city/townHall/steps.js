import { rgb } from '../../geo/MeshBuilder.js'
import { COLOURS, FOOT, STEPS } from './plan.js'

const TREAD = rgb('#aaa8a6')

/** Size and top of each step. Number 0 is the landing. */
const steps = Array.from({ length: STEPS.count }, (_, k) => ({ half: STEPS.half + k * STEPS.tread, reach: STEPS.reach + k * STEPS.tread, top: (STEPS.count - k) * STEPS.rise }))

export function addSteps(ctx, wall, s) {
  for (const { half, reach, top } of steps) ctx.plaster.box(wall, s - half, s + half, FOOT, top, 0, reach, COLOURS.granite, { topColour: TREAD, bottom: false })
}

/** The steps as a place that a person can walk on. `base` is the height of the square before them. */
export function stepsFloor(wall, s, base) {
  const [ox, , oz] = wall.at(s, 0, 0)
  const stepAt = (x, z) => {
    const [dx, dz] = [x - ox, z - oz]
    const [side, out] = [Math.abs(dx * wall.r[0] + dz * wall.r[1]), dx * wall.n[0] + dz * wall.n[1]]
    return out < -0.3 ? undefined : steps.find(({ half, reach }) => side <= half && out <= reach)
  }
  return { covers: (x, z) => stepAt(x, z) !== undefined, height: (x, z) => base + (stepAt(x, z)?.top ?? 0) }
}
