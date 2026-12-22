import { rgb } from '../../geo/MeshBuilder.js'

const SNOW = rgb('#c9d2e0')
const IRON = rgb('#4b5157')
const THICK = 0.3

/** A roof over a door. With `rise` it is a small gable roof, and without it a flat slab. `y` is its lower edge. */
export function canopy(ctx, wall, { s, y, w, d, rise = 0, posts }, colour, { near, soil }) {
  const [l, r] = [s - w / 2, s + w / 2]
  if (rise) {
    const run = Math.hypot(w / 2, rise)
    for (const [edge, side] of [[l, -1], [r, 1]]) {
      const slab = (lift) => [wall.at(edge, y + lift, 0), wall.at(edge, y + lift, d), wall.at(s, y + rise + lift, d), wall.at(s, y + rise + lift, 0)]
      const up = [(wall.r[0] * side * rise) / run, w / 2 / run, (wall.r[1] * side * rise) / run]
      ctx.roof.poly(slab(0), up, colour)
      ctx.paint.poly(slab(-0.03), up.map((v) => -v), colour)
    }
  } else {
    ctx.paint.box(wall, l, r, y, y + THICK, 0, d, colour)
    if (near) ctx.snow.box(wall, l, r, y + THICK, y + THICK + 0.05, 0, d, SNOW)
  }
  if (posts) for (const at of [l + 0.15, r - 0.15]) ctx.metal.box(wall, at - 0.06, at + 0.06, soil(at, d), y, d - 0.21, d - 0.09, IRON)
}

/** A round column that stands free, `d` in front of the wall. */
export function column(ctx, wall, { s, d, w, y0, y1 }, colour, near) {
  const sides = near ? 8 : 4
  const turn = near ? 0 : Math.PI / 4
  const at = (k, y) => {
    const a = (k / sides) * Math.PI * 2 + turn
    return wall.at(s + (Math.cos(a) * w) / 2, y, d + (Math.sin(a) * w) / 2)
  }
  for (let k = 0; k < sides; k++) {
    const a = ((k + 0.5) / sides) * Math.PI * 2 + turn
    ctx.plaster.poly([at(k, y0), at(k + 1, y0), at(k + 1, y1), at(k, y1)], [wall.r[0] * Math.cos(a) + wall.n[0] * Math.sin(a), 0, wall.r[1] * Math.cos(a) + wall.n[1] * Math.sin(a)], colour)
  }
  if (!near) return
  for (const [a, b] of [[y0, y0 + 0.2], [y1 - 0.25, y1]]) ctx.plaster.box(wall, s - w / 2 - 0.06, s + w / 2 + 0.06, a, b, d - w / 2 - 0.06, d + w / 2 + 0.06, colour, { back: true })
}
