import { rgb } from '../../geo/MeshBuilder.js'
import { ARC } from '../facade.js'
import { riseOf } from './arch.js'
import { bar } from './windows.js'

const BACK = -0.2
const IRON = rgb('#2b2a29')
const STONE = rgb('#8f8b84')
const SNOW = rgb('#c9d2e0')

/** Panels, frame, handle and step for a door. The plain leaf behind them comes from `opening`. Without a `ground` there is no step. */
export function panelDoor(ctx, wall, o, colour, ground) {
  const [l, r, b] = [o.s - o.w / 2, o.s + o.w / 2, o.y]
  const top = o.y + o.h - (o.light ?? 0)
  const dark = colour.map((c) => c * 0.72)
  // A painted leaf in front of the plain boards that a far door shows.
  const leaf = BACK + 0.015
  ctx.paint.poly([wall.at(l, b, leaf), wall.at(r, b, leaf), wall.at(r, top, leaf), wall.at(l, top, leaf)], [wall.n[0], 0, wall.n[1]], colour)
  bar(ctx.paint, wall, l, l + 0.08, b, o.y + o.h, BACK, BACK + 0.1, dark)
  bar(ctx.paint, wall, r - 0.08, r, b, o.y + o.h, BACK, BACK + 0.1, dark)
  bar(ctx.paint, wall, l, r, o.y + o.h - 0.08, o.y + o.h, BACK, BACK + 0.1, dark)
  if (o.arch) fanlight(ctx.paint, wall, o, dark)
  if (o.light) {
    bar(ctx.paint, wall, l, r, top - 0.04, top + 0.05, BACK, BACK + 0.12, dark)
    for (const k of [1 / 3, 2 / 3]) bar(ctx.paint, wall, l + o.w * k - 0.015, l + o.w * k + 0.015, top, top + o.light, BACK, BACK + 0.05, dark)
  }
  const leaves = o.w > 1.15 ? 2 : 1
  const [from, width] = [l + 0.08, (o.w - 0.16) / leaves]
  const height = top - 0.04 - b
  for (let k = 0; k < leaves; k++) {
    const [s0, s1] = [from + k * width + 0.09, from + (k + 1) * width - 0.09]
    for (const [y0, y1] of [[0.08, 0.36], [0.41, 0.52], [0.57, 0.94]]) {
      ctx.paint.box(wall, s0, s1, b + height * y0, b + height * y1, BACK, BACK + 0.04, dark)
      ctx.paint.box(wall, s0 + 0.06, s1 - 0.06, b + height * y0 + 0.05, b + height * y1 - 0.05, BACK + 0.04, BACK + 0.06, colour)
    }
  }
  if (leaves > 1) bar(ctx.paint, wall, o.s - 0.03, o.s + 0.03, b, top, BACK, BACK + 0.06, dark)
  const handle = leaves > 1 ? o.s + 0.09 : l + 0.16
  ctx.metal.box(wall, handle - 0.02, handle + 0.02, b + 0.95, b + 1.17, BACK, BACK + 0.05, IRON)
  ctx.metal.box(wall, handle - 0.02, handle + 0.12, b + 1.07, b + 1.1, BACK + 0.05, BACK + 0.075, IRON)
  if (ground !== null) doorSteps(ctx, wall, o, ground)
}

/** Stone steps with trodden snow at the sides of the highest one. `ground` is the height of the street. */
export function doorSteps(ctx, wall, o, ground) {
  const [l, r, b] = [o.s - o.w / 2, o.s + o.w / 2, o.y]
  ctx.plaster.box(wall, l - 0.12, r + 0.12, ground - 0.3, b, 0, 0.34, STONE)
  ctx.plaster.poly([wall.at(l, b + 0.01, BACK), wall.at(r, b + 0.01, BACK), wall.at(r, b + 0.01, 0), wall.at(l, b + 0.01, 0)], [0, 1, 0], STONE)
  for (let k = 1; k < (o.steps ?? 1); k++) ctx.plaster.box(wall, l - 0.12 - k * 0.3, r + 0.12 + k * 0.3, ground - 0.3, b - ((b - ground) * k) / o.steps, -0.02, 0.34 + k * 0.3, STONE)
  ctx.snow.box(wall, l - 0.11, l + 0.12, b, b + 0.04, 0.02, 0.33, SNOW)
  ctx.snow.box(wall, r - 0.12, r + 0.11, b, b + 0.04, 0.02, 0.33, SNOW)
}

/** Frame and spreading bars of the round window above an arched door. */
function fanlight(paint, wall, o, colour) {
  const out = [wall.n[0], 0, wall.n[1]]
  const [radius, spring, front] = [o.w / 2, o.y + o.h, BACK + 0.1]
  const flat = riseOf(o) / radius
  const at = (angle, distance, depth) => wall.at(o.s + Math.cos(angle) * distance, spring + Math.sin(angle) * distance * flat, depth)
  const inner = radius - 0.08
  for (let k = 0; k < ARC; k++) {
    const [a, b] = [(Math.PI * k) / ARC, (Math.PI * (k + 1)) / ARC]
    const m = (a + b) / 2
    paint.poly([at(a, inner, front), at(b, inner, front), at(b, radius, front), at(a, radius, front)], out, colour)
    paint.poly([at(a, inner, BACK), at(b, inner, BACK), at(b, inner, front), at(a, inner, front)],
      [-Math.cos(m) * wall.r[0], -Math.sin(m), -Math.cos(m) * wall.r[1]], colour)
  }
  for (const a of [Math.PI / 4, Math.PI / 2, (Math.PI * 3) / 4]) {
    const [dx, dy] = [-Math.sin(a) * 0.018, Math.cos(a) * 0.018]
    const p = (distance, side) => wall.at(o.s + Math.cos(a) * distance + dx * side, spring + Math.sin(a) * distance * flat + dy * side, BACK + 0.05)
    paint.poly([p(0, -1), p(inner, -1), p(inner, 1), p(0, 1)], out, colour)
  }
}
