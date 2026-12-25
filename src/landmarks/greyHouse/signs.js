import { rgb } from '../../geo/MeshBuilder.js'
import { SANS, arc } from '../parts/glyphs.js'
import { lettering, widthOf } from '../parts/lettering.js'
import { disc } from '../parts/shapes.js'
import { bend } from './plan.js'
import { leftToRight } from '../parts/frames.js'

const YELLOW = rgb('#e6d318')
const WHITE = rgb('#eceae4')
const BLACK = rgb('#1c1a18')
const BLUE = rgb('#1f45b4')
const GREY = rgb('#4b4c4e')
const dots = [[[0.15, 0.86], [0.15, 0.94]], [[0.35, 0.86], [0.35, 0.94]]]
const hook = [[0.1, 0.96], [0.2, 0.84], [0.3, 0.96]]
/** The common letters with the few that these names need besides. */
export const LETTERS = {
  ...SANS, ö: [...SANS.o, ...dots], š: [...SANS.s, hook], Š: [...SANS.S, hook.map(([x, y]) => [x + 0.08, y + 0.32])],
  f: [0.3, [[0.3, 1], ...arc(0.24, 0.82, 0.12, 0.18, 90, 180), [0.12, 0]], [[0, 0.68], [0.28, 0.68]]],
  z: [0.4, [[0, 0.68], [0.4, 0.68], [0, 0], [0.4, 0]]],
}

// The name of the café is handwritten and ends in a smiling face. We traced its lines by eye from a photo.
const LINES = [
  [[1100, 212], [1080, 212], [1070, 235], [1085, 250], [1108, 262], [1112, 280], [1100, 288]],
  [[1122, 270], [1125, 242], [1140, 240], [1142, 262], [1148, 238], [1160, 238], [1163, 258], [1172, 232], [1178, 245], [1200, 215], [1215, 180], [1205, 168], [1192, 190], [1190, 225], [1205, 232], [1222, 212], [1245, 195], [1240, 185], [1225, 195], [1222, 215], [1235, 222], [1255, 212]],
  [[1171, 212], [1173, 203]], [[1268, 202], [1278, 200], [1285, 235], [1315, 252], [1345, 235], [1350, 176]], [[1340, 179], [1360, 172]], [[1292, 160], [1298, 190]], [[1308, 155], [1314, 185]],
].map((line) => line.map(([x, y]) => [(x - 1065) / 135, (290 - y) / 135]))
const SMILE = { s: [2.2, ...LINES] }

/** The café window has its name, and most of them a yellow strip with pictures of the food. `d` is the place of the glass. */
export function smile({ ctx, near }, w, s, y, width, { food = true, d }) {
  const put = (text, options) => lettering(ctx.paint, w, text, { s, d, depth: 0.004, font: LETTERS, sides: false, ...options })
  if (near) {
    put('s', { y: y + 1.18, height: 0.42, width: width * 0.6, weight: 0.09, colour: YELLOW, font: SMILE })
    put('Cafe', { s: s + 0.12, y: y + 1.13, height: 0.11, colour: WHITE })
    put('Kohvik', { s: s + 0.12, y: y + 0.96, height: 0.13, weight: 0.2, colour: WHITE })
  }
  if (!food) return
  ctx.paint.box(w, s - width / 2, s + width / 2, y + 0.1, y + 0.66, d - 0.01, d, YELLOW)
  if (!near) return
  put('Šašlõkk ja Kebab', { y: y + 0.5, height: 0.09, width: width * 0.68, colour: BLACK })
  for (const k of [-1, 0, 1]) {
    disc(ctx.paint, w, { s: s + k * width * 0.32, y: y + 0.28, r: k ? 0.13 : 0.15, d: d + 0.003, colour: WHITE, parts: 14 })
    for (const [a, b, colour] of [[-0.04, 0.03, '#a2401f'], [0.05, 0.02, '#c9682a'], [0, -0.05, '#5d6a2c']]) disc(ctx.paint, w, { s: s + k * width * 0.32 + a, y: y + 0.28 + b, r: 0.055, d: d + 0.006 + b * 0.02, colour: rgb(colour), parts: 8 })
  }
}

/** Letters one after another around the corner, on the edge of the roof over the café. */
export function aroundCorner({ ctx }, text, { from, to, y, height, d }) {
  const total = widthOf(text, LETTERS)
  let x = 0
  for (const c of text) {
    const wide = c === ' ' ? 0.36 : LETTERS[c][0]
    const t = from + ((to - from) * (x + wide / 2)) / total
    const w = leftToRight(bend(t - 0.02, d), bend(t + 0.02, d))
    if (c !== ' ') lettering(ctx.paint, w, c, { s: w.length / 2, y, height, weight: 0.22, d: 0.025, depth: 0.004, colour: WHITE, font: LETTERS, sides: false })
    x += wide + 0.24
  }
}

/** The signs above the two shops. */
export function boards({ ctx, near }, w) {
  ctx.paint.box(w, 5.6, 10.5, 23.36, 23.95, 0, 0.16, GREY)
  lettering(ctx.paint, w, 'AK studio', { s: 8.05, y: 23.55, height: 0.2, weight: 0.09, d: 0.16, depth: 0.004, colour: rgb('#b9b6b0'), font: LETTERS, sides: false })
  ctx.paint.box(w, 18, 23.2, 23.4, 24.02, 0, 0.16, BLUE)
  lettering(ctx.paint, w, 'zepter', { s: 20.85, y: 23.6, height: 0.36, width: 1.5, weight: 0.12, d: 0.16, depth: 0.004, colour: WHITE, font: LETTERS, sides: false })
  for (let k = 0; near && k < 6; k++) ctx.paint.box(w, 19.55 + (k % 2) * 0.05, 19.9 - (k > 2 ? 0 : 0.05), 23.5 + k * 0.075, 23.54 + k * 0.075, 0.16, 0.166, WHITE)
}
