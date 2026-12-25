import { SNOW } from '../../city/building.js'
import { ROOF, surfaceValue } from '../../city/wallSurfaces.js'
import { inset } from '../masonry.js'
import { face } from '../parts/building.js'
import { planRoof } from '../parts/planRoof.js'
import { roundWindow } from '../parts/roundWindow.js'
import { disc } from '../parts/shapes.js'
import { BARE, BOARDS, BRICK, DARK, FRAME, OCHRE, PLASTER, STONE, TIN, WORN, chimney, grid, wallWith } from './parts.js'
import { CROSS, FOOT, HIGH, LOW, OLD, PLINTH, at, wall } from './plan.js'

/** A long side of the old house. The windows stand in frames of dark boards, because the plaster around them is gone. */
function longSide(c, w, s0, s1, axes, posts) {
  const { ctx, near } = c
  wallWith(c, w, [s0, s1, FOOT, OLD.eave], [...grid(axes, LOW, 1.25), ...grid(axes, HIGH, 1.05)], OCHRE)
  ctx.plaster.box(w, s0, s1, FOOT, PLINTH, 0, 0.1, BRICK, { topColour: BOARDS })
  ctx.wood.box(w, s0, s1, OLD.eave - 0.3, OLD.eave, 0, 0.22, BOARDS)
  if (!near) return
  for (const s of posts) ctx.wood.box(w, s - 0.14, s + 0.14, PLINTH, OLD.eave - 0.3, 0, 0.06, BOARDS)
  for (const s of axes) for (const [[y, h], half] of [[LOW, 0.625], [HIGH, 0.525]]) {
    for (const side of [-1, 1]) ctx.wood.box(w, s + side * (half + 0.08) - 0.08, s + side * (half + 0.08) + 0.08, y - 0.1, y + h + 0.1, 0, 0.05, BOARDS)
    ctx.wood.box(w, s - half - 0.24, s + half + 0.24, y + h + 0.1, y + h + 0.24, 0, 0.14, BOARDS)
    ctx.wood.box(w, s - half - 0.2, s + half + 0.2, y - 0.16, y - 0.04, 0, 0.12, BOARDS, { topColour: SNOW })
  }
  // Places where the plaster fell off and the wood below shows.
  ctx.wood.surface = 0
  axes.forEach((s, i) => { if (i % 2) ctx.wood.box(w, s - 0.75, s + 0.45, LOW[0] + LOW[1] + 0.35, HIGH[0] - 0.3, 0, 0.02, BOARDS) })
}

/** Rows of bricks that go up in steps to four blocks at the top. */
const STEPS = [[4.55, 21.9], [3.9, 22.45], [3.3, 22.95], [2.75, 23.45], [2.25, 23.95], [1.95, 24.35]]

function steppedGable(c, w, street) {
  const { ctx, near } = c
  const m = w.length / 2
  let y = CROSS.eave
  ctx.plaster.surface = WORN
  for (const [half, top] of STEPS) {
    ctx.plaster.box(w, m - half, m + half, y, top, -0.5, 0, PLASTER, { back: true, bottom: false, topColour: BRICK })
    if (near && half < 4.5) for (const side of [-1, 1]) ctx.plaster.box(w, m + side * half - 0.24, m + side * half + 0.24, y - 0.1, top + 0.08, -0.52, 0.04, BRICK, { back: true, topColour: SNOW })
    y = top
  }
  for (const s of [-1.6, -0.55, 0.55, 1.6]) ctx.plaster.box(w, m + s - 0.3, m + s + 0.3, y, y + 0.45, -0.52, 0.04, BRICK, { back: true, bottom: false, topColour: SNOW })
  ctx.plaster.surface = 0
  if (near) {
    disc(ctx.paint, w, { s: m, y: 23.15, r: 0.36, d: 0.02, colour: DARK, parts: 14 })
    disc(ctx.plaster, w, { s: m, y: 23.15, r: 0.5, inner: 0.36, d: 0.03, colour: BRICK, parts: 14 })
    for (const s of [m - 2.9, m + 2.9]) {
      if (street) inset(ctx, w.raw, { s: w.length - s, y: 19.95, w: 1.2, h: 0.85, kind: 'round' }, { fill: BARE, rim: PLASTER, width: 0.08, depth: 0.05, near })
      else ctx.paint.box(w, s - 0.45, s + 0.45, 20.2, 21, 0, 0.02, DARK)
    }
    ctx.plaster.box(w, 0.5, w.length - 0.5, 21.75, 21.9, 0, 0.09, PLASTER, { topColour: SNOW })
  }
  c.window(w, m, 20.05, 1, 0.95)
}

function crossWing(c) {
  const { ctx, near } = c
  const { u: [a, b], v: [p, q], eave } = CROSS
  const sides = [
    [[a, p], [b, p], 'street'], [[b, p], [b, 0], 'side'], [[b, OLD.v[1]], [b, q], 'side'], [[b, q], [a, q], 'garden'], [[a, q], [a, OLD.v[1]], 'side'], [[a, 0], [a, p], 'side'],
  ]
  for (const [from, to, kind] of sides) {
    const w = wall(from, to)
    const L = w.length
    ctx.plaster.surface = WORN
    face(ctx.plaster, w, 0, L, FOOT, eave, kind === 'garden' ? BARE : OCHRE)
    for (const s of kind === 'side' ? [] : [0.42, L * 0.34, L * 0.66, L - 0.42]) ctx.plaster.box(w, s - 0.38, s + 0.38, 14.1, 18.1, 0, 0.12, PLASTER)
    ctx.plaster.surface = 0
    // The cornice has several steps.
    for (const [y0, y1, d] of [[13.9, 14.1, 0.1], [18.1, 18.3, 0.18], [18.3, 18.8, 0.1], [18.8, 19.02, 0.26], [19.02, eave, 0.42]]) {
      const e = kind === 'side' ? 0 : d
      ctx.plaster.box(w, -e, L + e, y0, y1, 0, d, OCHRE, { topColour: y1 === eave ? SNOW : OCHRE })
    }
    const spots = kind === 'side' ? [L / 2] : [L * 0.17, L / 2, L * 0.83]
    for (const s of spots) {
      if (kind === 'garden') { if (s !== L / 2) c.window(w, s, 14.6, 2.6, 1.1) } else roundWindow(c, w, s, 14.6, kind === 'side' ? 1 : 1.3, 2.25, { frame: FRAME, lit: 0.8, rows: 3, sill: STONE })
      if (!(kind === 'street' && s === L / 2)) c.window(w, kind === 'street' && s < L / 2 ? s + 0.1 : s, LOW[0], LOW[1], 0.95)
    }
  }
  const front = wall([a, p], [b, p])
  const m = front.length / 2
  // The old main door is closed with boards below a flat roof on two brackets.
  ctx.wood.box(front, m - 0.7, m + 0.7, FOOT, 13.35, 0, 0.06, BOARDS)
  ctx.wood.box(front, m - 2.3, m + 2.3, 13.75, 14, 0, 1.5, BOARDS, { topColour: SNOW })
  if (near) for (const s of [m - 1.9, m + 1.8]) ctx.wood.box(front, s, s + 0.12, 13.05, 13.75, 0, 0.9, BOARDS)
  steppedGable(c, front, true)
  steppedGable(c, wall([b, q], [a, q]), false)
}

export function oldHouse(c) {
  const { ctx } = c
  const { u: [u0, u1], v: [v0, v1], eave } = OLD
  const [a, b] = CROSS.u
  const street = wall([u0, v0], [u1, v0])
  longSide(c, street, 0, a, [1.9, 4.4, 6.9, 11, 13.5], [0.15, 9])
  longSide(c, street, b, u1, [26.7, 29.2, 33.3, 35.8, 38.3], [31.3, 40.2])
  const garden = wall([u1, v1], [u0, v1])
  longSide(c, garden, 0, u1 - b, [2.6, 5.6, 9.4, 12.6], [7.5])
  longSide(c, garden, u1 - a, u1, [27, 30, 34.5, 37.8], [32.2])
  longSide(c, wall([u0, v1], [u0, v0]), 0, v1 - v0, [2.4, 6, 9.6], [])
  const end = wall([u1, v0], [u1, v1])
  longSide(c, end, 0, end.length, [2.4, 5.2], [])
  crossWing(c)
  ctx.roof.surface = surfaceValue(ROOF.tin, 0.6)
  planRoof(ctx.roof, at, { ...OLD, eave: eave - 0.04, colour: TIN })
  planRoof(ctx.roof, at, { u: CROSS.u, v: [CROSS.v[0] + 0.45, CROSS.v[1] - 0.45], eave: CROSS.eave + 0.02, ridge: CROSS.ridge, along: 'v', ends: [CROSS.v[0] + 0.45, CROSS.v[1] - 0.45], colour: TIN })
  ctx.roof.surface = 0
  for (const [spot, y0] of [[[5.6, 7.4], 20.6], [[12.2, 5], 21], [[27.4, 5], 21], [[34.2, 7.2], 21]]) chimney(c, wall, spot, y0, 24.4)
}
