import { pane } from '../../landmarks/parts/building.js'
import { paneFrame } from './paneFrame.js'

/** How far the roof reaches over the wall below. */
const EAVES = 0.25

/**
 * One more storey on the wall, `d` deep and `h` high, under a steep roof whose flat top is `top` times as wide as the
 * storey. `roof` is the height of the steep part. `y` is the foot of the storey, and `back` its distance behind the wall.
 */
export function tower(ctx, wall, { s, w, d, h, roof, top = 0.5, y, back = 0 }, { face, trim, frame, cover, skin, near, room }) {
  const [half, eave, over] = [w / 2, y + h, EAVES + back]
  const { r, n } = wall
  const corners = (grow, height) => [[s - half - grow, grow - back], [s + half + grow, grow - back], [s + half + grow, -d - grow - back], [s - half - grow, -d - grow - back]].map(([a, out]) => wall.at(a, height, out))
  const outward = [[n[0], n[1]], [r[0], r[1]], [-n[0], -n[1]], [-r[0], -r[1]]]
  const [foot, rim] = [corners(0, y), corners(0, eave)]
  const low = corners(over, eave)
  const inset = (w * (1 - top)) / 2
  const high = corners(-inset, eave + roof)
  const run = inset + over
  const slope = Math.hypot(run, roof)
  ctx.roof.surface = skin
  outward.forEach(([nx, nz], k) => {
    const next = (k + 1) % 4
    ctx.plaster.poly([foot[k], foot[next], rim[next], rim[k]], [nx, 0, nz], face)
    ctx.roof.poly([low[k], low[next], high[next], high[k]], [(nx * roof) / slope, run / slope, (nz * roof) / slope], cover)
  })
  ctx.plaster.poly(low, [0, -1, 0], trim)
  ctx.roof.poly(high, [0, 1, 0], cover)
  const glass = [s - Math.min(0.55, w * 0.25), s + Math.min(0.55, w * 0.25), y + h * 0.18, y + h * 0.82]
  pane(ctx, wall, ...glass, ...room(), 0.02 - back)
  if (near) paneFrame(ctx, wall, glass, 0.02 - back, frame)
}
