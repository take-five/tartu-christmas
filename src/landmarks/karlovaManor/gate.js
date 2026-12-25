import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { inset } from '../masonry.js'
import { blockLine } from '../parts/railing.js'
import { arc, pierced } from '../parts/pierced.js'
import { disc } from '../parts/shapes.js'
import { stoneWall } from '../parts/stoneWall.js'
import { BOARDS, DARK, PINK, STONE, WHITE, battlements } from './parts.js'
import { FOOT, STREET, at, wall } from './plan.js'

const TILE = rgb('#7d4a3a')
const LINE = -8.1
const THICK = 0.75

/** Closed gate leaves of dark boards with crossed strips. */
function gateLeaves({ ctx, near }, w, s, half, y0, y1) {
  ctx.wood.box(w, s - half, s + half, y0, y1, 0, 0.08, DARK, { back: true })
  if (!near) return
  const n = [w.n[0], 0, w.n[1]]
  for (const side of [-1, 1]) {
    const [i, o] = [s + side * 0.05, s + side * half]
    for (const x of [i, o - side * 0.12]) ctx.wood.box(w, Math.min(x, x + side * 0.12), Math.max(x, x + side * 0.12), y0, y1, 0.08, 0.14, BOARDS)
    for (let k = 0; k < 8; k++) {
      const y = y0 + 0.15 + k * 0.45
      if (y + 1.1 > y1) break
      ctx.wood.poly([w.at(i, y, 0.1), w.at(o, y + 0.75, 0.1), w.at(o, y + 0.95, 0.1), w.at(i, y + 0.2, 0.1)], n, BOARDS)
    }
  }
}

/** The wall along the street with its battlements, a small door and the closed gate. */
export function gateWall(c) {
  const { ctx, near } = c
  const { low, door, gate, blind, stones } = STREET
  const w = wall([low[0], LINE], [stones[1], LINE])
  const s = ([a, b]) => [a - low[0], b - low[0]]
  const box = (span, y0, y1, d0, d1, colour, options = {}) => ctx.paint.box(w, ...s(span), y0, y1, d0, d1, colour, { back: true, ...options })

  box(low, FOOT, 13, -THICK + 0.15, -0.15, PINK)
  box([low[0], low[1]], 13, 13.18, -THICK, 0, TILE, { topColour: SNOW })
  for (const [span, solid] of [[door, false], [blind, true]]) {
    box(span, FOOT, 14.75, -THICK, 0, PINK)
    const [a, b] = s(span)
    const m = (a + b) / 2 + (solid ? 0 : 0.2)
    inset(ctx, w.raw, { s: w.length - m, y: 10.6, w: solid ? 0.75 : 0.95, h: 2.1, kind: 'round' }, { fill: solid ? PINK.map((v) => v * 0.8) : BOARDS, builder: solid ? ctx.paint : ctx.wood, rim: PINK, width: 0.08, depth: 0.06, near })
    battlements(c, w, a, b, 14.95, { d0: -THICK + 0.05, height: 0.6 })
    if (near) disc(ctx.paint, w, { s: m, y: 14.1, r: 0.22, d: 0.02, colour: WHITE, parts: 12 })
  }

  // The gate stands a little in front of the wall.
  const [a, b] = s(gate)
  const [m, half, spring, top, out] = [(a + b) / 2, 1.5, 13.65, 16.1, 0.45]
  const curve = arc(m - half, m + half, spring, near ? 12 : 6)
  const outline = [[a, FOOT], [m - half, FOOT], ...[...curve].reverse(), [m + half, FOOT], [b, FOOT], [b, top], [a, top]]
  pierced(ctx.paint, w, outline, PINK, { d: out, thick: THICK + out * 2, reveals: [[[m - half, FOOT], ...[...curve].reverse(), [m + half, FOOT]]] })
  const depth = [out - THICK - out * 2, out]
  for (const [e, way] of [[a, -1], [b, 1]]) ctx.paint.poly([w.at(e, FOOT, depth[0]), w.at(e, FOOT, depth[1]), w.at(e, top, depth[1]), w.at(e, top, depth[0])], [w.r[0] * way, 0, w.r[1] * way], PINK)
  for (const [p, q] of [[a, m - half], [m + half, b]]) {
    ctx.paint.box(w, p - 0.06, q + 0.06, FOOT, 11.3, depth[0] - 0.06, out + 0.08, STONE, { back: true })
    ctx.paint.box(w, p - 0.05, q + 0.05, spring - 0.12, spring + 0.06, depth[0] - 0.05, out + 0.09, WHITE, { back: true, topColour: SNOW })
  }
  battlements(c, w, a, b, top + 0.18, { d0: depth[0], d1: out + 0.05, height: 0.85, block: 0.6, gap: 0.3 })
  if (near) for (const x of [m - 1.95, m + 1.95]) disc(ctx.paint, w, { s: x, y: 15.35, r: 0.24, d: out + 0.02, colour: WHITE, parts: 12 })
  // The leaves close the arch up to its top.
  gateLeaves(c, { ...w, at: (e, y, d = 0) => w.at(e, y, d - 0.35) }, m, half + 0.1, 10.7, spring + half + 0.05)

  const [p, q] = stones.map((u) => at(u, LINE + 0.4))
  stoneWall(ctx, [{ x: p[0], z: p[1], top: 13, foot: FOOT }, { x: q[0], z: q[1], top: 12.9, foot: FOOT }], { half: 0.3, cap: STONE })
  blockLine(ctx, w, 0, s(blind)[1], -THICK / 2, 0.45)
}
