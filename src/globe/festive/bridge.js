import * as THREE from 'three'
import { lanternHead } from '../../city/lampPosts.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { spanOf } from '../../landmarks/parts/span.js'
import { rng } from '../../random.js'
import { beam } from '../../square/propFrame.js'
import { garland } from '../house/trims.js'
import { wrapInFir } from './fir.js'
import { goldStar, ribbonBow } from './trimmings.js'

export const KAARSILD = 730852866

/** The measures of the bridge, from landmarks/kaarsild.js: the arch above the deck, the railing, and the steps of the pillars. */
const [CROWN, CENTRE, REACH, HALF, RAIL, STEP] = [7.35, 30.8, 26.5, 3.75, 1.16, 4.1]
const arch = (s) => CROWN * (1 - ((s - CENTRE) / REACH) ** 2) - 0.1
const PINE = rgb('#c99a62').map((c) => c * 1.3)

const SAG = 0.42

/** Where the lanterns stand on the railing. */
function railing(site) {
  const span = spanOf(site, { camber: 0.2, half: HALF })
  const count = Math.floor((span.length - 3.6) / STEP)
  const from = (span.length - count * STEP) / 2
  return { span, count, at: (i, y, d) => span.at(from + i * STEP, span.height(from + i * STEP) + RAIL + y, d) }
}

/** Fir branches for the garlands between the lanterns. */
export function bridgeFir(site) {
  const { span, count, at } = railing(site)
  const random = rng(731)
  return [-1, 1].flatMap((k) => Array.from({ length: count }, (_, i) => {
    const [a, b] = [at(i, 0.36, k * (HALF - 0.08)), at(i + 1, 0.36, k * (HALF - 0.08))]
    const line = Array.from({ length: 7 }, (_, j) => a.map((c, m) => c + (b[m] - c) * (j / 6) - (m === 1 ? SAG * 4 * (j / 6) * (1 - j / 6) : 0)))
    return wrapInFir(line, random, { radius: 0.1, each: 30, size: [0.2, 0.32], side: [span.n[0], 0, span.n[1]] })
  }).flat())
}

/** Lanterns, fir and strings of light on Kaarsild for Christmas. They hang on the real bridge, which keeps its form. */
export function dressBridge(ctx, site, near) {
  const { span, span: { height }, count, at } = railing(site)
  const random = rng(730)
  for (const k of [-1, 1]) {
    const d = k * (HALF - 0.08)
    for (let i = 0; i <= count; i++) {
      beam(ctx.wood, at(i, -0.9, d), at(i, 0.5, d), 0.05, PINE)
      const [x, y, z] = at(i, 0.5, d)
      lanternHead(ctx, x, y, z, near, [4.8, 2.5, 0.85])
      ctx.field.add(...at(i, 0.6, d - k * 0.35), '#ffa24e', 13, 7.5)
      if (near) ribbonBow(ctx, at(i, 0.28, d - k * 0.1), [-span.n[0] * k, 0, -span.n[1] * k], 0.2, { ends: 1.5 })
      if (i < count) garland(ctx, at(i, 0.36, d), at(i + 1, 0.36, d), SAG, random, near, { lamps: [3.4, 1.8, 0.6], thick: 0.07 })
    }
    // Strings of light hang from the arch like icicles, longer in its middle.
    for (let s = CENTRE - REACH + 6; s <= CENTRE + REACH - 6; s += 0.7) {
      const high = arch(s) - 0.35
      const long = Math.min(high - 2.7, (0.35 + 0.65 * random()) * (0.6 + high * 0.28))
      for (let y = 0; y < long; y += 0.28) ctx.bulbs.add(...span.at(s, height(s) + high - y, k * 0.78), y + 0.28 >= long ? [2.2, 3, 4.6] : [3.6, 2.5, 1.3], 0.036, 0.6)
    }
    for (let i = 1; i < 10; i++) {
      const s = CENTRE + (i - 5) * STEP + STEP / 2
      if (i === 9 || arch(s) < 4.2) continue
      const y = height(s) + arch(s) - 1.55
      beam(ctx.metal, span.at(s, y + 0.4, k * 0.8), span.at(s, y + 1.2, k * 0.8), 0.012, PINE)
      for (const face of [-1, 1]) goldStar(ctx, span.at(s, y, k * 0.8), [span.n[0] * face, 0, span.n[1] * face], i % 2 ? 0.5 : 0.36)
    }
  }
}
