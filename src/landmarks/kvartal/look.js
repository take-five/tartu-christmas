import { rgb } from '../../geo/MeshBuilder.js'
import { SNOW } from '../../city/building.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { face, pane } from '../parts/building.js'

/** Height of the old roof. The survey has 16.3 m, from before the new floors. */
export const ROOF = 16.35

export const FINISH = {
  pale: { colour: rgb('#d3d5cc'), surface: SURFACE.plaster },
  brick: { colour: rgb('#cf9058'), surface: SURFACE.brick },
  redBrick: { colour: rgb('#a35f42'), surface: SURFACE.brick },
  copper: { colour: rgb('#6b4038'), surface: SURFACE.plaster, seams: true },
  brown: { colour: rgb('#806a5a'), surface: SURFACE.plaster, seams: true },
  wood: { colour: rgb('#8a5c36'), surface: SURFACE.uprightBoards },
  dark: { colour: rgb('#2c343b'), surface: SURFACE.plaster },
  blue: { colour: rgb('#1f2c42'), surface: SURFACE.plaster },
}
export const BLACK = rgb('#1b1e21')
export const STEEL = rgb('#3c4348')
export const FRAME = rgb('#22272b')
export const MIRROR = rgb('#b9bec4')
export const WHITE = [1.05, 1.05, 1.02]
/** Small white names. With more light the glow around them hides the letters. */
export const NAME = [0.8, 0.8, 0.79]
export const STRIP = [2.4, 2.4, 2.3]
export const RED = [1.3, 0.03, 0.02]

/** One of the narrow houses, with its two sides and the back of its parapet. `gap` is { from, to, top }, the place of an entrance. */
export function shell(ctx, wall, s0, s1, { colour, surface, seams, top, out, low, far, inner = 0.5, gap }) {
  ctx.plaster.surface = surfaceValue(surface, 0.4)
  // Below the end of a gap the entrance has its own wall.
  const foot = (s) => (gap && s > gap.from - 0.01 && s < gap.to - 0.01 ? gap.top : low)
  const cuts = [s0, ...(gap ? [gap.from, gap.to].filter((s) => s > s0 && s < s1) : []), s1]
  cuts.slice(1).forEach((s, i) => face(ctx.plaster, wall, cuts[i], s, foot(cuts[i]), top, colour, out))
  for (const [s, sign] of [[s0, -1], [s1, 1]]) {
    const y = foot(s - sign * 0.02)
    const side = (at, d0, d1) => ctx.plaster.poly([wall.at(at, y, d0), wall.at(at, y, d1), wall.at(at, top, d1), wall.at(at, top, d0)], [wall.r[0] * sign, 0, wall.r[1] * sign], colour)
    // At a corner the part behind the front lies in the plane of the next wall.
    side(s - sign * 0.01, -inner, 0)
    if (out > 0) side(s, 0, out)
  }
  // The thickness of the wall beside an entrance.
  if (gap && out > 0) for (const [s, sign] of [[gap.from, 1], [gap.to, -1]]) if (s > s0 && s < s1) ctx.plaster.poly([wall.at(s, low, 0), wall.at(s, low, out), wall.at(s, gap.top, out), wall.at(s, gap.top, 0)], [wall.r[0] * sign, 0, wall.r[1] * sign], colour)
  face(ctx.plaster, { ...wall, n: wall.n.map((v) => -v) }, s0, s1, ROOF - 0.5, top, colour, -0.5)
  ctx.plaster.surface = 0
  ctx.metal.box(wall, s0 - 0.03, s1 + 0.03, top, top + 0.09, -0.55, out + 0.06, FRAME)
  ctx.snow.poly([[s0, -0.5], [s1, -0.5], [s1, out], [s0, out]].map(([s, d]) => wall.at(s, top + 0.1, d)), [0, 1, 0], SNOW)
  if (seams && !far) for (let s = s0 + 0.494; s < s1 - 0.1; s += 0.5) ctx.plaster.box(wall, s, s + 0.03, foot(s), top, out, out + 0.035, colour)
}

/** Window with a dark frame. Wide windows have a bar in the middle. */
export function framed(ctx, wall, [a, b, y0, y1], { seed, level, out, far }) {
  // In front of the seams of the wall.
  pane(ctx, wall, a, b, y0, y1, seed, level, out + 0.045)
  if (far) return
  for (const [p, q, u, v] of [[a - 0.07, a, y0, y1], [b, b + 0.07, y0, y1], [a - 0.07, b + 0.07, y0 - 0.07, y0], [a - 0.07, b + 0.07, y1, y1 + 0.07]]) ctx.metal.box(wall, p, q, u, v, out, out + 0.1, FRAME)
  const m = (a + b) / 2
  if (b - a > 1.5) ctx.metal.box(wall, m - 0.03, m + 0.03, y0, y1, out, out + 0.08, FRAME)
}
