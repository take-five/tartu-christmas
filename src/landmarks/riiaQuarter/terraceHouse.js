import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { edge, offset } from '../../geo/polygon.js'
import { rng } from '../../random.js'
import { flat, footing } from '../parts/building.js'
import { BOARDS, BRICK, clad, DARK, placeOn, wallBetween, wallLamp, windowAt } from './walls.js'

const PARAPET = 1
const THICK = 0.25
const UNIT = rgb('#a9adb0')
const SOFFIT = rgb('#4a4b50')

/**
 * House with a round end that falls in terraces at the other end. Heights are above the survey base.
 * `low` is the edge of the outline at the foot of the terraces. The edges before and after it are the two long sides.
 * `floors` has the height of each floor from the second one, `roof` and `top` are the roof and its edge.
 * `cuts` has the front of each stepped storey, as metres from the low edge along the side before it and the side after it.
 * `front` is the cladding of the terraces, and `rows` puts balconies over the whole width on these floors.
 */
export function terraceHouse(ctx, site, plan) {
  const { low, floors, roof, top, cuts, rows = [], front = BOARDS } = plan
  const { far, ring } = site
  const random = rng(site.id)
  const base = site.house?.base ?? site.ground(...ring[0])
  const foot = footing(site).low - 0.4 - base
  const count = ring.length
  const wall = (i) => wallBetween(ring[i], ring[(i + 1) % count], base)
  const [before, after] = [(low + count - 1) % count, (low + 1) % count]
  const [left, right] = [wall(before), wall(after)]
  const levels = [foot, ...floors, top]
  const storeys = floors.length + 1
  const full = storeys - cuts.length
  const cutOf = (k) => (k < full ? [0, 0] : cuts[k - full])
  const onLeft = (m, d = 0) => placeOn(left, left.length - m, d)
  const onRight = (m, d = 0) => placeOn(right, m, d)

  ctx.colliders.push({ ring })
  sides()
  for (let k = 0; k < storeys; k++) {
    stepFront(k)
    if (k >= full) terrace(k)
  }
  for (const k of rows) balcony(wallBetween(onLeft(0), onRight(0), base), 0.1, edge(ring, low).length - 0.1, floors[k - 1], 1.5)
  roofOf()

  function sides() {
    for (let i = 0; i < count; i++) {
      if (i === low) continue
      const w = wall(i)
      if (w.length < 0.05) continue
      const long = i === before || i === after
      if (!long) w.bend = bendOf(i)
      const columns = long ? longColumns(w, i === before) : shortColumns(w, i)
      if (long) for (const m of [3.42, w.length - 2]) wallLamp(ctx, w, i === before ? m : w.length - m)
      else if (i % 3 === 0 && w.length > 2.2) wallLamp(ctx, w, 0.25)
      for (let k = 0; k < storeys; k++) {
        const [a, b] = cutOf(k)
        const [s0, s1] = [i === after ? b : 0, i === before ? w.length - a : w.length]
        const list = []
        for (const { s, w: width, balcony: open } of columns) {
          const floor = k ? levels[k] : 0
          const made = windowAt(random, s, floor + (k ? 0.12 : 0.35), width, k ? 2.3 : 2.5)
          if (s - width / 2 < s0 + 0.3 || s + width / 2 > s1 - 0.3) continue
          list.push(made)
          const half = Math.min(1.45, open)
          if (k && open && s - half > s0 && s + half < s1 + 0.4) balcony(w, s - half, s + half, floor, 1.4)
        }
        clad(ctx, w, { s0, s1, y0: levels[k], y1: levels[k + 1] }, list, BOARDS, far)
      }
    }
  }

  /** Normals at both ends of a wall in the bend. A sharp corner keeps the normal of the wall. */
  function bendOf(i) {
    const own = edge(ring, i).normal
    return [-1, 1].map((way) => {
      const n = edge(ring, (i + way + count) % count).normal
      if (n[0] * own[0] + n[1] * own[1] < 0.75) return own
      const l = Math.hypot(own[0] + n[0], own[1] + n[1])
      return [(own[0] + n[0]) / l, (own[1] + n[1]) / l]
    })
  }

  /** Columns are counted from the round end, where no terrace cuts them off. */
  function longColumns(w, fromStart) {
    const out = []
    for (let k = 0, m = 1.9; m < w.length - 1; k++, m += 3.05) {
      out.push({ s: fromStart ? m : w.length - m, w: k % 3 === 2 ? 0.95 : 1.9, balcony: k === 1 ? 1.45 : 0 })
    }
    return out
  }

  function shortColumns(w, i) {
    return w.length < 2 ? [] : [{ s: w.length / 2, w: Math.min(1.7, w.length - 0.7), balcony: i % 3 === 0 && w.length > 2.2 ? w.length / 2 : 0 }]
  }

  function stepFront(k) {
    const [a, b] = cutOf(k)
    const w = wallBetween(onLeft(a), onRight(b), base)
    const floor = k ? levels[k] : 0
    const bays = Math.max(1, Math.floor((w.length - 0.8) / 2.5))
    const step = (w.length - 0.8) / bays
    const list = Array.from({ length: bays }, (_, i) => windowAt(random, 0.4 + (i + 0.5) * step, floor + 0.1, step - 0.45, k ? 2.35 : 2.8, k ? 0.42 : 0.8))
    clad(ctx, w, { s0: 0, s1: w.length, y0: levels[k], y1: levels[k + 1] }, list, front, far)
    if (k < full) return
    // Slats over a part of the terrace give shade in summer.
    const [s0, s1] = k % 2 ? [0.4, w.length * 0.48] : [w.length * 0.5, w.length - 0.4]
    if (far) ctx.paint.box(w, s0, s1, floor + 2.55, floor + 2.67, 0, 1.5, DARK)
    else for (let d = 0.12; d < 1.6; d += 0.24) ctx.paint.box(w, s0, s1, floor + 2.55, floor + 2.67, d, d + 0.1, DARK, { back: true })
  }

  function terrace(k) {
    const [a0, b0] = cutOf(k - 1)
    const [a1, b1] = cutOf(k)
    const y = levels[k]
    flat(ctx.snow, [onLeft(a0), onRight(b0), onRight(b1), onLeft(a1)], base + y + 0.05, SNOW)
    const edgeOf = wallBetween(onLeft(a0), onRight(b0), base)
    const deep = left.length - a1
    parapet(left, deep, left.length - a0, y, BOARDS)
    parapet(edgeOf, 0, edgeOf.length, y, front)
    parapet(right, b0, b1, y, BOARDS)
    // A low wall parts the terraces of two flats.
    const t = k % 2 ? 0.4 : 0.6
    const [p, q] = [onLeft(a1), onRight(b1)]
    const back = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
    const divider = wallBetween(back, placeOn(edgeOf, edgeOf.length * t, -THICK), base)
    ctx.plaster.surface = BOARDS.surface
    ctx.plaster.box(divider, 0, divider.length, y, y + 1.7, -0.08, 0.08, BOARDS.colour, { back: true })
  }

  function parapet(w, s0, s1, y, cladding) {
    if (s1 - s0 < 0.05) return
    const y1 = y + PARAPET
    clad(ctx, w, { s0, s1, y0: y, y1 }, [], cladding, true)
    const [p, n] = [(s, h, d) => w.at(s, h, d), [-w.n[0], 0, -w.n[1]]]
    ctx.plaster.poly([p(s0, y, -THICK), p(s1, y, -THICK), p(s1, y1, -THICK), p(s0, y1, -THICK)], n, cladding.colour)
    ctx.snow.poly([p(s0, y1, 0), p(s1, y1, 0), p(s1, y1, -THICK), p(s0, y1, -THICK)], [0, 1, 0], SNOW)
  }

  /** Steel box with thin bars. Each bar is a flat strip with two faces, because people see it from both sides. */
  function balcony(w, s0, s1, y, depth) {
    ctx.paint.box(w, s0, s1, y - 0.2, y, 0, depth, SOFFIT)
    ctx.snow.poly([w.at(s0 + 0.1, y + 0.02, 0.02), w.at(s1 - 0.1, y + 0.02, 0.02), w.at(s1 - 0.1, y + 0.02, depth - 0.1), w.at(s0 + 0.1, y + 0.02, depth - 0.1)], [0, 1, 0], SNOW)
    const rail = (a, b, d0, d1) => ctx.metal.box(w, a, b, y + 1.05, y + 1.1, d0, d1, DARK, { back: true })
    rail(s0, s1, depth - 0.05, depth)
    rail(s0, s0 + 0.05, 0, depth)
    rail(s1 - 0.05, s1, 0, depth)
    if (far) return
    const strip = (p, q, n) => {
      for (const way of [-1, 1]) ctx.metal.poly([w.at(p[0], y, p[1]), w.at(q[0], y, q[1]), w.at(q[0], y + 1.05, q[1]), w.at(p[0], y + 1.05, p[1])], [n[0] * way, 0, n[1] * way], DARK)
    }
    const across = Math.round((s1 - s0) / 0.3)
    for (let i = 0; i <= across; i++) {
      const s = s0 + 0.02 + ((s1 - s0 - 0.04) * i) / across
      strip([s - 0.025, depth - 0.025], [s + 0.025, depth - 0.025], w.n)
    }
    for (const s of [s0 + 0.025, s1 - 0.025]) for (let d = 0.28; d < depth - 0.1; d += 0.3) strip([s, d - 0.025], [s, d + 0.025], w.r)
  }

  function roofOf() {
    const [a, b] = cutOf(storeys - 1)
    const outline = ring.map((p, i) => (i === low ? onLeft(a) : i === after ? onRight(b) : p))
    const inner = offset(outline, -0.35)
    flat(ctx.snow, inner, base + roof, SNOW)
    ctx.plaster.surface = BOARDS.surface
    outline.forEach((p, i) => {
      const j = (i + 1) % count
      const { normal: n } = edge(outline, i)
      const at = (r, k, y) => [r[k][0], base + y, r[k][1]]
      ctx.snow.poly([at(outline, i, top), at(outline, j, top), at(inner, j, top), at(inner, i, top)], [0, 1, 0], SNOW)
      ctx.plaster.poly([at(inner, i, roof), at(inner, j, roof), at(inner, j, top), at(inner, i, top)], [-n[0], 0, -n[1]], BOARDS.colour)
    })
    // Fans and pipes stand in a row behind the front of the top storey.
    const row = wallBetween(onLeft(a), onRight(b), base)
    const [middle, units] = [row.length / 2, far ? 1 : 6]
    const size = 6 / units
    for (let i = 0; i < units; i++) ctx.metal.box(row, middle - 3 + i * size, middle - 3 + (i + 0.75) * size, roof, top - 0.1, -4, -3.2, UNIT, { back: true })
    ctx.metal.box(row, middle - 0.4, middle + 0.4, roof, top - 0.2, -9, -5, UNIT, { back: true })
  }
}

export { BRICK }
