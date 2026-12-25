import { rgb } from '../../geo/MeshBuilder.js'
import { bar } from '../facade/windows.js'

const IRON = rgb('#1d2022')
const SNOW = rgb('#c9d2e0')
const GLOW = [5.2, 2.9, 1.15]

/** A plaster garland below a window, between two small consoles. */
export function swag(ctx, wall, o, colour) {
  const out = [wall.n[0], 0, wall.n[1]]
  const [half, top] = [o.w / 2, o.y - 0.16]
  for (const side of [-1, 1]) ctx.plaster.box(wall, o.s + side * half - 0.08, o.s + side * half + 0.08, top - 0.34, top, 0, 0.07, colour)
  const sag = (t) => Math.sin((t % 1) * Math.PI) * 0.24
  const steps = 8
  for (let k = 0; k < steps; k++) {
    const [t0, t1] = [k, k + 1].map((v) => (v / steps) * 2)
    const [s0, s1] = [t0, t1].map((t) => o.s - half + (t / 2) * o.w)
    const [y0, y1] = [top - 0.04 - sag(t0), top - 0.04 - sag(Math.min(t1, Math.floor(t0) + 0.9999))]
    ctx.plaster.poly([wall.at(s0, y0 - 0.09, 0.05), wall.at(s1, y1 - 0.09, 0.05), wall.at(s1, y1, 0.05), wall.at(s0, y0, 0.05)], out, colour)
    ctx.plaster.poly([wall.at(s0, y0, 0), wall.at(s1, y1, 0), wall.at(s1, y1, 0.05), wall.at(s0, y0, 0.05)], [0, 1, 0], colour)
  }
}

/**
 * A slab with an iron railing on two consoles, or with a closed `parapet` of this colour. `y` is the floor of the balcony.
 * A parapet of frosted glass is opaque, because clear glass would need one more draw call.
 */
export function balcony(ctx, wall, { s, y, w, d, parapet }, colour, near) {
  const [l, r] = [s - w / 2, s + w / 2]
  ctx.plaster.box(wall, l, r, y - 0.22, y, 0, d, colour)
  if (parapet) {
    for (const [a, b, d0] of [[l, r, d - 0.05], [l, l + 0.05, 0], [r - 0.05, r, 0]]) ctx.paint.box(wall, a, b, y, y + 1.05, d0, d, rgb(parapet), { back: true })
    return
  }
  if (!near) return
  ctx.snow.box(wall, l + 0.05, r - 0.05, y, y + 0.05, 0.05, d - 0.05, SNOW)
  for (const side of [l + 0.35, r - 0.35]) {
    ctx.plaster.box(wall, side - 0.07, side + 0.07, y - 0.45, y - 0.22, 0, d * 0.75, colour)
    ctx.plaster.box(wall, side - 0.07, side + 0.07, y - 0.85, y - 0.45, 0, d * 0.35, colour)
  }
  const side = (s0) => ({ r: wall.n, n: wall.r, at: (a, h, out) => wall.at(s0 + out, h, a) })
  const rails = [[wall, l, r, d - 0.06], [side(l), 0, d, 0.02], [side(r), 0, d, -0.06]]
  for (const [frame, from, to, out] of rails) {
    for (const h of [0.1, 0.95]) ctx.paint.box(frame, from, to, y + h, y + h + 0.04, out, out + 0.04, colour)
    const bars = Math.round((to - from) / 0.14)
    for (let k = 0; k <= bars; k++) {
      const at = from + ((to - from) * k) / bars
      ctx.paint.poly([frame.at(at - 0.012, y + 0.12, out + 0.02), frame.at(at + 0.012, y + 0.12, out + 0.02), frame.at(at + 0.012, y + 0.97, out + 0.02), frame.at(at - 0.012, y + 0.97, out + 0.02)], [frame.n[0], 0, frame.n[1]], colour)
      ctx.paint.poly([frame.at(at - 0.012, y + 0.12, out + 0.018), frame.at(at + 0.012, y + 0.12, out + 0.018), frame.at(at + 0.012, y + 0.97, out + 0.018), frame.at(at - 0.012, y + 0.97, out + 0.018)], [-frame.n[0], 0, -frame.n[1]], colour)
    }
  }
}

/** A lantern on an iron arm. `y` is the middle of its glass. */
export function wallLamp(ctx, wall, s, y, near) {
  const [d0, d1] = [0.55, 0.81]
  ctx.glow.box(wall, s - 0.11, s + 0.11, y - 0.2, y + 0.2, d0 + 0.02, d1 - 0.02, GLOW)
  const [x, , z] = wall.at(s, 0, 1)
  ctx.field.add(x, y, z, '#ffa64d', 26, 14)
  if (!near) return
  ctx.metal.box(wall, s - 0.15, s + 0.15, y + 0.2, y + 0.3, d0 - 0.02, d1 + 0.02, IRON)
  ctx.metal.box(wall, s - 0.08, s + 0.08, y + 0.3, y + 0.42, d0 + 0.05, d1 - 0.05, IRON)
  ctx.snow.box(wall, s - 0.14, s + 0.14, y + 0.3, y + 0.33, d0, d1, SNOW)
  bar(ctx.metal, wall, s - 0.02, s + 0.02, y - 0.26, y - 0.22, 0, d1, IRON)
  bar(ctx.metal, wall, s - 0.06, s + 0.06, y - 0.5, y - 0.1, 0, 0.03, IRON)
  for (const a of [-0.11, 0.09]) for (const d of [d0 + 0.01, d1 - 0.03]) bar(ctx.metal, wall, s + a, s + a + 0.02, y - 0.2, y + 0.2, d, d + 0.025, IRON)
}

const FLOODLIGHT = [4, 3.6, 2.9]
/** A lamp with a wide light on the wall of a shop or a hall. The map has almost no lamps on car parks. */
export function floodlight(ctx, wall, s, y) {
  ctx.glow.box(wall, s - 0.2, s + 0.2, y - 0.12, y, 0, 0.25, FLOODLIGHT)
  ctx.field.add(...wall.at(s, y - 0.3, 3.5), '#fff0d8', 40, 24)
}
