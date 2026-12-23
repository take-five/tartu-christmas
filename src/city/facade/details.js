import { rgb } from '../../geo/MeshBuilder.js'
import { bar } from './windows.js'

const DARK = rgb('#191a1b')
const GRATE = rgb('#3a3b3c')

/** Rainwater pipe with a funnel, brackets and a bent foot. */
export function downpipe(ctx, wall, s, y0, y1, colour) {
  const { r, n, at } = wall
  const [k, d] = [0.055, 0.12]
  const tube = (y, top, reach) => {
    for (let i = 0; i < 5; i++) {
      const [a, b, m] = [i, i + 1, i + 0.5].map((v) => (v / 5) * Math.PI)
      const p = (q, h, out) => at(s + Math.cos(q) * k, h, out + Math.sin(q) * k)
      ctx.paint.poly([p(a, y, reach), p(b, y, reach), p(b, top, d), p(a, top, d)], [r[0] * Math.cos(m) + n[0] * Math.sin(m), 0, r[1] * Math.cos(m) + n[1] * Math.sin(m)], colour)
    }
  }
  tube(y0 + 0.28, y1 - 0.25, d)
  tube(y0 + 0.06, y0 + 0.28, d + 0.16)
  ctx.paint.box(wall, s - 0.11, s + 0.11, y1 - 0.25, y1, 0, 0.24, colour)
  for (let y = y0 + 1.1; y < y1 - 0.6; y += 2.1) ctx.paint.box(wall, s - 0.075, s + 0.075, y, y + 0.05, 0, d + 0.075, colour)
}

/** A small cellar window with bars, or an air vent, in the plinth. */
export function cellarWindow(ctx, wall, s, y, w, h, d) {
  ctx.paint.box(wall, s - w / 2, s + w / 2, y, y + h, 0, d + 0.012, DARK)
  const bars = Math.max(2, Math.round(w / 0.12))
  for (let k = 0; k <= bars; k++) bar(ctx.paint, wall, s - w / 2 + (k / bars) * w - 0.01, s - w / 2 + (k / bars) * w + 0.01, y, y + h, d, d + 0.03, GRATE)
}

/** Large stones at both ends of a wall. */
export function quoins(ctx, wall, y0, y1, colour, { left = true, right = true } = {}) {
  for (let y = y0, k = 0; y < y1 - 0.2; y += 0.42, k++) {
    const w = k % 2 ? 0.34 : 0.52
    // The right end for a viewer is the start of the wall.
    for (const [s0, s1] of [...(right ? [[0, w]] : []), ...(left ? [[wall.length - w, wall.length]] : [])]) ctx.plaster.box(wall, s0, s1, y + 0.02, Math.min(y1, y + 0.4), 0, 0.045, colour)
  }
}

/** Boards that cover the corners of a timber house. */
export function cornerBoards(ctx, wall, y0, y1, colour) {
  for (const [s0, s1] of [[0, 0.16], [wall.length - 0.16, wall.length]]) bar(ctx.paint, wall, s0, s1, y0, y1, 0, 0.035, colour)
}

// Many mouldings are 20 cm deep, and the blocks need a plane of their own.
const DENTIL = 0.22

/** A row of small blocks below the eaves. */
export function dentils(ctx, wall, y, colour) {
  const count = Math.floor(wall.length / 0.42)
  for (let k = 0; k < count; k++) {
    const s = ((k + 0.5) / count) * wall.length
    // The cornice hides the upper side.
    const [a, b, low, at] = [s - 0.09, s + 0.09, y - 0.2, wall.at]
    ctx.plaster.poly([at(a, low, DENTIL), at(b, low, DENTIL), at(b, y, DENTIL), at(a, y, DENTIL)], [wall.n[0], 0, wall.n[1]], colour)
    ctx.plaster.poly([at(a, low, 0), at(b, low, 0), at(b, low, DENTIL), at(a, low, DENTIL)], [0, -1, 0], colour)
    for (const [e, side] of [[a, -1], [b, 1]]) ctx.plaster.poly([at(e, low, 0), at(e, low, DENTIL), at(e, y, DENTIL), at(e, y, 0)], [wall.r[0] * side, 0, wall.r[1] * side], colour)
  }
}
