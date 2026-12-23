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

/** One of the narrow houses, with its two sides and the back of its parapet. */
export function shell(ctx, wall, s0, s1, { colour, surface, seams, top, out, low, far, inner = 0.5 }) {
  ctx.plaster.surface = surfaceValue(surface, 0.4)
  face(ctx.plaster, wall, s0, s1, low, top, colour, out)
  for (const [s, sign] of [[s0, -1], [s1, 1]]) {
    const side = (at, d0, d1) => ctx.plaster.poly([wall.at(at, low, d0), wall.at(at, low, d1), wall.at(at, top, d1), wall.at(at, top, d0)], [wall.r[0] * sign, 0, wall.r[1] * sign], colour)
    // At a corner the part behind the front lies in the plane of the next wall.
    side(s - sign * 0.01, -inner, 0)
    if (out > 0) side(s, 0, out)
  }
  face(ctx.plaster, { ...wall, n: wall.n.map((v) => -v) }, s0, s1, ROOF - 0.5, top, colour, -0.5)
  ctx.plaster.surface = 0
  ctx.metal.box(wall, s0 - 0.03, s1 + 0.03, top, top + 0.09, -0.55, out + 0.06, FRAME)
  ctx.snow.poly([[s0, -0.5], [s1, -0.5], [s1, out], [s0, out]].map(([s, d]) => wall.at(s, top + 0.1, d)), [0, 1, 0], SNOW)
  if (seams && !far) for (let s = s0 + 0.494; s < s1 - 0.1; s += 0.5) ctx.plaster.box(wall, s, s + 0.03, low, top, out, out + 0.035, colour)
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

/**
 * Lit rooms behind a glass front, as a flat picture with the lines of a deep room: walls, ceiling with lamps, floor
 * and shelves. The window shader has only the warm light of homes, and these offices and shops have white light.
 */
export function brightRooms(ctx, wall, [s0, s1, y0, y1], { d, tone, random, far, module = 3.4, goods = false }) {
  const count = Math.max(1, Math.round((s1 - s0) / module))
  const [w, h] = [(s1 - s0) / count, y1 - y0]
  const n = [wall.n[0], 0, wall.n[1]]
  for (let i = 0; i < count; i++) {
    const light = 0.82 + random() * 0.24
    // Points are shares of the width and the height of one room.
    const quad = (points, k, e = 0, colour = tone) => ctx.glow.poly(points.map(([u, v]) => wall.at(s0 + (i + u) * w, y0 + v * h, d + e)), n, colour.map((c) => c * k * light))
    if (far) quad([[0, 0], [1, 0], [1, 1], [0, 1]], 0.68)
    // The number of random values must not depend on the distance, or other windows would be lit from far away.
    const items = Array.from({ length: goods ? 18 : 3 }, () => [random(), random()])
    if (far) continue
    const [l, r, low, high] = [0.17, 0.83, 0.24, 0.72]
    quad([[l, low], [r, low], [r, high], [l, high]], 0.7)
    quad([[0, 0], [1, 0], [r, low], [l, low]], 0.38)
    quad([[0, 1], [1, 1], [r, high], [l, high]], 0.82)
    quad([[0, 0], [l, low], [l, high], [0, 1]], 0.6)
    quad([[1, 0], [r, low], [r, high], [1, 1]], 0.56)
    for (const x of [0.27, 0.62]) {
      const deep = (x + 0.055 - 0.5) * 0.7 + 0.5
      quad([[x, 0.97], [x + 0.11, 0.97], [deep + 0.03, high + 0.05], [deep - 0.03, high + 0.05]], 1.6, 0.006)
    }
    for (const [k, [a, c]] of items.entries()) {
      if (goods) {
        const [x, y] = [l + 0.015 + (k % 6) * 0.107, low + 0.02 + Math.floor(k / 6) * 0.15]
        quad([[x, y], [x + 0.09 + c * 0.015, y], [x + 0.09 + c * 0.015, y + 0.07 + a * 0.05], [x, y + 0.07 + a * 0.05]], 0.5, 0.006, [0.35 + c * 0.3, 0.3 + a * 0.22, 0.25 + 0.15 * ((c * 7) % 1)])
      } else quad([[0.08 + k * 0.3, 0.05], [0.2 + k * 0.3 + a * 0.12, 0.05], [0.2 + k * 0.3 + a * 0.12, 0.2 + c * 0.12], [0.08 + k * 0.3, 0.2 + c * 0.12]], 0.16, 0.006)
    }
  }
}
