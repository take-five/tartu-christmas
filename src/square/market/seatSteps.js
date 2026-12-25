import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { lifted } from '../../tiles/lifted.js'
import { SEAT_STEPS } from '../layout.js'
import { FOOT, beam, floorUnder, outline, propFrame } from '../propFrame.js'
import { spruceRope } from '../../geo/spruce.js'

const WHITE = rgb('#d9dcdc')
const [STEPS, TOP, HEIGHT] = [9, 2.27, 2.55]

export function addSeatSteps(ctx, ground) {
  const { u, v, front, length, width } = SEAT_STEPS
  const f = propFrame(u, v, ...front)
  const [L, W] = [length / 2, width / 2]
  const bar = (a, b, k = 0.045) => beam(ctx.paint, f.at(...a), f.at(...b), k, WHITE)
  lifted(ctx, floorUnder(f, L, W, ground), () => {
    for (let k = 0; k < STEPS; k++) {
      const [y0, y1] = [(k / STEPS) * TOP, ((k + 1) / STEPS) * TOP]
      ctx.wood.box(f, -L + 0.06, L - 0.06, k ? y0 : FOOT, y1, -W + 0.05, W - 0.05 - (k / STEPS) * (2 * W - 0.4), rgb(k % 2 ? '#3b2a26' : '#443130'), { back: true })
    }
    for (const s of [-L, L]) {
      for (const d of [-W, W]) bar([s, FOOT, d], [s, HEIGHT, d])
      for (const y of [0.05, 1.05, HEIGHT]) bar([s, y, -W], [s, y, W], 0.035)
      for (let d = -W + 0.18; d < W; d += 0.18) bar([s, 0, d], [s, HEIGHT, d], 0.014)
    }
    for (const [y, d] of [[0.03, W], [HEIGHT, -W]]) bar([-L, y, d], [L, y, d], 0.035)
    const hung = [[-L, 1.9], [-L, 2.5], [-L * 0.4, 2.45], [L * 0.4, 2.5], [L, 2.55], [L, 1.75]].map(([s, y]) => f.at(s, y, W + 0.03))
    spruceRope(ctx, hung, rng(51), { r: 0.1 })
  })
  ctx.colliders.push(outline(f, L, W))
}
