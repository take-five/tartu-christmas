import { rgb } from '../../geo/MeshBuilder.js'
import { bar } from '../../landmarks/parts/span.js'
import { lettering } from '../../landmarks/parts/lettering.js'
import { flag } from '../townHall/flags.js'

const WHITE = rgb('#dfe2e4')
const INK = rgb('#1c2030')

/** A flag on a slanted pole at a wall. `s` and `y` are the foot of the pole. A flag with a `text` is a banner that hangs straight down. */
export function wallFlag(ctx, wall, { s, y, colours, upright, text }, near) {
  const [foot, tip] = [[0, 0.05], [1.95, 1.35]]
  const on = (t) => wall.at(s, y + foot[0] + (tip[0] - foot[0]) * t, foot[1] + (tip[1] - foot[1]) * t)
  bar(ctx.paint, on(0), on(1), 0.02, WHITE)
  if (near) ctx.metal.box(wall, s - 0.05, s + 0.05, y - 0.15, y + 0.12, 0, 0.1, WHITE)
  if (!text) return flag(ctx, (t) => on(0.97 - t * 0.48), wall.n.map((v) => v * 0.5), wall.r, colours, near ? 8 : 3, upright)
  const [a, b, low] = [0.45, 1, y - 0.45]
  const point = (t, h) => { const [x, , z] = on(t); return [x, h ?? on(t)[1], z] }
  for (const side of [1, -1]) {
    const n = [wall.r[0] * side, 0, wall.r[1] * side]
    const lift = ([x, h, z]) => [x + n[0] * 0.004, h, z + n[2] * 0.004]
    ctx.fabric.poly([point(a), point(b), point(b, low), point(a, low)].map(lift), n, rgb(colours[0]))
    if (!near) continue
    const across = (tip[1] - foot[1]) * (b - a)
    const start = foot[1] + (tip[1] - foot[1]) * a
    const face = side === 1
      ? { r: wall.n.map((v) => -v), n: wall.r, at: (p, h, d) => wall.at(s + d, h, start + across - p) }
      : { r: wall.n, n: wall.r.map((v) => -v), at: (p, h, d) => wall.at(s - d, h, start + p) }
    const [large, ...small] = text.split('|')
    lettering(ctx.fabric, face, large, { s: across / 2, y: low + 0.13, height: 0.24, width: across * 0.72, weight: 0.2, d: 0.004, depth: 0.004, colour: INK, sides: false })
    for (const line of small) lettering(ctx.fabric, face, line, { s: across / 2, y: low + 0.52, height: 0.08, width: across * 0.8, d: 0.004, depth: 0.004, colour: INK, sides: false })
  }
}
