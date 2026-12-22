import { rgb } from '../../geo/MeshBuilder.js'
import { pane } from '../../landmarks/parts/building.js'
import { paneFrame } from './paneFrame.js'

const SNOW = rgb('#c9d2e0')
/** The front is this share of the width at the wall. The two sides are slanted. */
const FRONT = 0.55

/** A bay window that hangs on the wall from `y` to `y + h`, with one row of glass per floor. */
export function bay(ctx, wall, { s, w, d, y, h, floors = 1 }, { face, trim, frame, near, room }) {
  const [half, inner, top] = [w / 2, (w * FRONT) / 2, y + h]
  const plan = [[s - half, 0], [s - inner, d], [s + inner, d], [s + half, 0]]
  for (let k = 0; k < 3; k++) {
    const [[a, da], [b, db]] = [plan[k], plan[k + 1]]
    const length = Math.hypot(b - a, db - da)
    const [along, out] = [(b - a) / length, (db - da) / length]
    const side = {
      r: wall.r.map((v, i) => v * along + wall.n[i] * out),
      n: wall.n.map((v, i) => v * along - wall.r[i] * out),
      at(t, height, more = 0) {
        return wall.at(a + along * t - out * more, height, da + out * t + along * more)
      },
    }
    ctx.plaster.poly([side.at(0, y), side.at(length, y), side.at(length, top), side.at(0, top)], [side.n[0], 0, side.n[1]], face)
    const storey = h / floors
    for (let floor = 0; floor < floors; floor++) {
      const low = y + floor * storey
      const glass = [0.2, length - 0.2, low + storey * 0.26, low + storey * 0.86]
      pane(ctx, side, ...glass, ...room(), 0.02)
      if (!near) continue
      paneFrame(ctx, side, glass, 0.02, frame)
      ctx.plaster.box(side, 0, length, low + storey - 0.18, low + storey, 0, 0.07, trim)
    }
  }
  const lid = (height) => plan.map(([a, out]) => wall.at(a, height, out))
  ctx.plaster.poly(lid(y), [0, -1, 0], trim)
  ctx.plaster.poly(lid(top), [0, 1, 0], trim)
  if (near) ctx.snow.poly(lid(top + 0.04), [0, 1, 0], SNOW)
}
