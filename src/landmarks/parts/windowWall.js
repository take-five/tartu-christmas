import { opening } from '../../city/facade.js'
import { cells } from '../../city/fronts/cells.js'
import { sash } from '../../city/facade/windows.js'
import { wallFrame } from '../../geo/MeshBuilder.js'
import { face, knownSeed, pane, plainSeed } from './building.js'

/** A wall from its left end to its right end [x, z] for a viewer in front of it. `s` starts at the right end, as in a house of the map. */
export function facing(left, right, base) {
  const length = Math.hypot(left[0] - right[0], left[1] - right[1])
  const r = [(left[0] - right[0]) / length, (left[1] - right[1]) / length]
  return { ...wallFrame(right, r, [r[1], -r[0]], base), length }
}

/**
 * A piece of wall [x0, x1, y0, y1] with its openings { x, w, y, h, arch, solid, panes, light, behind }. Every `x` counts from the left end
 * for a viewer. `behind` is as in `curtain`. Without a `light`, the share `lit` of the windows is lit. Near and far have the same lit rooms.
 */
export function windowWall(ctx, wall, [x0, x1, y0, y1], openings, colour, { far, random, frame, panes = 'cross', lit = 0.45, plain = true }) {
  const box = { s0: wall.length - x1, s1: wall.length - x0, y0, y1 }
  const list = openings.map((o) => ({
    ...o, s: wall.length - o.x, seed: o.behind ? knownSeed(o.behind, random) : plain ? plainSeed(random, false) : random(), glow: random() < lit ? random.range(0.5, 1) : 0.015,
  })).map((o) => ({ ...o, glow: o.light ?? o.glow }))
  const parts = cells(box, list)
  if (!parts) throw new Error('Straight cuts cannot part these openings')
  if (far) {
    face(ctx.plaster, wall, box.s0, box.s1, y0, y1, colour)
    for (const { o } of parts) {
      if (!o) continue
      if (o.solid) face(ctx.wood, wall, o.s - o.w / 2, o.s + o.w / 2, o.y, o.y + o.h, o.solid, 0.03)
      else pane(ctx, wall, o.s - o.w / 2, o.s + o.w / 2, o.y, o.y + o.h, o.seed, o.glow, 0.03)
    }
    return
  }
  for (const { o, ...cell } of parts) {
    if (!o) face(ctx.plaster, wall, cell.s0, cell.s1, cell.y0, cell.y1, colour)
    else {
      opening(ctx, wall, cell, o.solid ? { ...o, light: 0 } : o, colour, o.glow, () => o.seed)
      if (!o.solid) sash(ctx, wall, o, frame, o.panes ?? panes)
    }
  }
}
