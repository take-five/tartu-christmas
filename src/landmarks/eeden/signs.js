import { FONT, name as letters } from '../lounakeskus/letters.js'
import { LIGHT } from '../lounakeskus/looks.js'
import { COOP, SHOPS } from '../kvartal/letters.js'
import { lettering } from '../parts/lettering.js'
import { disc } from '../parts/shapes.js'
import { STEEL } from './walls.js'

// The names are those on photos from 2018 to 2021. All letters are our own drawing.
const NAMES = {
  ...SHOPS, ...FONT,
  "'": [0.04, [[0.04, 1], [0, 0.78]]],
  x: [0.42, [[0, 0], [0.42, 0.7]], [[0, 0.7], [0.42, 0]]],
  Ä: [FONT.A[0], ...FONT.A.slice(1), [[0.18, 1.14], [0.18, 1.22]], [[0.46, 1.14], [0.46, 1.22]]],
}
const WHITE = [1.05, 1.05, 1]

export const name = (c, w, text, options) => letters(c, w, text, { font: NAMES, colour: WHITE, ...options })
export const red = (c, w, text, options) => name(c, w, text, { colour: LIGHT.red, ...options })

/** Lit letters of a middle size, from a list of [s, y, text, height, options]. */
export const names = (c, w, list, more) => list.forEach(([s, y, text, height = 0.5, options]) => name(c, w, text, { s, y, height, ...more, ...options }))

export function coop(c, w, { s, y, height, d = 0.1 }) {
  lettering(c.ctx.glow, w, 'coop', { s, y, height, weight: 0.27, gap: 0, d, depth: 0.12, colour: [0.98, 0.98, 0.94], font: COOP, sides: c.near })
}

// The name of the centre: two letters in the colours of leaves and fruit, a red apple, and a blue letter.
const [LIME, AMBER, APPLE, LEAF, BLUE] = [[0.95, 1.15, 0.12], [1.5, 0.75, 0.07], [1.35, 0.07, 0.05], [0.2, 1, 0.1], [0.06, 0.35, 1.35]]
const LOGO = [['e', 0.095, LIME], ['e', 0.295, AMBER], ['d', 0.505, APPLE], ['e', 0.665, APPLE], ['n', 0.895, BLUE]]
/** `y` is the foot of the letters, and `width` that of the whole name. On a roof the letters stand on a frame, and people also see their backs. */
export function eeden(c, w, { s, y, width, d = 0.1, roof = false }) {
  const height = width * 0.29
  for (const [letter, share, colour] of LOGO) {
    lettering(c.ctx.glow, w, letter, { s: s + (share - 0.5) * width, y: y + height * 0.1, height, width: width * 0.145, weight: 0.215, d, depth: 0.25, colour, font: NAMES, sides: c.near, back: roof })
  }
  disc(c.ctx.glow, w, { s: s + 0.215 * width, y: y + height * 1.02, r: width * 0.035, d: d + 0.27, colour: LEAF, parts: 10 })
  if (!roof || !c.near) return
  for (const h of [0.12, 0.55]) c.ctx.metal.box(w, s - width / 2, s + width / 2, y + height * h, y + height * h + 0.1, d - 0.14, d - 0.04, STEEL, { back: true })
  for (let k = 0; k <= 5; k++) {
    const at = s + (k / 5 - 0.5) * width * 0.94
    c.ctx.metal.box(w, at - 0.05, at + 0.05, y - 0.7, y + height * 0.7, d - 0.24, d - 0.14, STEEL, { back: true })
  }
}
