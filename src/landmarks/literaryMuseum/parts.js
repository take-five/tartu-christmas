import { SNOW } from '../../city/building.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { face } from '../parts/building.js'
import { leftToRight } from '../parts/frames.js'
import { windowWall } from '../parts/windowWall.js'

export const PINK = rgb('#e2b0a9')
export const TRIM = rgb('#dcd7c8')
export const CREAM = rgb('#d3d3c6')
export const ROSE = rgb('#d2b5aa')
export const STONE = rgb('#94948b')
export const FRAME = rgb('#5b4a44')
export const DARK = rgb('#2c2f33')
export const RUST = rgb('#a4553c')

/** Smooth plaster with windows and doors. `openings` count from the left end. */
export function wall(c, w, [x0, x1, y0, y1], openings, colour, options = {}) {
  c.ctx.plaster.surface = surfaceValue(SURFACE.plaster, 0.2)
  windowWall(c.ctx, w.raw, [x0, x1, y0, y1], openings, colour, { far: !c.near, random: c.random, frame: FRAME, lit: 0.5, ...options })
}
export const plain = (c, w, y0, y1, colour, d = 0) => {
  c.ctx.plaster.surface = surfaceValue(SURFACE.plaster, 0.2)
  face(c.ctx.plaster, w, 0, w.length, y0, y1, colour, d)
}
/** A part that stands out from a wall. */
export const block = (c, w, x0, x1, y0, y1, d, colour = TRIM, snow = false) => c.ctx.plaster.box(w, x0, x1, y0, y1, 0, d, colour, snow ? { topColour: SNOW } : {})

/** A white frame around a window [x, w, y, h], with a flat or a pointed head above it and a panel below it. */
export function surround(c, w, { x, w: width, y, h }, { pointed = false, panel = true } = {}) {
  if (!c.near) return
  const [a, b, top] = [x - width / 2, x + width / 2, y + h]
  for (const [p, q] of [[a - 0.3, a], [b, b + 0.3]]) block(c, w, p, q, y, top, 0.1)
  block(c, w, a - 0.3, b + 0.3, top, top + 0.38, 0.12)
  block(c, w, a - 0.48, b + 0.48, top + 0.38, top + 0.5, 0.26, TRIM, true)
  block(c, w, a - 0.4, b + 0.4, y - 0.14, y, 0.2, TRIM, true)
  if (panel) for (const [p, q] of [[a - 0.3, a - 0.02], [b + 0.02, b + 0.3]]) block(c, w, p, q, y - 0.95, y - 0.14, 0.09)
  if (pointed) gable(c, w, [a - 0.48, b + 0.48], top + 0.5, 0.42, 0.2, TRIM)
}

/** A flat triangle with its two sloping edges, which carry snow. */
export function gable({ ctx }, w, [s0, s1], y, rise, d, colour, edge = 0.1) {
  const n = [w.n[0], 0, w.n[1]]
  const m = (s0 + s1) / 2
  ctx.plaster.poly([w.at(s0, y, d - 0.05), w.at(s1, y, d - 0.05), w.at(m, y + rise, d - 0.05)], n, colour)
  for (const s of [s0, s1]) {
    ctx.plaster.poly([w.at(s, y, d + 0.02), w.at(m, y + rise - 0.02, d + 0.02), w.at(m, y + rise - edge * 1.6, d + 0.02), w.at(s + Math.sign(m - s) * edge * 3, y, d + 0.02)], n, TRIM)
    ctx.snow.poly([w.at(s, y, 0), w.at(m, y + rise, 0), w.at(m, y + rise, d + 0.03), w.at(s, y, d + 0.03)], [w.r[0] * Math.sign(s - m) * 0.4, 0.9, w.r[1] * Math.sign(s - m) * 0.4], SNOW)
  }
}

/** Level grooves, which make plaster look like rows of stone. */
export function grooves(c, w, x0, x1, y0, y1, step = 0.36) {
  if (c.near) for (let y = y0 + step; y < y1 - 0.05; y += step) face(c.ctx.plaster, w, x0, x1, y - 0.025, y + 0.025, [0.33, 0.2, 0.19], 0.012)
}

/** A strip of blocks at a corner, or a smooth pilaster. */
export function pilaster(c, w, x0, x1, y0, y1, { blocks = false, d = 0.14 } = {}) {
  if (!c.near || !blocks) return block(c, w, x0, x1, y0, y1, c.near ? d : 0.03)
  block(c, w, x0, x1, y0, y1, d - 0.06)
  for (let y = y0; y < y1 - 0.2; y += 0.42) c.ctx.plaster.box(w, x0 - 0.03, x1 + 0.03, y + 0.04, Math.min(y + 0.38, y1), d - 0.06, d, TRIM)
}

/** Level roof with snow, and an edge around it. `heights` has the lower end of each wall, or null where nothing is seen. */
export function flatRoof(c, ring, y, heights, colour) {
  c.ctx.snow.concave(ring.map(([x, z]) => [x, y, z]), [0, 1, 0], SNOW)
  ring.forEach((p, i) => {
    if (heights[i] === null) return
    const w = leftToRight(p, ring[(i + 1) % ring.length])
    plain(c, w, heights[i], y, colour)
    if (c.near) c.ctx.metal.box(w, 0, w.length, y - 0.12, y + 0.05, 0, 0.06, DARK, { topColour: SNOW })
  })
}
