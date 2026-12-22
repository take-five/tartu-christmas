import { face } from '../parts/building.js'
import { lettering } from '../parts/lettering.js'
import { disc } from '../parts/shapes.js'
import { NAMES } from './letters.js'

const WHITE = [0.78, 0.82, 0.86]
const ON_GLASS = [0.9, 0.95, 1]
const BLUE = [0.06, 0.1, 1.1]
const GREY = [0.2, 0.2, 0.22]

/** Lit names of the shops. Places and sizes are measured in the photo, with `s` from the corner with Soola street. */
export const SIGNS = [
  { text: 'MANGO', s: 37.6, y: 9.3, height: 0.8, width: 4.4, weight: 0.17 },
  { text: 'NEW YORKER', s: 32.1, y: 9.3, height: 0.95, width: 4.1, weight: 0.2, gap: 0.14, lean: 0.12 },
  { text: 'gardest', s: 26.1, y: 9.3, height: 1.05, width: 4.3, weight: 0.16, lean: 0.14 },
  { text: 'CCC', s: 20.8, y: 9.35, height: 0.95, width: 2.8, weight: 0.24, lean: 0.12, halo: true },
  { text: 'KLICK', s: 15.1, y: 9.4, height: 0.9, width: 2.5, weight: 0.24, lean: 0.15 },
  { text: 'Rimi', s: 40.3, y: 7.45, height: 0.85, width: 2.9, weight: 0.22, lean: 0.1 },
  { text: 'SUPER', s: 39.9, y: 6.95, height: 0.28, width: 1.5, weight: 0.2 },
  { text: 'GANT', s: 33.8, y: 7.4, height: 0.75, width: 5.2, weight: 0.12 },
  { text: 'Rahva Raamat', s: 25.6, y: 7.35, height: 0.85, width: 5.3, weight: 0.17 },
  { text: 'GIVEN', s: 18.5, y: 7.3, height: 1.05, width: 5.8, weight: 0.14, gap: 0.5 },
  { text: 'norman', s: 38.1, y: 5.95, height: 0.75, width: 3.8, weight: 0.16 },
  { text: 'optika', s: 38.1, y: 5.2, height: 0.75, width: 3.3, weight: 0.16 },
  { text: 'GOLDTIME', s: 24.8, y: 5.35, height: 0.7, width: 4.2, weight: 0.2, halo: true },
]

/** Names on the glass of the shop windows. */
export const WINDOW_SIGNS = [
  { text: 'THE BODY SHOP', s: 21.8, y: 0.82, height: 0.34, width: 4.2, weight: 0.17 },
  { text: 'MOHITO', s: 14.55, y: 1.42, height: 0.48, width: 2.7, weight: 0.12, gap: 0.42 },
  { text: 'house', s: 8.2, y: 0.78, height: 0.42, width: 1.8, weight: 0.24, gap: 0.16 },
]

export function shopNames(ctx, wall, { base, d, far }) {
  const n = [wall.n[0], 0, wall.n[1]]
  const fill = (points, colour, e = 0) => ctx.glow.poly(points.map(([s, y]) => wall.at(s, base + y, d + 0.12 + e)), n, colour)
  const round = (s, y, r, inner, colour, options) => disc(ctx.glow, wall, { s, y: base + y, r, inner, d: d + 0.12, colour, parts: far ? 10 : 24, ...options })
  for (const { text, y, halo, ...sign } of SIGNS) {
    if (far && sign.height < 0.5) continue
    // Only the fronts are drawn, because lit sides make a name unreadable for a person who stands close to the wall.
    const options = { ...sign, y: base + y, font: NAMES, sides: false }
    if (halo && !far) lettering(ctx.glow, wall, text, { ...options, weight: sign.weight + 0.13, d, depth: 0.04, colour: BLUE })
    lettering(ctx.glow, wall, text, { ...options, d: d + 0.05, depth: 0.03, colour: WHITE })
  }
  round(17.3, 9.85, 0.85, 0.42, WHITE)
  round(17.3, 9.85, 0.27, 0, WHITE)
  // The leaf beside Rimi, and the open book sign beside Rahva Raamat.
  fill([[38.2, 7.5], [38.45, 8.3], [38.1, 8.55], [37.75, 8.45]], WHITE)
  lettering(ctx.glow, wall, 'a', { s: 29.45, y: base + 7.2, height: 1.45, width: 0.95, weight: 0.2, font: NAMES, d: d + 0.05, depth: 0.08, colour: WHITE, sides: false })
  fill([[28.62, 7.1], [28.7, 7.1], [28.7, 8.45], [28.62, 8.45]], WHITE)
  // Goldtime has a stone between two wings above its name.
  round(24.8, 6.65, 0.42, 0.28, BLUE)
  round(24.8, 6.65, 0.28, 0, WHITE)
  for (const [s, from, to] of [[23.75, 40, 150], [25.85, 30, 140]]) round(s, 5.75, 0.95, 0.82, WHITE, { from, to })
}

export function windowNames(ctx, wall, { base, d }) {
  for (const { text, y, ...sign } of WINDOW_SIGNS) lettering(ctx.glow, wall, text, { ...sign, y: base + y, d, depth: 0.04, colour: ON_GLASS, font: NAMES, sides: false })
  const ring = (s, y, r, inner, options) => disc(ctx.glow, wall, { s, y: base + y, r, inner, d: d + 0.04, colour: ON_GLASS, parts: 28, ...options })
  for (let k = 0; k < 4; k++) ring(8.25, 1.95, 0.56, 0.44, { from: k * 90 + 4, to: k * 90 + 86 })
  const n = [wall.n[0], 0, wall.n[1]]
  for (const [a, b] of [[-0.3, -0.12], [0, 0], [0.3, 0.12]]) ctx.glow.poly([[a - 0.045, 1.72], [a + 0.045, 1.72], [b + 0.045, 2.22], [b - 0.045, 2.22]].map(([s, y]) => wall.at(8.25 + s, base + y, d + 0.04)), n, ON_GLASS)
  ring(22, 1.75, 0.4, 0.33, { from: 60, to: 285 })
  ring(21.85, 1.8, 0.26, 0.21, { from: 70, to: 270 })
}

/** Printed cloth with shapes in place of the advert: a yellow head, two boxes, two cups and two red labels. */
export function clothPoster(ctx, wall, { s0, s1, y0, y1, d, far }) {
  const n = [wall.n[0], 0, wall.n[1]]
  // For a reader the first end of the wall is on the right.
  const at = ([u, v], e) => wall.at(s1 - u * (s1 - s0), y0 + v * (y1 - y0), d + e)
  const fill = (points, colour, e) => ctx.glow.poly(points.map((p) => at(p, e)), n, colour)
  const box = (u0, v0, u1, v1, colour, e, skew = 0.02) => fill([[u0, v0], [u1, v0 + skew], [u1, v1 + skew], [u0, v1]], colour, e)
  const spot = (u, v, r, colour, e) => disc(ctx.glow, wall, { s: s1 - u * (s1 - s0), y: y0 + v * (y1 - y0), r, d: d + e, colour, parts: 20 })
  ctx.metal.box(wall, s0 - 0.05, s1 + 0.05, y0 - 0.05, y1 + 0.05, d - 0.06, d, GREY)
  box(0, 0, 1, 1, [0.72, 0.66, 0.52], 0.01, 0)
  box(0, 0.8, 1, 1, [0.9, 0.56, 0.05], 0.02, 0)
  fill([[0.08, 0.83], [0.5, 0.86], [0.55, 0.92], [0.5, 0.97], [0.08, 0.94]], [0.75, 0.06, 0.07], 0.03)
  box(0.66, 0.91, 0.94, 0.96, [0.75, 0.06, 0.07], 0.03, 0)
  box(0.05, 0.5, 0.4, 0.68, [0.8, 0.4, 0.42], 0.03)
  box(0.03, 0.34, 0.44, 0.52, [0.02, 0.06, 0.26], 0.04)
  if (far) return
  for (const [u, v, r] of [[0.14, 0.6, 0.12], [0.24, 0.63, 0.08], [0.32, 0.58, 0.14]]) spot(u, v, r, [0.85, 0.75, 0.68], 0.05)
  for (const [u, v] of [[0.52, 0.42], [0.74, 0.46]]) {
    fill([[u + 0.03, v], [u + 0.17, v], [u + 0.21, v + 0.22], [u - 0.01, v + 0.22]], [0.12, 0.3, 0.55], 0.04)
    fill([[u + 0.03, v], [u + 0.17, v], [u + 0.185, v + 0.08], [u + 0.015, v + 0.08]], [0.25, 0.5, 0.08], 0.05)
    box(u - 0.03, v + 0.22, u + 0.23, v + 0.27, [0.1, 0.09, 0.1], 0.05, 0)
    spot(u + 0.1, v + 0.14, 0.28, [0.75, 0.6, 0.4], 0.06)
  }
  for (const [u, v] of [[0.2, 0.26], [0.7, 0.3]]) box(u, v, u + 0.22, v + 0.13, [0.62, 0.02, 0.08], 0.07)
  for (const [u, v, w] of [[0.06, 0.16, 0.3], [0.52, 0.18, 0.4], [0.06, 0.1, 0.2], [0.52, 0.12, 0.25]]) box(u, v, u + w, v + 0.02, [0.3, 0.28, 0.26], 0.03, 0)
}

/** Bar of light on two arms above a poster. */
export function posterLamp(ctx, wall, { s0, s1, y, d, steel, far }) {
  ctx.glow.box(wall, s0, s1, y, y + 0.09, d + 0.55, d + 0.66, [2.4, 2.3, 2.0], { back: true })
  if (far) return
  for (const s of [s0 + 0.4, (s0 + s1) / 2, s1 - 0.4]) ctx.metal.box(wall, s - 0.025, s + 0.025, y + 0.02, y + 0.07, d, d + 0.55, steel)
  face(ctx.metal, wall, s0, s1, y + 0.09, y + 0.12, steel, d + 0.66)
}
