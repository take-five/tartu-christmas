import { faceNormal } from '../../city/building.js'
import { rgb, wallFrame } from '../../geo/MeshBuilder.js'
import { bar, lerp } from '../parts/span.js'

export const CONCRETE = rgb('#b9b1a0')
export const SHADE = rgb('#6d675c')
export const WHITE = rgb('#d6d6d2')
export const STEEL = rgb('#8d979e')
export const RAIL = rgb('#6f8fa3')
export const LAMP = '#ffdba6'
export const GLASS = [2.6, 2.2, 1.5]

const [ORIGIN, U, T] = [[-1147.1, -906.7], [-0.7535, -0.6575], [-0.6575, 0.7535]]

/** u goes along the stage to the north-west, y is a scene height, and t goes from the middle of the roof to the audience. */
export const F = wallFrame(ORIGIN, U, T)
export const spot = ([u, t]) => {
  const [x, , z] = F.at(u, 0, t)
  return [x, z]
}
export const placeOf = (x, z) => [(x - ORIGIN[0]) * U[0] + (z - ORIGIN[1]) * U[1], (x - ORIGIN[0]) * T[0] + (z - ORIGIN[1]) * T[1]]

/** Horizontal direction in the frame as a normal of the scene. */
export const facing = (du, dt) => {
  const k = Math.hypot(du, dt)
  return [(U[0] * du + T[0] * dt) / k, 0, (U[1] * du + T[1] * dt) / k]
}

export const flipped = (line) => line.map(([u, ...rest]) => [-u, ...rest])

/** Flat or sloping surface that looks up. `height` takes a place [u, t]. */
export const cover = (builder, points, height, colour) => builder.concave(points.map(([u, t]) => F.at(u, typeof height === 'number' ? height : height([u, t]), t)), [0, 1, 0], colour)

/** Wall with a thickness along a line of places. `low` and `high` take a place and its number. */
export function wallAlong(builder, line, low, high, colour, { half = 0.15, top = colour } = {}) {
  const value = (v, i) => (typeof v === 'number' ? v : v(line[i], i))
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const n = [b[1] - a[1], a[0] - b[0]]
    const k = half / Math.hypot(...n)
    const at = (p, y, side) => F.at(p[0] + n[0] * k * side, y, p[1] + n[1] * k * side)
    const [[a0, a1], [b0, b1]] = [i - 1, i].map((j) => [value(low, j), value(high, j)])
    for (const side of [-1, 1]) builder.poly([at(a, a0, side), at(b, b0, side), at(b, b1, side), at(a, a1, side)], facing(n[0] * side, n[1] * side), colour)
    const lid = [at(a, a1, -1), at(b, b1, -1), at(b, b1, 1), at(a, a1, 1)]
    const up = faceNormal(lid)
    builder.poly(lid, up[1] < 0 ? up.map((v) => -v) : up, top)
    for (const [p, y0, y1, away] of [[a, a0, a1, -1], [b, b0, b1, 1]]) builder.poly([at(p, y0, -1), at(p, y0, 1), at(p, y1, 1), at(p, y1, -1)], facing((b[0] - a[0]) * away, (b[1] - a[1]) * away), colour)
  }
}

/** Obstacles along a line of places. */
export function block({ colliders }, line, r, limits = {}) {
  for (let i = 1; i < line.length; i++) colliders.push({ from: spot(line[i - 1]), to: spot(line[i]), r, y0: -99, ...limits })
}

/** Handrail on thin posts along a line of places. */
export function rail(ctx, line, height, { colour = RAIL, top = 1.05, gap = 2.2, far }) {
  if (far) return
  const at = ([u, t], h) => F.at(u, height([u, t]) + h, t)
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    for (const h of [top * 0.55, top]) bar(ctx.metal, at(a, h), at(b, h), 0.022, colour)
    const count = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap))
    for (let k = i === 1 ? 0 : 1; k <= count; k++) {
      const p = [0, 1].map((j) => lerp(a[j], b[j], k / count))
      bar(ctx.metal, at(p, 0), at(p, top), 0.022, colour)
    }
  }
}
