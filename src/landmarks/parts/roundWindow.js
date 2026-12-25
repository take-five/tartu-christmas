import { SNOW } from '../../city/building.js'
import { bars, inset } from '../masonry.js'
import { plainSeed } from './building.js'

/** A window with a round top on a wall from `leftToRight`. `u` is its middle from the left end, and `h` ends where the arch starts. */
export function roundWindow({ ctx, near, random }, w, u, y, width, h, { frame, lit = 0.4, light, edge = 0.09, columns = 2, rows = 3, sill } = {}) {
  const o = { s: w.length - u, y, w: width, h, kind: 'round' }
  // The numbers are taken near and far, because the same windows have to be lit.
  const level = random() < lit ? random.range(0.5, 1) : 0.015
  inset(ctx, w.raw, o, { light: light ?? level, seed: plainSeed(random, false), rim: frame, width: edge, depth: 0.09, near })
  if (!near) return
  bars(ctx, w.raw, o, frame, columns, rows, 0.055)
  if (sill) ctx.plaster.box(w, u - width / 2 - 0.2, u + width / 2 + 0.2, y - 0.17, y - 0.01, 0, 0.18, sill, { topColour: SNOW })
}
