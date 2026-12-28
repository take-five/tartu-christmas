import { MICE } from './streets.js'

const [WARM, ROSE] = [[3, 1.7, 0.66], [3, 0.7, 0.5]]
/** Half the width of the string of lights, its height above the shelf, and the lamps on it. */
const [HALF, HIGH, LAMPS] = [1.45, 1.25, 34]

/** An arch of small lamps around the mice, and warm light on the wall and on the snow before it, because the brick front is dark. */
export function addMiceStage(ctx, ground) {
  const { wall: [x, z], out: [ox, oz], shelf } = MICE
  const at = (along, up, out) => [x + oz * along + ox * out, shelf + up, z - ox * along + oz * out]
  for (let k = 0; k <= LAMPS; k++) {
    const a = (k / LAMPS) * Math.PI
    ctx.bulbs.add(...at(HALF * Math.cos(a), 0.05 + HIGH * Math.sin(a) ** 0.7, 0.42), k % 5 ? WARM : ROSE, 0.055, 0.5)
  }
  for (const side of [-1, 1]) ctx.field.add(...at(side * 0.9, 0.7, 1.1), '#ffb060', 55, 11)
  ctx.field.add(x + ox * 3, ground(x + ox * 3, z + oz * 3) + 2, z + oz * 3, '#ffb060', 25, 9)
}
