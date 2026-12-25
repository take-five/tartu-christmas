import { rgb } from '../../geo/MeshBuilder.js'
import { face, roomLights, joined } from '../parts/building.js'
import { glass } from '../parts/frames.js'
import { FIRST, PITCH, PORTAL, STOREY, WIDE, ZERO, isWindow } from './plan.js'

export const RUST = rgb('#d8894a')
const DEEP = rgb('#a8622f')
const PLATE = rgb('#eba055')
const STEEL = rgb('#23262b')
export const CAP = rgb('#2f3032')
const SILL = rgb('#565a60')
const HOLE = 0.26

/** Neighbouring places with the same kind of filling, as [is a window, first, end]. */
function runs(list) {
  const out = []
  list.forEach((kind, i) => (i && list[i - 1] === kind ? out.at(-1)[2]++ : out.push([kind, i, i + 1])))
  return out
}

/** One storey of steel posts with windows behind them. Blades of steel shade the windows to the south and the west. */
function storeyOf({ ctx, near, random }, block, { side, wall, a, b }, k) {
  const y = ZERO + k * STOREY
  const [low, high, top] = [y + 0.2, y + 3.02, y + STOREY]
  const places = []
  const count = Math.round((wall.length - 2 * FIRST) / PITCH) + 1
  const pitch = count > 1 ? (wall.length - 2 * FIRST) / (count - 1) : 0
  for (let i = 0; i < count; i++) {
    const s = count > 1 ? FIRST + i * pitch : wall.length / 2
    if (s - WIDE / 2 > a + 0.1 && s + WIDE / 2 < b - 0.1) places.push([s, i])
  }
  const kinds = places.map(([, i]) => isWindow(block, side, k, i, count))
  const [l, r] = [(i) => places[i][0] - WIDE / 2, (i) => places[i][0] + WIDE / 2]
  // Near and far draw the same rooms.
  const rooms = runs(kinds).flatMap(([kind, from, to]) => (kind ? joined(roomLights(to - from, { random, lit: block.name === 'head' && k < 2 ? 0.8 : 0.3, levels: [0.4, 0.95], run: 4, behind: 'office' })).map(([room, p, q]) => [room, from + p, from + q]) : []))
  if (!near) {
    face(ctx.plaster, wall, a, b, y, top, RUST)
    for (const [room, p, q] of rooms) {
      glass(ctx, wall, l(p), r(q - 1), low, high, room.seed, room.level, 0.02)
      for (let i = p + 1; i < q; i++) face(ctx.plaster, wall, r(i - 1), l(i), low, high, RUST, 0.05)
    }
    return
  }
  face(ctx.plaster, wall, a, b, y, low, RUST)
  face(ctx.plaster, wall, a, b, high, top, RUST)
  const n = places.length
  const edges = [a, ...places.flatMap((_, i) => [l(i), r(i)]), b]
  for (let i = 0; i <= n; i++) face(ctx.plaster, wall, edges[2 * i], edges[2 * i + 1], low, high, RUST)
  if (!n) return
  const [from, to] = [l(0), r(n - 1)]
  ctx.plaster.poly([wall.at(from, high), wall.at(to, high), wall.at(to, high, -HOLE), wall.at(from, high, -HOLE)], [0, -1, 0], DEEP)
  ctx.metal.poly([wall.at(from, low), wall.at(to, low), wall.at(to, low + 0.12, -HOLE), wall.at(from, low + 0.12, -HOLE)], [0, 1, 0], SILL)
  places.forEach((_, i) => {
    for (const [s, way] of [[l(i), 1], [r(i), -1]]) ctx.plaster.poly([wall.at(s, low), wall.at(s, high), wall.at(s, high, -HOLE), wall.at(s, low, -HOLE)], [wall.r[0] * way, 0, wall.r[1] * way], DEEP)
  })
  for (const [room, p, q] of rooms) glass(ctx, wall, l(p), r(q - 1), low, high, room.seed, room.level, -HOLE)
  const shaded = side === 'front' || side === 'left'
  for (const [kind, p, q] of runs(kinds)) {
    if (!kind) face(ctx.plaster, wall, l(p), r(q - 1), low, high, PLATE, -0.12)
    else {
      const [u, v] = [l(p), r(q - 1)]
      const inPortal = side === 'front' && k < 2 && block.name === 'head'
      for (const h of [1.7, 2.35]) {
        ctx.metal.box(wall, u, v, y + h, y + h + 0.06, -HOLE, -HOLE + 0.05, STEEL)
        if (!shaded) continue
        const stops = inPortal ? [[u, PORTAL.u[0] - block.u[0] - 0.1], [PORTAL.u[1] - block.u[0] + 0.1, v]] : [[u, v]]
        for (const [m, o] of stops) ctx.metal.box(wall, m - 0.06, o + 0.06, y + h + 0.06, y + h + 0.1, 0.01, 0.36, STEEL, { back: true })
      }
    }
  }
}

/** A visible part of a wall with all its storeys. */
export function facade(c, block, part) {
  const { ctx, near } = c
  const { wall, a, b, y0, y1 } = part
  for (let k = 0; k < block.storeys; k++) {
    const [low, high] = [ZERO + k * STOREY, ZERO + (k + 1) * STOREY]
    if (low >= y0 - 0.05 && high <= y1 + 0.05) {
      storeyOf(c, block, part, k)
      if (near) ctx.plaster.box(wall, a, b, low + 0.02, low + 0.16, 0, 0.1, RUST)
    } else if (high > y0 && low < y1) face(ctx.plaster, wall, a, b, Math.max(low, y0), Math.min(high, y1), RUST)
  }
  const top = ZERO + block.storeys * STOREY
  if (y1 > top) face(ctx.plaster, wall, a, b, Math.max(y0, top), y1, RUST)
  if (y0 < ZERO) face(ctx.plaster, wall, a, b, y0, Math.min(y1, ZERO), DEEP)
}
