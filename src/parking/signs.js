import { rgb } from '../geo/MeshBuilder.js'
import { SANS, WIDE } from '../landmarks/parts/glyphs.js'
import { lettering } from '../landmarks/parts/lettering.js'
import { disc } from '../landmarks/parts/shapes.js'

const BLACK = rgb('#15171a')
const STONE = rgb('#8f8d88')
const CHAIN = rgb('#5b6066')
// The signs have their own light, but less than a lamp.
const BLUE = [0.03, 0.14, 0.62]
const WHITE = [0.95, 0.95, 0.92]
const RED = [0.72, 0.03, 0.03]
const GOLD = [1, 0.86, 0.5]
const INK = [0.02, 0.02, 0.025]
const ORANGE = [0.72, 0.2, 0.03]
const YELLOW = [0.8, 0.5, 0.03]

const quad = (ctx, frame, s0, s1, y0, y1, d, colour) => ctx.glow.poly([frame.at(s0, y0, d), frame.at(s1, y0, d), frame.at(s1, y1, d), frame.at(s0, y1, d)], [frame.n[0], 0, frame.n[1]], colour)

/** Blue square with a white P below a small roof. `s` is the middle and `y` the lower edge. */
function parkingSign(ctx, frame, { s, y, size, d }) {
  quad(ctx, frame, s - size / 2, s + size / 2, y, y + size, d, BLUE)
  lettering(ctx.glow, frame, 'P', { s, y: y + size * 0.13, height: size * 0.52, weight: 0.24, d: d + 0.005, depth: 0.005, colour: WHITE, sides: false })
  const [w, h] = [size * 0.3, size * 0.76]
  for (const side of [-1, 1]) ctx.glow.poly([[0, h + size * 0.12], [side * w, h], [side * w, h + size * 0.07], [0, h + size * 0.19]].map(([u, v]) => frame.at(s + u, y + v, d + 0.01)), [frame.n[0], 0, frame.n[1]], WHITE)
}

/** Round sign with a red ring. `text` or `draw` fills it. */
function banSign(ctx, frame, { s, y, r, d, text, draw }) {
  disc(ctx.glow, frame, { s, y, r, d, colour: RED })
  disc(ctx.glow, frame, { s, y, r: r * 0.78, d: d + 0.005, colour: WHITE })
  if (text) lettering(ctx.glow, frame, text, { s, y: y - r * 0.3, height: r * 0.6, weight: 0.2, d: d + 0.01, depth: 0, colour: INK, sides: false })
  draw?.((s0, s1, y0, y1) => quad(ctx, frame, s + s0 * r, s + s1 * r, y + y0 * r, y + y1 * r, d + 0.01, INK))
}

/** Signs on a column at the way in: a car park, and the greatest height of a car. */
export function entrySigns(ctx, frame, { y, d }) {
  parkingSign(ctx, frame, { s: 0, y: y + 2.75, size: 0.6, d })
  banSign(ctx, frame, { s: 0, y: y + 2.4, r: 0.3, d, text: '1.9' })
}

/** No entry sign on a column at the way out. */
export function exitSigns(ctx, frame, { y, d }) {
  disc(ctx.glow, frame, { s: 0, y: y + 2.5, r: 0.3, d, colour: RED })
  quad(ctx, frame, -0.21, 0.21, y + 2.44, y + 2.56, d + 0.005, WHITE)
}

/** Yellow board on the wall that a driver sees at the top of the way out. It warns of people on foot. */
export function warning(ctx, frame, { y, d }) {
  quad(ctx, frame, -0.55, 0.55, y, y + 0.32, d, YELLOW)
  walker((s0, s1, y0, y1) => quad(ctx, frame, s0 * 0.26 - 0.38, s1 * 0.26 - 0.38, y + 0.16 + y0 * 0.26, y + 0.16 + y1 * 0.26, d + 0.005, INK))
  for (const [k, w] of [[0.2, 0.3], [0.09, 0.24]]) quad(ctx, frame, 0.15 - w, 0.15 + w, y + k, y + k + 0.04, d + 0.005, INK)
}

const walker = (fill) => [[-0.12, 0.12, 0.3, 0.52], [-0.14, 0.14, -0.1, 0.26], [-0.2, -0.05, -0.55, -0.08], [0.06, 0.2, -0.55, -0.08]].forEach((r) => fill(...r))
const lorry = (fill) => [[-0.5, 0.16, -0.18, 0.3], [0.2, 0.5, -0.18, 0.14], [-0.38, -0.18, -0.32, -0.18], [0.2, 0.4, -0.32, -0.18]].forEach((r) => fill(...r))

/** Bar with red and white parts that hangs at the greatest height of a car. */
export function stripedBar(ctx, frame, { width, y, d, hang }) {
  const parts = Math.round(width / 0.22) | 1
  for (let k = 0; k < parts; k++) {
    const [a, b] = [k, k + 1].map((v) => -width / 2 + (width * v) / parts)
    ctx.glow.box(frame, a, b, y, y + 0.12, d - 0.06, d + 0.06, (k % 2 ? WHITE : RED).map((v) => v * 0.45), { back: true })
  }
  if (hang > y + 0.13) for (const s of [-width / 4, width / 4]) ctx.metal.box(frame, s - 0.012, s + 0.012, y + 0.12, hang, d - 0.012, d + 0.012, CHAIN, { back: true })
}

/** The black gate at the top of the Kvartal ramp. Its sizes come from a photo, with the 2 m bar as the scale. */
export function portal(ctx, frame, { half, base, near }) {
  const inner = half + 0.05
  const outer = inner + 0.25
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [-outer, -inner] : [inner, outer]
    ctx.plaster.box(frame, a - 0.04, b + 0.04, base - 0.3, base + 0.42, -0.16, 0.16, STONE, { back: true })
    ctx.metal.box(frame, a, b, base + 0.42, base + 4.4, -0.12, 0.12, BLACK, { back: true })
    const [x, , z] = frame.at(side * (inner + 0.12), 0, 0)
    ctx.colliders.push({ x, z, r: 0.2 })
  }
  const panel = (y0, y1) => ctx.metal.box(frame, -inner, inner, base + y0, base + y1, -0.08, 0.08, BLACK, { back: true })
  panel(3.05, 4.4)
  panel(2.42, 2.92)
  const k = inner / 2.25
  parkingSign(ctx, frame, { s: -1.68 * k, y: base + 3.27, size: 0.78, d: 0.09 })
  lettering(ctx.glow, frame, 'kvartal', { s: 0.62 * k, y: base + 3.45, height: 0.56, width: 3 * k, weight: 0.08, d: 0.085, depth: 0.01, colour: GOLD, font: WIDE, sides: false })
  if (near) {
    lettering(ctx.glow, frame, 'avatud 24h', { s: -1.24 * k, y: base + 2.56, height: 0.23, width: 1.72 * k, weight: 0.12, d: 0.085, depth: 0.01, colour: WHITE, font: SANS, sides: false })
    const signs = [{ draw: walker }, { text: '2.0' }, { text: '10' }, { draw: lorry }]
    signs.forEach((sign, i) => banSign(ctx, frame, { s: (0.02 + i * 0.47) * k, y: base + 2.67, r: 0.21, d: 0.085, ...sign }))
  }
  stripedBar(ctx, frame, { width: 3.3, y: base + 2.05, d: 0, hang: base + 2.42 })
  ctx.field.add(...frame.at(0, base + 3.4, 1.6), '#fff3dc', 8, 8)
}

/** Orange board of Kaubamaja with the sign for a car park and the name. */
export function board(ctx, frame, { s, y, width, height, d, near }) {
  const [a, b] = [s - width / 2, s + width / 2]
  ctx.metal.box(frame, a - 0.04, b + 0.04, y - 0.04, y + height + 0.04, d, d + 0.1, BLACK, { back: true })
  const front = d + 0.105
  quad(ctx, frame, a, b, y, y + height, front, ORANGE)
  const size = Math.min(height * 0.7, width * 0.26)
  parkingSign(ctx, frame, { s: a + height * 0.15 + size / 2, y: y + (height - size) / 2, size, d: front + 0.005 })
  if (!near) return
  const from = a + height * 0.15 + size + 0.15
  lettering(ctx.glow, frame, 'tartu kaubamaja', { s: (from + b - 0.15) / 2, y: y + height * 0.42, height: Math.min(0.3, height * 0.32), width: b - 0.15 - from, weight: 0.14, d: front + 0.005, depth: 0.005, colour: WHITE, sides: false })
}
