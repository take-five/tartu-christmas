import { ROOF, SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { band, infill, pierced, reveal, shifted, snowOn } from './gothic.js'
import { slope } from './classic.js'
import { face } from './parts/building.js'

export const CREAM = rgb('#f7e6ad')
const PANEL = rgb('#d9c78f')
export const WHITE = rgb('#f8f5ea')
export const IRON = rgb('#17181a')
const TILE = rgb('#7e3d2c')

// The wall around Raadi park along Narva mnt, from the map. Each stretch is a site of its own, because the tiles
// near the player get their detail one by one. The numbers are free: the map has one wall for all of them.
const LINES = {
  7106461: [[1157.1, -2289.6], [1082, -2346.4], [1051.6, -2307.3]],
  7106462: [[1044, -2282.1], [1041.5, -2278.8], [1034, -2285.7], [984, -2230.4], [982.6, -2231.1], [980.6, -2230.6], [978.9, -2229.1], [978.5, -2227.2], [979.3, -2225.2], [958.7, -2206.2]],
  7106463: [[956.1, -2203.8], [922.8, -2173], [909.5, -2149.6]],
  7106464: [[909.5, -2149.6], [850.4, -2032.6], [863.3, -2025.9], [857.3, -2012.8], [866.2, -2007.9]],
}
export const ids = Object.keys(LINES).map(Number)
/** The lime avenue goes through a second gate between these two stretches. */
const AVENUE = 7106462

const HALF = 0.19
const HEIGHT = 2.1
const BAY = 3.6
/** Shorter pieces make a curve and have no arch. */
const CURVE = 2.4

export function build(ctx, site) {
  const { far, ground } = site
  ctx.plaster.surface = surfaceValue(SURFACE.plaster, 0.3)
  ctx.roof.surface = surfaceValue(ROOF.tile, 0.5)
  const line = LINES[site.id]
  for (let i = 1; i < line.length; i++) stretch(line[i - 1], line[i], i === line.length - 1)
  if (site.id === AVENUE) avenueGate(line.at(-1), LINES[AVENUE + 1][0])
  ctx.plaster.surface = 0

  function stretch(a, b, last) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const r = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    const n = Math.max(1, Math.round(length / BAY))
    const w = length / n
    for (let k = 0; k < n; k++) {
      const from = [a[0] + r[0] * w * k, a[1] + r[1] * w * k]
      const to = [from[0] + r[0] * w, from[1] + r[1] * w]
      const soil = [from, to].map((p) => ground(...p))
      const base = Math.max(...soil)
      bay(from, r, w, base, Math.min(...soil) - base - 0.5, length < CURVE)
      if (length >= CURVE || k === 0) pillar(from, r, base)
      if (last && k === n - 1) pillar(to, r, base)
      ctx.colliders.push({ from, to, r: 0.3 })
    }
  }

  function bay(from, r, w, base, low, curved) {
    for (const [k, a] of [[1, from], [-1, [from[0] + r[0] * w, from[1] + r[1] * w]]]) {
      const wall = shifted(wallFrame(a, r.map((v) => v * k), [r[1] * k, -r[0] * k], base), HALF)
      const arch = { s: w / 2, w: w - 1.15, y: 0.42, h: 0.12, rise: 1.2, arc: 8 }
      if (far || curved) face(ctx.plaster, wall, 0, w, low, HEIGHT, CREAM)
      else {
        pierced(ctx.plaster, wall, [0, w], [low, HEIGHT], [arch], CREAM)
        reveal(ctx.plaster, wall, arch, 0.09, CREAM)
        infill(ctx.plaster, shifted(wall, -0.09), arch, PANEL)
        // A flat rib goes around the arch.
        band(ctx.plaster, shifted(wall, 0.05), { ...arch, w: arch.w + 0.44, rise: arch.rise + 0.22 }, arch, WHITE)
        reveal(ctx.plaster, shifted(wall, 0.05), arch, 0.05, PANEL, { sill: false })
      }
      slope(ctx.roof, [wall.at(0, HEIGHT - 0.03, 0.13), wall.at(w, HEIGHT - 0.03, 0.13), wall.at(w, HEIGHT + 0.24, -HALF), wall.at(0, HEIGHT + 0.24, -HALF)], TILE)
      if (!far) slope(ctx.plaster, [wall.at(0, HEIGHT - 0.03, 0.13), wall.at(w, HEIGHT - 0.03, 0.13), wall.at(w, HEIGHT - 0.03, 0), wall.at(0, HEIGHT - 0.03, 0)], CREAM, -1)
    }
  }

  function pillar([x, z], r, base) {
    const frame = wallFrame([x, z], r, [r[1], -r[0]], base)
    ctx.plaster.box(frame, -0.33, 0.33, -0.9, HEIGHT + 0.42, -0.33, 0.33, CREAM, { back: true })
    ctx.paint.box(frame, -0.42, 0.42, HEIGHT + 0.42, HEIGHT + 0.52, -0.42, 0.42, TILE, { back: true })
    snowOn(ctx, frame, -0.38, 0.38, HEIGHT + 0.52, -0.38, 0.38)
  }

  function avenueGate(a, b) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const r = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    const frame = wallFrame(a, r, [r[1], -r[0]], ground(...a))
    pillar(b, r, ground(...b))
    // The park is on the left of the line.
    for (const s of [0.36, length - 0.36]) leaf(ctx, frame, { s, d: 0.36, turned: true, width: 1.6, height: 2.2, far, side: 1 })
  }
}

/**
 * One wing of an iron gate, with spear tops. It starts at `s`, `d` and goes along the wall. An open wing is `turned`
 * and goes away from the wall, to the `side` of positive or negative d.
 */
export function leaf(ctx, wall, { s, d, width, height, turned = false, side = -1, far }) {
  const [x, y, z] = wall.at(s, 0, d)
  const r = turned ? wall.n.map((v) => v * side) : wall.r
  const frame = wallFrame([x, z], r, [r[1], -r[0]], y)
  const bar = (s0, s1, y0, y1, t) => ctx.metal.box(frame, s0, s1, y0, y1, -t, t, IRON, { back: true })
  for (const h of [0.1, 0.75, height - 0.25]) bar(0, width, h, h + 0.05, 0.02)
  for (const at of [0, width - 0.06]) bar(at, at + 0.06, 0.03, height, 0.03)
  if (!far) {
    const n = Math.round(width / 0.15)
    for (let k = 1; k < n; k++) {
      const at = (k * width) / n
      bar(at - 0.012, at + 0.012, 0.12, height - 0.05, 0.012)
      for (const f of [1, -1]) ctx.metal.poly([frame.at(at - 0.035, height - 0.05, 0), frame.at(at + 0.035, height - 0.05, 0), frame.at(at, height + 0.12, 0)], [frame.n[0] * f, 0, frame.n[1] * f], IRON)
    }
    for (const [p, q] of [[0.12, 0.74], [0.74, 0.12]]) for (const f of [1, -1]) {
      ctx.metal.poly([frame.at(0, p, 0), frame.at(width, q, 0), frame.at(width, q + 0.05, 0), frame.at(0, p + 0.05, 0)], [frame.n[0] * f, 0, frame.n[1] * f], IRON)
    }
  }
  ctx.colliders.push({ from: [x, z], to: [x + r[0] * width, z + r[1] * width], r: 0.06 })
}

/** Trees and lamps of the town do not stand in the wall. */
export const keepOut = ({ id }) => LINES[id].slice(1).map((b, i) => {
  const a = LINES[id][i]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const n = [(-(b[1] - a[1]) / length) * 0.8, ((b[0] - a[0]) / length) * 0.8]
  return [[a[0] + n[0], a[1] + n[1]], [a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]]]
})
