import { MALL } from '../../city/facade/shopKinds.js'
import { SNOW } from '../../city/building.js'
import { curtain, face } from '../parts/building.js'
import { BROWN, DARK, ORANGE, STEEL } from './looks.js'
import { FRAME, at, east, north, south, west } from './plan.js'

/** The four sides of a block: the wall frame, its two ends, and whether a place lies on the outer side of it. */
const SIDES = [
  { side: 'north', frame: (b) => north(b.d1), ends: ['s0', 's1'], beyond: (b, k) => [k, b.d1 + 0.3] },
  { side: 'south', frame: (b) => south(b.d0), ends: ['s0', 's1'], beyond: (b, k) => [k, b.d0 - 0.3] },
  { side: 'west', frame: (b) => west(b.s0), ends: ['d0', 'd1'], beyond: (b, k) => [b.s0 - 0.3, k] },
  { side: 'east', frame: (b) => east(b.s1), ends: ['d0', 'd1'], beyond: (b, k) => [b.s1 + 0.3, k] },
]
const covers = (b, s, d) => s > b.s0 && s < b.s1 && d > b.d0 && d < b.d1

/** The parts of the walls that nothing covers: { block, side, wall, from, to, y0, y1 }. Without a `y0` the part goes down to the ground. */
export function openWalls(blocks, all = blocks) {
  return blocks.flatMap((block) => SIDES.flatMap(({ side, frame, ends: [a, b], beyond }) => {
    const [from, to] = [block[a], block[b]]
    const cuts = [...new Set([from, to, ...all.flatMap((o) => [o[a], o[b]]).filter((v) => v > from && v < to)])].sort((p, q) => p - q)
    const parts = []
    for (const [i, end] of cuts.slice(1).entries()) {
      const neighbour = all.find((o) => o !== block && covers(o, ...beyond(block, (cuts[i] + end) / 2)))
      if (neighbour && neighbour.top >= block.top) continue
      const last = parts.at(-1)
      if (last && last.to === cuts[i] && last.y0 === neighbour?.top) last.to = end
      else parts.push({ block, side, wall: frame(block), from: cuts[i], to: end, y0: neighbour?.top, y1: block.top })
    }
    return parts
  }))
}

/** Lowest and highest ground in front of a part of a wall. */
export function groundBelow({ ground }, wall, from, to) {
  const heights = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const [x, , z] = wall.at(from + (to - from) * t, 0, 0.3)
    return ground(x, z)
  })
  return [Math.min(...heights), Math.max(...heights)]
}

/** Shop windows from the ground up to `head`. The floor goes up in steps, because the ground is not level. */
export function shopWindows(c, wall, from, to, head, { step = 9, bay = 1.8, lit = 0.8, levels = [0.55, 1], floors = 1, plinth = DARK, colour = STEEL, d = 0, behind = MALL } = {}) {
  const count = Math.max(1, Math.round((to - from) / step))
  for (let k = 0; k < count; k++) {
    const [a, b] = [from + ((to - from) * k) / count, from + ((to - from) * (k + 1)) / count]
    const [low, high] = groundBelow(c, wall, a, b)
    face(c.ctx.plaster, wall, a, b, low - 0.4, high + 0.15, plinth, d)
    curtain(c.ctx, wall, { s0: a, s1: b, y0: high + 0.15, y1: head, bay, floors, spandrel: 0, random: c.random, lit, levels, run: 5, behind, colour, far: !c.near, d })
  }
}

/** A plain wall down into the ground. */
export function toGround(c, wall, from, to, top, colour, d = 0) {
  face(c.ctx.plaster, wall, from, to, groundBelow(c, wall, from, to)[0] - 0.4, top, colour, d)
}

const PANEL = { wide: 1.25, high: 1.15 }
/** Orange panels with dark ones between them, as on the photos of 2024 and 2026. The order of the panels is a guess. */
export function panels(c, wall, from, to, y0, y1, share = 0.24) {
  const { ctx, near, random } = c
  const columns = Math.round((to - from) / PANEL.wide)
  const rows = Math.max(1, Math.round((y1 - y0) / PANEL.high))
  const cells = Array.from({ length: columns }, () => {
    const start = Math.floor(random() * rows)
    const size = random() < share * 2.4 ? 1 + Math.floor(random() * 3) : 0
    return [start, Math.min(rows, start + size)]
  })
  if (!near) return face(ctx.plaster, wall, from, to, y0, y1, ORANGE.map((v, i) => v * (1 - share * 0.7) + BROWN[i] * share * 0.7))
  const [w, h] = [(to - from) / columns, (y1 - y0) / rows]
  cells.forEach(([p, q], k) => {
    const [a, b] = [from + k * w, from + (k + 1) * w]
    for (const [r0, r1, colour] of [[0, p, ORANGE], [p, q, BROWN], [q, rows, ORANGE]]) if (r1 > r0) face(ctx.plaster, wall, a, b, y0 + r0 * h, y0 + r1 * h, colour)
  })
}

/** Snow on a flat roof, with a low edge around it. */
export function roofs({ ctx, near }, blocks, colour = DARK) {
  for (const { s0, s1, d0, d1, top } of blocks) {
    const p = (s, d, y) => { const [x, z] = at(s, d); return [x, y, z] }
    const flat = near ? top - 0.3 : top
    ctx.snow.poly([p(s0, d0, flat), p(s0, d1, flat), p(s1, d1, flat), p(s1, d0, flat)], [0, 1, 0], SNOW)
    if (!near) continue
    for (const [a, b, e, f] of [[s0, s1, d1 - 0.3, d1], [s0, s1, d0, d0 + 0.3], [s0, s0 + 0.3, d0 + 0.3, d1 - 0.3], [s1 - 0.3, s1, d0 + 0.3, d1 - 0.3]]) {
      ctx.snow.poly([p(a, e, top), p(b, e, top), p(b, f, top), p(a, f, top)], [0, 1, 0], SNOW)
    }
    ctx.plaster.poly([p(s0 + 0.3, d1 - 0.3, top - 0.3), p(s1 - 0.3, d1 - 0.3, top - 0.3), p(s1 - 0.3, d1 - 0.3, top), p(s0 + 0.3, d1 - 0.3, top)], [-FRAME.n[0], 0, -FRAME.n[1]], colour)
    ctx.plaster.poly([p(s0 + 0.3, d0 + 0.3, top - 0.3), p(s1 - 0.3, d0 + 0.3, top - 0.3), p(s1 - 0.3, d0 + 0.3, top), p(s0 + 0.3, d0 + 0.3, top)], [FRAME.n[0], 0, FRAME.n[1]], colour)
  }
}
