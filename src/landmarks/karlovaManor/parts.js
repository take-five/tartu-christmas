import { SNOW } from '../../city/building.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { windowWall } from '../parts/windowWall.js'

export const PINK = rgb('#e8b8a3')
export const WHITE = rgb('#ddd8cc')
export const OCHRE = rgb('#d3aa72')
export const PLASTER = rgb('#c9b48c')
export const BARE = rgb('#a08c6c')
export const STONE = rgb('#8d887c')
export const BRICK = rgb('#93583f')
export const TIN = rgb('#7f8f9b')
export const BOARDS = rgb('#6a6252')
export const DARK = rgb('#1d1a17')
export const FRAME = rgb('#e2dfd4')
export const WORN = surfaceValue(SURFACE.peeling, 0.55)

/** A wall of the old house, where the plaster falls off, or of the pink house. */
export function wallWith(c, w, area, openings, colour, panes = 'six') {
  const { ctx, far, random } = c
  const pink = colour === PINK
  if (!pink) ctx.plaster.surface = WORN
  windowWall(pink ? { ...ctx, plaster: ctx.paint } : ctx, w.raw, area, openings, colour, { far, random, frame: FRAME, panes, lit: 0.4 })
  ctx.plaster.surface = 0
}

export const grid = (axes, [y, h], width) => axes.map((x) => ({ x, w: width, y, h }))

/** The same wall, `out` metres further out. */
export const ahead = (w, out) => ({ ...w, raw: { ...w.raw, at: (s, y, d = 0) => w.raw.at(s, y, d + out) }, at: (s, y, d = 0) => w.at(s, y, d + out) })

/** White blocks on a wall, with gaps between them. `d0` and `d1` are the back and the front. */
export function battlements({ ctx }, w, s0, s1, y, { d0 = -0.5, d1 = 0.1, height = 0.75, block = 0.62, gap = 0.42, colour = WHITE } = {}) {
  ctx.paint.box(w, s0 - 0.1, s1 + 0.1, y - 0.18, y, d0 - 0.06, d1 + 0.06, colour, { back: true, topColour: SNOW })
  const count = Math.max(2, Math.round((s1 - s0 + gap) / (block + gap)))
  const step = (s1 - s0 - block) / (count - 1)
  for (let i = 0; i < count; i++) ctx.paint.box(w, s0 + i * step, s0 + i * step + block, y, y + height, d0, d1, colour, { back: true, bottom: false, topColour: SNOW })
}

/** A row of small round arches below a white band, as they go around the pink house. */
export function archFrieze({ ctx, near }, w, s0, s1, y) {
  ctx.paint.box(w, s0, s1, y - 0.45, y, 0, 0.12, WHITE)
  ctx.metal.box(w, s0, s1, y - 0.02, y + 0.1, 0, 0.34, WHITE, { topColour: SNOW })
  if (!near) return
  const count = Math.round((s1 - s0) / 0.66)
  const step = (s1 - s0) / count
  const n = [w.n[0], 0, w.n[1]]
  const r = step / 2 - 0.05
  const [top, foot] = [y - 0.45, y - 0.98]
  for (let i = 0; i < count; i++) {
    // The plaster between two arches, from the middle of one arch to the middle of the next.
    const m = s0 + (i + 0.5) * step
    for (const k of [-1, 1]) {
      const curve = [0, 30, 60, 90].map((a) => [m + k * Math.cos((a * Math.PI) / 180) * r, foot + 0.08 + Math.sin((a * Math.PI) / 180) * r])
      const edge = m + (k * step) / 2
      for (let j = 1; j < curve.length; j++) ctx.paint.poly([w.at(...curve[j - 1], 0.07), w.at(...curve[j], 0.07), w.at(curve[j][0], top, 0.07), w.at(j === 1 ? edge : curve[j - 1][0], top, 0.07)], n, WHITE)
      ctx.paint.poly([w.at(...curve[0], 0.07), w.at(edge, foot - 0.02, 0.07), w.at(edge, top, 0.07)], n, WHITE)
    }
  }
}

export function chimney({ ctx, near }, wall, [u, v], y0, y1) {
  const w = wall([u - 0.42, v - 0.42], [u + 0.42, v - 0.42])
  ctx.paint.box(w, 0, 0.84, y0, y1, -0.84, 0, WHITE, { back: true, topColour: SNOW })
  if (near) ctx.paint.box(w, -0.08, 0.92, y1 - 0.4, y1 - 0.22, -0.92, 0.08, WHITE, { back: true })
}

/** A small square tower with narrow arches, on a corner of the gable. */
export function turret(c, wall, [u, v], y0, foot, top, half = 0.6) {
  const { ctx, near } = c
  for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
    const w = wall([u + p[0] * half, v + p[1] * half], [u + q[0] * half, v + q[1] * half])
    const L = half * 2
    ctx.paint.box(w, -0.06, L + 0.06, y0, foot, -0.2, 0.06, WHITE, { topColour: SNOW })
    ctx.paint.poly([w.at(0, foot), w.at(L, foot), w.at(L, top), w.at(0, top)], [w.n[0], 0, w.n[1]], PINK)
    ctx.paint.box(w, -0.1, L + 0.1, top, top + 0.22, -0.2, 0.1, WHITE)
    for (const s of [-0.1, L / 2 - 0.17, L - 0.24]) ctx.paint.box(w, s, s + 0.34, top + 0.22, top + 0.7, -0.22, 0.1, WHITE, { back: true, bottom: false, topColour: SNOW })
    if (!near) continue
    for (const s of [L * 0.29, L * 0.71]) ctx.paint.poly([[-0.14, 0.3], [0.14, 0.3], [0.14, 1.35], [0.1, 1.45], [0, 1.5], [-0.1, 1.45], [-0.14, 1.35]].map(([a, h]) => w.at(s + a, foot + (h * (top - foot)) / 1.9, 0.02)), [w.n[0], 0, w.n[1]], DARK)
  }
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => wall([u + a * half, v + b * half], [u + a * half + 1, v + b * half]).at(0, top + 0.2))
  ctx.snow.poly(ring, [0, 1, 0], SNOW)
}
