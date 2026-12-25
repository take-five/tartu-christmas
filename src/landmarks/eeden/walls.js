import { SNOW } from '../../city/building.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { area, offset } from '../../geo/polygon.js'
import { shopSeed } from '../../city/facade/shopKinds.js'
import { face, joined, roomLights } from '../parts/building.js'
import { openFront } from '../kvartal/entrances.js'
import { glass, leftToRight as wall } from '../parts/frames.js'
import { BLOCKS, GROUND, Y } from './plan.js'
import { holes } from './pictures.js'

export const GOLD = rgb('#b3946b')
export const DARK = rgb('#3f464e')
export const BLACK = rgb('#17191c')
const PALE = rgb('#c9ccce')
export const STEEL = rgb('#3c4248')
/** Light behind the holes. */
const HOLE = [1.75, 1.35, 0.8]
const RIBS = surfaceValue(SURFACE.uprightBoards, 0.5)

export function ribbed({ ctx }, w, x0, x1, y0, y1, colour, d = 0) {
  ctx.plaster.surface = RIBS
  face(ctx.plaster, w, x0, x1, y0, y1, colour, d)
}
/** The part [x0, x1, y0, y1] of a wall with the doors and windows of the hall in it. `draw` makes the wall around them. */
export function opened({ ctx, rooms, ground, near }, w, part, draw, options) {
  openFront(ctx, w, part, draw, { rooms, ring: GROUND, ground, far: !near, colour: BLACK, ...options })
}

/** A smooth surface, for boards and doors. */
export function board({ ctx }, w, x0, x1, y0, y1, colour, d) {
  ctx.metal.box(w, x0, x1, y0, y1, 0, d, colour)
}

/** Golden panels with lit pictures of holes. */
export function golden(c, w, [x0, x1], top, figures = [], doors = []) {
  ribbed(c, w, x0, x1, Y.foot, top, GOLD)
  if (c.near) for (let y = Y.floor + 2.4; y < top - 0.5; y += 2.4) c.ctx.metal.box(w, x0, x1, y - 0.012, y + 0.012, 0, 0.01, STEEL)
  const closed = doors.map(({ x, w: width, y }) => [x - width / 2, x + width / 2, y - Y.floor])
  for (const [s, y, size] of holes({ x0, x1, top: top - Y.floor, figures, closed })) c.ctx.bulbs.add(...w.at(s, Y.floor + y, 0.02), HOLE, 0.028 + size * 0.024)
}

/**
 * Glass with frames. `rows` are the heights of the level frames, and each row is one storey of rooms with its own light.
 * `street` joins the two lowest rows, because one frame crosses the glass of the ground floor. `behind` is as in `curtain`.
 */
export function glazing(c, w, [x0, x1], rows, { bay = 1.1, lit = 0.8, levels = [0.5, 0.9], run = 5, behind = 'office', street = false } = {}) {
  const count = Math.max(1, Math.round((x1 - x0) / bay))
  const at = (k) => x0 + ((x1 - x0) * k) / count
  for (let r = street ? 2 : 1; r < rows.length; r++) {
    const foot = street && r === 2 ? rows[0] : rows[r - 1]
    const share = Array.isArray(lit) ? lit[r - 1] : lit
    const rooms = roomLights(count, { random: c.random, lit: share, levels, run, behind })
    for (const [{ seed, level }, from, to] of joined(rooms)) glass(c.ctx, w, at(from), at(to), foot, rows[r], seed, level, 0.02)
  }
  if (!c.near) return
  for (let k = 0; k <= count; k++) c.ctx.metal.box(w, at(k) - 0.035, at(k) + 0.035, rows[0], rows.at(-1), 0.02, 0.1, STEEL)
  for (const y of rows) c.ctx.metal.box(w, x0, x1, y - 0.035, y + 0.035, 0.02, 0.09, STEEL)
}

/** Glass doors in a dark frame. `y` is the top, and `kind` is the shop behind them. */
export function glassDoor(c, w, { x, w: width, y, leaves = 2, kind = 'hall' }) {
  const [a, b] = [x - width / 2, x + width / 2]
  board(c, w, a - 0.1, b + 0.1, Y.foot, y + 0.12, BLACK, 0.05)
  glass(c.ctx, w, a + 0.05, b - 0.05, Y.floor + 0.15, y, shopSeed(kind, c.random(), true), 0.85, 0.07)
  if (!c.near) return
  for (let k = 0; k < leaves; k++) {
    const q = a + (width * (k + 1)) / leaves - 0.05
    if (k < leaves - 1) c.ctx.metal.box(w, q, q + 0.1, Y.floor + 0.15, y, 0.07, 0.11, BLACK)
    c.ctx.metal.box(w, q - 0.14, q - 0.1, Y.floor + 0.9, Y.floor + 1.5, 0.07, 0.13, PALE)
  }
}

/** Door of sheet metal. */
export function metalDoor(c, w, { x, w: width, y }) {
  board(c, w, x - width / 2, x + width / 2, Y.foot, y, STEEL, 0.05)
  if (c.near) c.ctx.metal.box(w, x + width / 2 - 0.3, x + width / 2 - 0.15, Y.floor + 1, Y.floor + 1.05, 0.05, 0.11, PALE)
}

/** Roofs with snow, their edges, and the walls that have no windows or signs. */
export function blocks(c) {
  const { ctx, near } = c
  for (const { ring, top, edges, pale } of BLOCKS) {
    const colour = pale ? PALE : DARK
    const inner = area(ring) > 0 ? offset(ring, -0.3) : offset(ring.toReversed(), -0.3).toReversed()
    const at = ([x, z], y) => [x, y, z]
    const bed = top - 0.4
    ctx.snow.concave(inner.map((p) => at(p, bed)), [0, 1, 0], SNOW)
    ring.forEach((p, i) => {
      const j = (i + 1) % ring.length
      if (edges[i] === null) {
        // The snow goes on to the wall of the higher part.
        ctx.snow.poly([at(p, bed), at(ring[j], bed), at(inner[j], bed), at(inner[i], bed)], [0, 1, 0], SNOW)
        return
      }
      const w = wall(p, ring[j])
      if (edges[i] !== 'front') ribbed(c, w, 0, w.length, edges[i], top, colour)
      ctx.plaster.poly([at(inner[i], bed), at(inner[j], bed), at(inner[j], top), at(inner[i], top)], [-w.n[0], 0, -w.n[1]], colour)
      ctx.snow.poly([at(p, top), at(ring[j], top), at(inner[j], top), at(inner[i], top)], [0, 1, 0], SNOW)
      if (near) ctx.metal.box(w, 0, w.length, top - 0.14, top + 0.01, 0, 0.05, BLACK)
    })
  }
}
