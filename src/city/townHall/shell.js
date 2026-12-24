import { rgb } from '../../geo/MeshBuilder.js'
import { COLOURS } from './plan.js'
import { GOLDEN } from './lights.js'
import { curve, plate, strip } from './relief.js'

const SHADE = rgb('#cbc2b6')
const GLASS = rgb('#26282c')
/** The right half of the outline from its lowest point, as [s, y] from the middle of the window. */
const EDGE = [[0.35, -1.3], [0.65, -1.15], [0.95, -1.03], [1.22, -1], [1.6, -0.75], [1.88, -0.3], [1.95, 0.15], [1.88, 0.45], [1.65, 0.62], [1.35, 0.58], [1.12, 0.32], [0.95, 0.5], [0.72, 0.82], [0.38, 0.97]]
const OUTLINE = [[0, -1.37], ...EDGE, [0, 1.02], ...EDGE.toReversed().map(([s, y]) => [-s, y])]
/** The ends of the edge roll in here: [s, y, radius]. */
const SCROLLS = [[0.38, -1.14, 0.12], [1.05, -0.86, 0.13], [1.22, 0.36, 0.15], [0.36, 0.84, 0.13]]
/** The leaves of the crown: [s, y, half width, half height]. */
const LEAVES = [[0, 1.5, 0.12, 0.24], [-0.27, 1.4, 0.1, 0.19], [0.27, 1.4, 0.1, 0.19], [-0.5, 1.28, 0.09, 0.14], [0.5, 1.28, 0.09, 0.14]]

/** The white shell in the gable, with a crown above it and an oval window in it. `d` is the front of the wall behind it. */
export function shell(ctx, wall, middle, y, d, detail) {
  const at = ([s, h]) => [middle + s, y + h]
  const oval = (s, h, w, tall, d0, d1, colour, parts = 20) => plate(ctx.plaster, wall, curve(at([s, h]), [w, tall], 0, Math.PI * 2, parts).slice(1), d0, d1, colour)
  plate(ctx.plaster, wall, OUTLINE.map(at), d, d + 0.12, COLOURS.white)
  oval(0, 0, 0.88, 0.76, d + 0.12, d + 0.19, COLOURS.white)
  oval(0, 0, 0.68, 0.56, d + 0.19, d + 0.22, COLOURS.frame)
  oval(0, 0, 0.56, 0.44, d + 0.22, d + 0.235, GLASS)
  for (const s of LEAVES) oval(...s, d, d + 0.12, COLOURS.white, detail ? 10 : 6)
  ctx.plaster.box(wall, middle - 0.42, middle + 0.42, y + 1.03, y + 1.17, d, d + 0.17, COLOURS.white)
  ctx.bulbs.line([...OUTLINE, OUTLINE[0]].map((p) => wall.at(...at(p), d + 0.17)), 0.13, GOLDEN, 0.02)
  if (!detail) return
  for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
    const [c, s] = [Math.cos(a) * 0.56, Math.sin(a) * 0.44]
    strip(ctx.plaster, wall, [at([-c, -s]), at([c, s])], 0.035, d + 0.25, COLOURS.frame)
  }
  // Grooves spread from the window to the edge.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 9; k++) {
      const a = -Math.PI / 2 + 0.16 + k * 0.2
      const long = 1 - Math.abs(k - 5) * 0.035
      strip(ctx.plaster, wall, [at([side * Math.cos(a) * 0.95, Math.sin(a) * 0.82]), at([side * Math.cos(a) * 1.62 * long, Math.sin(a) * 1.12 * long])], 0.045, d + 0.13, SHADE)
    }
    for (const [s, h, r] of SCROLLS) {
      oval(side * s, h, r, r, d + 0.12, d + 0.2, COLOURS.white, 12)
      oval(side * s, h, r * 0.45, r * 0.45, d + 0.2, d + 0.215, SHADE, 8)
    }
  }
}
