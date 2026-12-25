import { arc } from '../parts/glyphs.js'
import { lettering } from '../parts/lettering.js'
import { NAMES } from '../tasku/letters.js'

const X = 0.7
/** Letters that the names at Lõunakeskus need, and that the names at Tasku lack. */
export const FONT = {
  ...NAMES,
  c: [0.44, arc(0.24, X / 2, 0.24, X / 2, 45, 315)],
  f: [0.32, [[0.32, 0.98], ...arc(0.26, 0.82, 0.14, 0.17, 90, 180), [0.12, 0]], [[0, X], [0.3, X]]],
  y: [0.44, [[0, X], [0.22, 0]], [[0.44, X], [0.12, -0.28]]],
  ä: [0.44, [[0.44, X], [0.44, 0]], arc(0.22, X / 2, 0.22, X / 2, 90, 450), [[0.1, 0.86], [0.1, 0.94]], [[0.34, 0.86], [0.34, 0.94]]],
  '!': [0.04, [[0.02, 1], [0.02, 0.3]], [[0.02, 0], [0.02, 0.12]]],
  '-': [0.3, [[0, 0.42], [0.3, 0.42]]],
}

/** A name of lit letters. From afar only names with `far` are drawn, because small ones are no more than a pixel. */
export function name({ ctx, near }, wall, text, { far = false, lift = 0.06, ...options }) {
  if (near || far) lettering(ctx.glow, wall, text, { font: FONT, sides: false, d: lift, depth: 0.05, weight: 0.17, ...options })
}
