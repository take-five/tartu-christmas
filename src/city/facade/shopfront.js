import { rgb } from '../../geo/MeshBuilder.js'
import { printedLine, word } from './labels.js'
import { REVEAL } from '../facade.js'
import { bar } from './windows.js'

const SNOW = rgb('#c9d2e0')
const IRON = rgb('#222325')
const CARD = rgb('#f0ece0')
export const SHOP_COLOURS = ['#2f4a3c', '#5b2226', '#26374a', '#3a3029', '#6a5a3f', '#2c2d30'].map(rgb)

/** Wooden front around a shop window: posts, a panel below the glass and a board with a word above it. */
export function shopfront(ctx, wall, o, colour, text) {
  const [l, r, b, t] = [o.s - o.w / 2, o.s + o.w / 2, o.y, o.y + o.h]
  const light = colour.map((c) => Math.min(1, c * 1.5 + 0.015))
  bar(ctx.paint, wall, l - 0.16, l, b - 0.32, t, 0, 0.09, colour)
  bar(ctx.paint, wall, r, r + 0.16, b - 0.32, t, 0, 0.09, colour)
  ctx.paint.box(wall, l, r, b - 0.32, b - 0.03, 0, 0.05, colour)
  const panels = Math.max(2, Math.round(o.w / 0.8))
  for (let k = 0; k < panels; k++) {
    const w = o.w / panels
    ctx.paint.box(wall, l + k * w + 0.07, l + (k + 1) * w - 0.07, b - 0.27, b - 0.09, 0.05, 0.07, light)
  }
  ctx.paint.box(wall, l - 0.18, r + 0.18, b - 0.03, b + 0.02, -0.18, 0.13, colour)
  ctx.paint.box(wall, l - 0.18, r + 0.18, t, t + 0.4, 0, 0.12, colour)
  ctx.paint.box(wall, l - 0.24, r + 0.24, t + 0.4, t + 0.47, 0, 0.22, colour)
  ctx.snow.box(wall, l - 0.22, r + 0.22, t + 0.47, t + 0.52, 0, 0.2, SNOW)
  if (text) word(ctx.paint, wall, text, o.s, t + 0.06, Math.min(0.28, (o.w + 0.2) / 8), 0.125, colour)
}

/** The height of a line of opening hours, and the width of the sheet, in metres. */
const [LINE, SHEET] = [0.036, 0.22]

/** A small sign behind the glass of a door, and below it a sheet with the opening hours where a source gives them. `hours` are their lines on the text sheet. */
export function openSign(ctx, wall, o, hours = []) {
  const [y, d] = [o.y + Math.min(1.5, o.h * 0.6), 0.02 - REVEAL]
  // In the middle of one leaf, beside the bar of the frame.
  const [s, h] = [o.s + o.w * 0.24, Math.min(0.04, o.w * 0.03)]
  ctx.paint.box(wall, s - h * 4, s + h * 4, y - h * 0.4, y + h * 1.4, d, d + 0.008, CARD)
  word(ctx.paint, wall, 'AVATUD', s, y, h, d + 0.012, CARD)
  if (!hours.length) return
  const [top, half] = [y - h * 0.4 - 0.05, Math.min(SHEET, o.w * 0.4) / 2]
  const line = (LINE * half * 2) / SHEET
  ctx.paint.box(wall, s - half, s + half, top - line * (hours.length + 0.6), top, d, d + 0.004, CARD)
  // `s` grows to the left, and all lines begin at the left edge.
  hours.forEach((text, k) => printedLine(ctx.paint, wall, text, s + half * 0.92, top - line * (k + 1.3), line, d + 0.008, CARD))
}

/** A board on an iron arm, readable along the street. */
export function hangingSign(ctx, wall, s, y, colour, text) {
  ctx.metal.box(wall, s - 0.015, s + 0.015, y + 0.5, y + 0.53, 0, 1.05, IRON)
  ctx.metal.box(wall, s - 0.012, s + 0.012, y - 0.05, y + 0.5, 0, 0.03, IRON)
  // Each side has its own frame, in which the place grows to the left for a viewer.
  const side = { r: wall.n.map((v) => -v), n: wall.r, at: (a, h, d) => wall.at(s + d, h, 1.15 - a) }
  const other = { r: wall.n, n: wall.r.map((v) => -v), at: (a, h, d) => wall.at(s - d, h, a) }
  for (const face of [side, other]) {
    ctx.paint.box(face, 0.15, 1, y, y + 0.44, 0, 0.02, colour)
    word(ctx.paint, face, text, 0.575, y + 0.17, 0.1, 0.024, colour)
  }
  ctx.snow.box(wall, s - 0.03, s + 0.03, y + 0.53, y + 0.56, 0.1, 1.04, SNOW)
}
