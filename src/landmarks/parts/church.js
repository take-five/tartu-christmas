import { faceNormal } from '../../city/building.js'
import { across, loft, mirrored, saddleRoof } from '../masonry.js'
import { steps } from './span.js'

/**
 * Walls that look to the four sides of a church. `d` counts outwards from the origin of the axis frame. For a place `s, d` in
 * that frame, the position along the wall is s on the left side, -s on the right, d on the front and -d on the back.
 */
export const sidesOf = (frame) => ({ left: frame, right: mirrored(frame), back: across(frame), front: mirrored(across(frame)) })

/** The same wall, `depth` metres further out. */
export const ahead = (wall, depth) => ({ ...wall, at: (s, y, d = 0) => wall.at(s, y, d + depth) })

const corners = (count) => Array.from({ length: count }, (_, k) => ((k + 0.5) / count) * Math.PI * 2)

/** Corners of an upright octagon around a place in an axis frame. `r` is the distance to its corners. */
export const eightAt = (frame, s, d, r, y) => corners(8).map((a) => frame.at(s + Math.cos(a) * r, y, d - Math.sin(a) * r))

/** The walls of an upright shape with equal sides, in the form of wall frames with a length. `r` is the distance to its corners. */
export function roundWalls(frame, s, d, r, count) {
  const ring = corners(count).map((a) => frame.at(s + Math.cos(a) * r, 0, d - Math.sin(a) * r))
  return ring.map((a, i) => {
    const b = ring[(i + 1) % count]
    const length = Math.hypot(b[0] - a[0], b[2] - a[2])
    const dir = [(b[0] - a[0]) / length, (b[2] - a[2]) / length]
    const n = [dir[1], -dir[0]]
    return { r: dir, n, length, at: (u, y, e = 0) => [a[0] + dir[0] * u + n[0] * e, a[1] + y, a[2] + dir[1] * u + n[1] * e] }
  })
}

export const eightWalls = (frame, s, d, r) => roundWalls(frame, s, d, r, 8)

/** Eight-sided spire that starts at a ring with corners at `r`. */
export const eightSpire = (builder, frame, s, d, r, y, tip, colour) => loft(builder, [eightAt(frame, s, d, r, y), eightAt(frame, s, d, 0.06, tip)], colour)

/** Small gable that stands on a wall, with a roof that runs back into a spire or a steep roof. */
export function gablet(ctx, wall, s, width, y, rise, { colour, roof, depth = 0.12, back = 1.5, over = 0.18 }) {
  const out = [wall.n[0], 0, wall.n[1]]
  ctx.plaster.poly([wall.at(s - width / 2, y, depth), wall.at(s + width / 2, y, depth), wall.at(s, y + rise, depth)], out, colour)
  saddleRoof(ctx.paint, wall, s, width + over * 2, y - (over * 2 * rise) / width, rise + (over * 2 * rise) / width + 0.08, -back, depth + over, roof)
}

/** Four-sided pyramid on a square, for pinnacles. */
export function pyramid(builder, frame, s, d, half, y, rise, colour) {
  const at = (k, h) => frame.at(s + half * [-1, 1, 1, -1][k], h, d + half * [1, 1, -1, -1][k])
  const tip = frame.at(s, y + rise, d)
  for (let k = 0; k < 4; k++) {
    const points = [at(k, y), at((k + 1) % 4, y), tip]
    const n = faceNormal(points)
    builder.poly(points, n[1] < 0 ? n.map((v) => -v) : n, colour)
  }
}

/** Row of small arches below a cornice. They are dark, because the wall behind them lies in shadow. */
export function corbels(builder, wall, s0, s1, y, height, spacing, colour, d = 0.02) {
  const count = Math.max(1, Math.round((s1 - s0) / spacing))
  const step = (s1 - s0) / count
  const out = [wall.n[0], 0, wall.n[1]]
  for (const s of steps(s0 + step / 2, s1 - step / 2, count - 1 || 1).slice(0, count)) {
    const w = step * 0.3
    builder.poly([wall.at(s - w, y, d), wall.at(s + w, y, d), wall.at(s + w, y + height * 0.7, d), wall.at(s, y + height, d), wall.at(s - w, y + height * 0.7, d)], out, colour)
  }
}
