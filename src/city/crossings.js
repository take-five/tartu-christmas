import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { edge } from '../geo/polygon.js'

const CONCRETE = rgb('#aaa79f')
const STONE = rgb('#8f8b84')
const TRODDEN = rgb('#a9b0bc')
const TAR = rgb('#3b3e44')
const IRON = rgb('#2b3034')
const SNOW = rgb('#c9d2e0')

/** A plain bridge: slab, railings, and piers in the river. Landmark modules replace the famous ones. */
export function addDeck(ctx, { from, to, width, heights, kind }, terrain, near) {
  const e = edge([from, to], 0)
  const frame = wallFrame(from, e.dir, e.normal)
  const half = width / 2
  const road = !['footway', 'pedestrian', 'path'].includes(kind)
  const thick = width > 7 ? 0.9 : 0.35
  const n = heights.length - 1
  const strip = (builder, s0, s1, y0, y1, d0, d1, lift, colour) => builder.poly([frame.at(s0, y0 + lift, d0), frame.at(s1, y1 + lift, d0), frame.at(s1, y1 + lift, d1), frame.at(s0, y0 + lift, d1)], [0, 1, 0], colour)
  for (let k = 0; k < n; k++) {
    const [s0, s1] = [(k / n) * e.length, ((k + 1) / n) * e.length]
    const [y0, y1] = [heights[k], heights[k + 1]]
    const walkway = road ? 2.2 : 0
    if (road) {
      strip(ctx.paint, s0, s1, y0, y1, -half + walkway, half - walkway, 0.0, TAR)
      for (const side of [-1, 1]) {
        strip(ctx.snow, s0, s1, y0, y1, side * (half - walkway), side * half, 0.12, TRODDEN)
        ctx.plaster.poly([frame.at(s0, y0, side * (half - walkway)), frame.at(s1, y1, side * (half - walkway)), frame.at(s1, y1 + 0.12, side * (half - walkway)), frame.at(s0, y0 + 0.12, side * (half - walkway))], [-frame.n[0] * side, 0, -frame.n[1] * side], CONCRETE)
      }
    } else {
      strip(ctx.snow, s0, s1, y0, y1, -half, half, 0.02, TRODDEN)
    }
    for (const side of [-1, 1]) {
      const d = side * half
      ctx.plaster.poly([frame.at(s0, y0 - thick, d), frame.at(s1, y1 - thick, d), frame.at(s1, y1 + 0.13, d), frame.at(s0, y0 + 0.13, d)], [frame.n[0] * side, 0, frame.n[1] * side], CONCRETE)
      railing(ctx, frame, s0, s1, y0, y1, d - side * 0.12, near)
    }
    ctx.plaster.poly([frame.at(s0, y0 - thick, -half), frame.at(s1, y1 - thick, -half), frame.at(s1, y1 - thick, half), frame.at(s0, y0 - thick, half)], [0, -1, 0], CONCRETE)
  }
  if (e.length > 30) {
    for (const t of [0.32, 0.68]) {
      const s = t * e.length
      ctx.plaster.box(frame, s - 0.8, s + 0.8, terrain.level - 3, heights[Math.round(t * n)] - thick, -half + 1, half - 1, STONE, { back: true })
    }
  }
  for (const side of [-1, 1]) {
    const [a, b] = [frame.at(0, 0, side * (half - 0.05)), frame.at(e.length, 0, side * (half - 0.05))]
    ctx.colliders.push({ from: [a[0], a[2]], to: [b[0], b[2]], r: 0.1, y0: Math.min(...heights) - 1 })
  }
}

function railing(ctx, frame, s0, s1, y0, y1, d, near) {
  const slope = (y1 - y0) / (s1 - s0)
  const parts = near ? Math.max(1, Math.round((s1 - s0) / 1.6)) : 1
  for (let k = 0; k < parts; k++) {
    const [a, b] = [s0 + ((s1 - s0) * k) / parts, s0 + ((s1 - s0) * (k + 1)) / parts]
    const [ya, yb] = [y0 + (a - s0) * slope, y0 + (b - s0) * slope]
    for (const [low, high, w] of [[0.98, 1.05, 0.035], [0.52, 0.56, 0.02], [0.2, 0.24, 0.02]]) {
      for (const side of [-1, 1]) {
        ctx.metal.poly([frame.at(a, ya + low, d + side * w), frame.at(b, yb + low, d + side * w), frame.at(b, yb + high, d + side * w), frame.at(a, ya + high, d + side * w)], [frame.n[0] * side, 0, frame.n[1] * side], IRON)
      }
      ctx.metal.poly([frame.at(a, ya + high, d - w), frame.at(b, yb + high, d - w), frame.at(b, yb + high, d + w), frame.at(a, ya + high, d + w)], [0, 1, 0], high > 1 ? SNOW : IRON)
      if (!near) break
    }
    if (near) ctx.metal.box(frame, a - 0.03, a + 0.03, ya, ya + 1, d - 0.03, d + 0.03, IRON, { back: true })
  }
}

/** Snowy steps along a line, from the bottom to the top. */
export function addStairs(ctx, { line, bottom, top, width, steps }, near) {
  const edges = line.slice(1).map((_, i) => edge([line[i], line[i + 1]], 0)).filter((e) => e.length > 0.01)
  const total = edges.reduce((sum, e) => sum + e.length, 0)
  const rise = top - bottom
  const wanted = steps ?? Math.round(rise / 0.16)
  const count = near ? Math.max(1, Math.min(120, wanted)) : Math.max(1, Math.min(12, Math.round(wanted / 4)))
  let start = 0
  for (const e of edges) {
    const frame = wallFrame(e.a, e.dir, e.normal)
    const [first, last] = [Math.floor((start / total) * count), Math.ceil(((start + e.length) / total) * count)]
    for (let k = first; k < last; k++) {
      const [s0, s1] = [Math.max(0, (k / count) * total - start), Math.min(e.length, ((k + 1) / count) * total - start)]
      if (s1 - s0 < 0.01) continue
      const y = bottom + ((k + 0.5) / count) * rise
      const [w, low] = [width / 2, y - rise / count - 0.4]
      ctx.snow.poly([frame.at(s0, y, -w), frame.at(s1, y, -w), frame.at(s1, y, w), frame.at(s0, y, w)], [0, 1, 0], TRODDEN)
      ctx.plaster.poly([frame.at(s0, low, -w), frame.at(s0, low, w), frame.at(s0, y - 0.03, w), frame.at(s0, y - 0.03, -w)], [-e.dir[0], 0, -e.dir[1]], STONE)
      ctx.snow.poly([frame.at(s0, y - 0.03, -w), frame.at(s0, y - 0.03, w), frame.at(s0, y, w), frame.at(s0, y, -w)], [-e.dir[0], 0, -e.dir[1]], SNOW)
      for (const side of [-1, 1]) ctx.plaster.poly([frame.at(s0, low, side * w), frame.at(s1, low, side * w), frame.at(s1, y, side * w), frame.at(s0, y, side * w)], [frame.n[0] * side, 0, frame.n[1] * side], STONE)
    }
    if (near && rise > 1.2) {
      const y = (s) => bottom + ((start + s) / total) * rise
      railing(ctx, frame, 0, e.length, y(0), y(e.length), width / 2 + 0.05, true)
    }
    start += e.length
  }
}
