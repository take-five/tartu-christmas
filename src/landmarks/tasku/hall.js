import { rgb } from '../../geo/MeshBuilder.js'
import { wallOf } from '../../city/facade.js'
import { curtain, face, pane, plainSeed } from '../parts/building.js'
import { pole, shine } from './parts.js'
import { ENTRANCE, HALL_EDGES } from './plan.js'

// The high hall behind the bent glass. It is a real room, because flat stairs on the glass looked like braces.
// The old evening photo shows open galleries with warm ceilings and an escalator near the bend.
const [DEPTH, GALLERY] = [6.4, 3.4]
const CEILING = [0.5, 0.4, 0.22]
const LOWER_CEILING = [0.34, 0.26, 0.13]
const FLOOR = [0.2, 0.17, 0.12]
const EDGE = [0.4, 0.34, 0.22]
const COLUMN = [0.3, 0.26, 0.17]
const END = [0.2, 0.16, 0.09]
const STEPS = [0.1, 0.1, 0.11]
const SIDE = [0.17, 0.18, 0.19]
const RAIL = [0.05, 0.05, 0.06]
const LAMP = [2.4, 2, 1.3]
export const SKY = [0.018, 0.042, 0.105]
export const MULLION = rgb('#5f7796')

/** Corners of the hall at a distance behind the glass. */
function line(ring, depth) {
  const walls = HALL_EDGES.map((i) => wallOf(ring, i))
  return [...walls, null].map((wall, k) => {
    const [a, b] = [walls[k - 1] ?? wall, wall ?? walls[k - 1]]
    const p = ring[(ENTRANCE + k) % ring.length]
    const turn = 1 + a.n[0] * b.n[0] + a.n[1] * b.n[1]
    return [0, 1].map((c) => p[c] - ((a.n[c] + b.n[c]) * depth) / turn)
  })
}

/** `floors` are the heights of the galleries, from the floor of the hall to its ceiling. */
export function hall(ctx, ring, { base, floors, random, far }) {
  const [glass, front, back] = [0, GALLERY, DEPTH].map((d) => line(ring, d))
  const [bottom, top] = [floors[0], floors.at(-1)]
  const strip = (a, b, k, y, up, colour) => ctx.glow.poly([a[k], a[k + 1], b[k + 1], b[k]].map(([x, z]) => [x, base + y, z]), [0, up, 0], shine(colour, far))

  HALL_EDGES.forEach((edge, k) => {
    const wall = wallOf(ring, edge)
    const rear = wallOf([back[k], back[k + 1]], 0)
    strip(glass, back, k, bottom + 0.05, 1, FLOOR)
    strip(glass, back, k, top - 0.05, -1, CEILING)
    const bays = Math.max(1, Math.round(rear.length / 2.6))
    floors.slice(0, -1).forEach((y, f) => {
      for (let b = 0; b < bays; b++) pane(ctx, rear, (rear.length * b) / bays, (rear.length * (b + 1)) / bays, base + y, base + floors[f + 1], plainSeed(random, true), random.range(0.6, 0.95))
      if (!f) return
      const lip = wallOf([front[k], front[k + 1]], 0)
      strip(front, back, k, y, 1, FLOOR)
      strip(front, back, k, y - 0.4, -1, LOWER_CEILING)
      face(ctx.glow, lip, 0, lip.length, base + y - 0.4, base + y, shine(EDGE, far))
      if (far) return
      ctx.metal.box(lip, 0, lip.length, base + y + 1, base + y + 1.05, -0.05, 0.01, MULLION, { back: true })
      ctx.pane.poly([lip.at(0, base + y), lip.at(lip.length, base + y), lip.at(lip.length, base + y + 1), lip.at(0, base + y + 1)], [lip.n[0], 0, lip.n[1]], [1, 1, 1])
    })
    grid(wall)
    if (far) return
    for (let s = 1.4; s < wall.length; s += 2.8) ctx.glow.box(wall, s - 0.4, s + 0.4, base + top - 0.12, base + top - 0.06, -2.2, -2.05, LAMP, { back: true })
  })
  // Columns stand at the edge of the galleries.
  for (const k of [0, 1, 4, 7, 9, 10]) {
    const [x, z] = line(ring, GALLERY + 0.3)[k]
    pole(ctx.glow, [x, base + bottom, z], base + top, 0.24, shine(COLUMN, far), far ? 4 : 10)
  }
  for (const k of [0, HALL_EDGES.length]) {
    const end = wallOf(k ? [back[k], glass[k]] : [glass[0], back[0]], 0)
    ctx.glow.poly([end.at(0, base + bottom), end.at(end.length, base + bottom), end.at(end.length, base + top), end.at(0, base + top)], [-end.n[0], 0, -end.n[1]], shine(END, far))
  }
  if (far) return
  // One pair of escalators at the bend towards Riia street, and one above the entrance.
  const long = wallOf(ring, HALL_EDGES.at(-1))
  escalator(ctx, long, { s0: 10.6, s1: 2.4, y0: floors[0], y1: floors[1], d: -1.9, base })
  escalator(ctx, long, { s0: 2.4, s1: 10.6, y0: floors[1], y1: floors[2], d: -2.2, base })
  escalator(ctx, wallOf(ring, ENTRANCE), { s0: 1.2, s1: 9, y0: floors[0], y1: floors[1], d: -2, base })

  /** Clear glass with thin bars, and an opaque blue pane at each floor. */
  function grid(wall) {
    const L = wall.length
    const n = [wall.n[0], 0, wall.n[1]]
    ctx.pane.poly([wall.at(0, base + bottom), wall.at(L, base + bottom), wall.at(L, base + top), wall.at(0, base + top)], n, [1, 1, 1])
    for (const y of floors.slice(1, -1)) face(ctx.glow, wall, 0, L, base + y - 0.75, base + y + 0.1, shine(SKY, far), 0.01)
    if (far) return
    const bays = Math.max(1, Math.round(L / 1.4))
    for (let k = 0; k <= bays; k++) ctx.metal.box(wall, (L * k) / bays - 0.03, (L * k) / bays + 0.03, base + bottom, base + top, -0.01, 0.08, MULLION, { back: true })
    for (let y = bottom; y < top; y += (top - bottom) / 6) ctx.metal.box(wall, 0, L, base + y - 0.03, base + y + 0.03, -0.01, 0.06, MULLION, { back: true })
  }
}

/** Escalator that goes up from `s0` to `s1` along a wall, `d` metres in front of it. */
function escalator(ctx, wall, { s0, s1, y0, y1, d, base }) {
  const [half, thick, side] = [0.55, 0.75, 0.95]
  const way = Math.sign(s1 - s0)
  const slope = Math.hypot(s1 - s0, y1 - y0)
  // The parts at both ends are level.
  const path = [[s0 - way * 1.2, y0 + 0.12], [s0, y0 + 0.12], [s1, y1 + 0.05], [s1 + way * 1.2, y1 + 0.05]]
  const quad = (points, normal, colour, builder = ctx.glow) => builder.poly(points.map(([s, y, e]) => wall.at(s, base + y, d + e)), normal, colour)
  const n = [wall.n[0], 0, wall.n[1]]
  for (let k = 1; k < path.length; k++) {
    const [[a, p], [b, q]] = [path[k - 1], path[k]]
    const tilt = k === 2 ? [(-way * wall.r[0] * (y1 - y0)) / slope, Math.abs(s1 - s0) / slope, (-way * wall.r[1] * (y1 - y0)) / slope] : [0, 1, 0]
    quad([[a, p, -half], [b, q, -half], [b, q, half], [a, p, half]], tilt, STEPS)
    quad([[a, p - thick, -half], [b, q - thick, -half], [b, q - thick, half], [a, p - thick, half]], tilt.map((v) => -v), [0.12, 0.11, 0.09])
    for (const e of [-half, half]) {
      for (const sign of [1, -1]) {
        quad([[a, p - thick, e], [b, q - thick, e], [b, q + 0.1, e], [a, p + 0.1, e]], n.map((v) => v * sign), SIDE)
        quad([[a, p + side - 0.09, e], [b, q + side - 0.09, e], [b, q + side, e], [a, p + side, e]], n.map((v) => v * sign), RAIL)
      }
      quad([[a, p + 0.1, e], [b, q + 0.1, e], [b, q + side - 0.09, e], [a, p + side - 0.09, e]], n, [1, 1, 1], ctx.pane)
    }
  }
}

/** Glass front with a closed blue pane in each floor, for the walls that have offices behind them. */
export const blueGlass = (ctx, wall, options) => curtain(ctx, wall, { spandrel: 0.3, bay: 1.4, colour: MULLION, sky: SKY, shelves: false, ...options })
