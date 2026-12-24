import { faceNormal } from '../../city/building.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { SNOW, bars, inset, plain } from '../masonry.js'
import { plainSeed } from '../parts/building.js'
import { disc } from '../parts/shapes.js'

// Boards, windows and carved wood that all blocks of the station share. `c` has the builders and says whether the place is near.

export const BOARDS = rgb('#a2925f')
export const TRIM = rgb('#d8d2bd')
export const SHADE = rgb('#a9a48f')
/** Boards below a wide roof edge that little light reaches. */
export const UNDER = rgb('#6f6c5e')
export const LEDGE = rgb('#6d6f72')
export const PLINTH = rgb('#b9b8b2')
export const TIN = rgb('#8d9298')
export const DOOR = rgb('#a87440')
export const CHIMNEY = rgb('#a4573f')

export function boards({ ctx }, wall, s0, s1, y0, y1, d = 0) {
  ctx.plaster.surface = surfaceValue(SURFACE.boards, 0.3)
  plain(ctx.plaster, wall, s0, s1, y0, y1, BOARDS, d)
  ctx.plaster.surface = 0
}

/** White window in a wide frame with a small roof above it. A `hall` has no curtains and no book shelves. */
export function light(c, wall, s, y, w, h, { columns = 2, rows = 3, share = 0.5, level = [0.4, 0.8], hall = false } = {}) {
  const { ctx, near, random } = c
  const seed = hall ? plainSeed(random, false) : random()
  const on = random() < share ? random.range(...level) : 0.015
  plain(ctx.paint, wall, s - w / 2 - 0.2, s + w / 2 + 0.2, y - 0.1, y + h + 0.22, TRIM, 0.05)
  const o = { s, y, w, h }
  inset(ctx, wall, o, { light: on, lift: 0.07, seed, near })
  if (!near) return
  bars(ctx, { ...wall, at: (a, b, e = 0) => wall.at(a, b, e + 0.03) }, o, TRIM, columns, rows, 0.07)
  ctx.paint.box(wall, s - w / 2 - 0.32, s + w / 2 + 0.32, y + h + 0.2, y + h + 0.34, 0, 0.24, TRIM, { topColour: SNOW })
  ctx.paint.box(wall, s - w / 2 - 0.26, s + w / 2 + 0.26, y - 0.16, y - 0.06, 0, 0.18, TRIM, { topColour: SNOW })
}

export function door({ ctx, near }, wall, s, w, h, y = 0) {
  plain(ctx.paint, wall, s - w / 2, s + w / 2, y, y + h, DOOR, 0.05)
  plain(ctx.glow, wall, s - w / 2 + 0.14, s + w / 2 - 0.14, y + h * 0.42, y + h - 0.14, [0.42, 0.29, 0.15], 0.06)
  if (!near) return
  for (const k of [-1, 0, 1]) ctx.paint.box(wall, s + k * (w / 2 - 0.06) - 0.06, s + k * (w / 2 - 0.06) + 0.06, y, y + h, 0, 0.13, DOOR)
  for (const v of [0.42, 0.6, 0.76, 1]) ctx.paint.box(wall, s - w / 2, s + w / 2, y + h * v - 0.05, y + h * v + 0.05, 0, 0.11, DOOR)
}

/** Pale panels below the windows, with a grey ledge above them, and the plinth down to the ground. `gap` is the width of a door in the middle. */
export function dado(c, wall, s0, s1, gap = 0) {
  const { ctx, near, low } = c
  if (gap) {
    const middle = (s0 + s1) / 2
    dado(c, wall, s0, middle - gap / 2)
    dado(c, wall, middle + gap / 2, s1)
    return
  }
  plain(ctx.paint, wall, s0, s1, low, 0.02, PLINTH, 0.06)
  ctx.plaster.surface = surfaceValue(SURFACE.uprightBoards, 0.2)
  plain(ctx.plaster, wall, s0, s1, 0.02, 0.72, TRIM, 0.05)
  ctx.plaster.surface = 0
  if (near) ctx.paint.box(wall, s0, s1, 0.72, 0.84, 0, 0.16, LEDGE)
}

/** Eaves board with a row of teeth, as carpenters made them. */
export function lace({ ctx, near }, wall, s0, s1, y, d) {
  plain(ctx.paint, wall, s0, s1, y - 0.12, y + 0.1, TRIM, d)
  if (!near) return
  const n = Math.round((s1 - s0) / 0.3)
  const w = (s1 - s0) / n
  for (let k = 0; k < n; k++) ctx.paint.poly([wall.at(s0 + k * w, y - 0.12, d), wall.at(s0 + (k + 1) * w, y - 0.12, d), wall.at(s0 + (k + 0.5) * w, y - 0.32, d)], [wall.n[0], 0, wall.n[1]], TRIM)
}

/** Sloping sheet with boards below it, because people look up at it. */
export function cover({ ctx }, points, colour = TIN, below = SHADE) {
  const n = faceNormal(points)
  const up = n[1] < 0 ? n.map((v) => -v) : n
  ctx.roof.poly(points, up, colour)
  ctx.paint.poly(points.map(([x, y, z]) => [x, y - 0.1, z]), up.map((v) => -v), below)
}

/** Two sheets with a ridge that runs away from the wall. */
export function saddle(c, wall, s, half, y, rise, d0, d1, colour, below) {
  for (const k of [-1, 1]) cover(c, [wall.at(s + k * half, y, d1), wall.at(s, y + rise, d1), wall.at(s, y + rise, d0), wall.at(s + k * half, y, d0)], colour, below)
}

export function chimney({ ctx }, frame, s, d, y0, y1, half = 0.4) {
  ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.4)
  ctx.plaster.box(frame, s - half, s + half, y0, y1, d - half, d + half, CHIMNEY, { back: true })
  ctx.plaster.surface = 0
  ctx.snow.box(frame, s - half - 0.08, s + half + 0.08, y1 - 0.15, y1 + 0.06, d - half - 0.08, d + half + 0.08, CHIMNEY, { back: true, topColour: SNOW })
}

/** Curved wooden support below the eaves. */
export function bracket({ ctx }, wall, s, y, depth, height = 0.75) {
  for (const k of [-1, 1]) ctx.paint.poly([wall.at(s + k * 0.05, y, 0.02), wall.at(s + k * 0.05, y, depth * 0.85), wall.at(s + k * 0.05, y - height * 0.35, depth * 0.45), wall.at(s + k * 0.05, y - height, 0.02)], [wall.r[0] * k, 0, wall.r[1] * k], TRIM)
}

/** Boards along both slopes of a gable, and an arch with a post between them. */
export function carved({ ctx, near }, wall, s, half, y, rise) {
  const out = [wall.n[0], 0, wall.n[1]]
  for (const k of [-1, 1]) ctx.paint.poly([wall.at(s + k * half, y - 0.24, 0.06), wall.at(s + k * half, y + 0.05, 0.06), wall.at(s, y + rise + 0.05, 0.06), wall.at(s, y + rise - 0.28, 0.06)], out, TRIM)
  if (!near) return
  ctx.paint.box(wall, s - 0.06, s + 0.06, y + rise * 0.35, y + rise, -0.04, 0.05, TRIM, { back: true })
  ctx.paint.box(wall, s - half * 0.5, s + half * 0.5, y + rise * 0.36, y + rise * 0.45, -0.03, 0.04, TRIM, { back: true })
  for (const k of [-1, 1]) {
    disc(ctx.paint, wall, { s: s + k * half * 0.13, y: y + rise * 0.63, r: rise * 0.15, inner: rise * 0.09, d: 0.03, colour: TRIM, parts: 12 })
    disc(ctx.paint, wall, { s: s + k * half * 0.3, y: y + rise * 0.54, r: rise * 0.1, inner: rise * 0.05, d: 0.03, colour: TRIM, parts: 10 })
  }
}

/** Carved panel in a frame: two scrolls that stand back to back. It is seen from both sides. */
export function scrolls({ ctx }, wall, s0, s1, y0, y1) {
  const [middle, r] = [(s0 + s1) / 2, (y1 - y0) / 4]
  const behind = { at: (s, y, d) => wall.at(s, y, -d), n: [-wall.n[0], -wall.n[1]] }
  for (const face of [wall, behind]) {
    for (const k of [-1, 1]) for (const y of [y0 + r, y1 - r]) for (const [e, a] of [[0.04 + r, 90], [(s1 - s0) / 2 - r, -90]]) {
      const from = k > 0 ? a : a + 180
      disc(ctx.paint, face, { s: middle + k * e, y, r: r * 1.12, inner: r * 0.55, from, to: from + 180, d: 0.02, colour: TRIM, parts: 12 })
    }
    plain(ctx.paint, face, s0, s1, (y0 + y1) / 2 - 0.03, (y0 + y1) / 2 + 0.03, TRIM, 0.03)
  }
}
