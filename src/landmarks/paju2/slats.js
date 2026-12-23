import { rgb } from '../../geo/MeshBuilder.js'
import { face } from '../parts/building.js'

export const SLAT = rgb('#3a3d43')
const STEP = 0.62

/**
 * Horizontal steel slats on posts before a wall, from `x0` to `x1` for a viewer. They end below `top(x)`.
 * `free` are doors and windows [x0, x1, y0, y1] that they leave open.
 */
export function slats(ctx, wall, [x0, x1], [y0, top], { far, free = [], bay = 5, posts = 0 }) {
  const count = Math.max(1, Math.round((x1 - x0) / bay))
  const width = (x1 - x0) / count
  const s = (x) => wall.length - x
  for (let i = 0; i < count; i++) {
    const [a, b] = [x0 + i * width, x0 + (i + 1) * width]
    const high = Math.min(top(a), top(b))
    for (let y = y0; y < high - 0.1; y += STEP * (far ? 2 : 1)) {
      const holes = free.filter((f) => f[2] < y + 0.16 && f[3] > y).sort((p, q) => p[0] - q[0])
      let from = a
      for (const [l, r] of [...holes, [b, b]]) {
        const to = Math.min(b, Math.max(from, l))
        if (to - from > 0.05) far ? face(ctx.metal, wall, s(to), s(from), y, y + 0.3, SLAT, 0.06) : ctx.metal.box(wall, s(to), s(from), y, y + 0.16, 0.1, 0.16, SLAT, { back: posts > 0 })
        from = Math.max(from, Math.min(b, r))
      }
    }
    if (free.some((f) => f[0] < a && f[1] > a)) continue
    if (far && !posts) face(ctx.metal, wall, s(a + 0.05), s(a - 0.05), Math.min(y0 - 0.6, top(a)), top(a) + posts, SLAT, 0.03)
    else ctx.metal.box(wall, s(a + 0.05), s(a - 0.05), Math.min(y0 - 0.6, top(a)), top(a) + posts, 0.02, 0.1, SLAT, { back: posts > 0 })
  }
}
