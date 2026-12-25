import { leftToRight } from './frames.js'

const cut = (ranges, [a, b]) => ranges.flatMap(([p, q]) => [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([u, v]) => v - u > 0.02))

/** A plan with right angles, from the left end of its front to the right end [x, z]. `u` runs along the front and `v` into the depth. */
export function planFrame(left, right) {
  const l = Math.hypot(right[0] - left[0], right[1] - left[1])
  const r = [(right[0] - left[0]) / l, (right[1] - left[1]) / l]
  return (u, v) => [left[0] + r[0] * u + r[1] * v, left[1] + r[1] * u - r[0] * v]
}

export const ringOf = (at, { u: [u0, u1], v: [v0, v1] }) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map((p) => at(...p))

/**
 * The parts of the walls of a block { u, v, y } that no other block hides, as { side, wall, a, b, y0, y1, s0 }. `side` is the direction it looks
 * to in the plan: 'front', 'right', 'back' or 'left'. The places a and b count from the left end of the whole side for a viewer.
 */
export function openSides(at, block, all) {
  const { u: [u0, u1], v: [v0, v1] } = block
  const sides = [
    ['front', [u0, v0], [u1, v0], 'v', v0, 1], ['right', [u1, v0], [u1, v1], 'u', u1, 0],
    ['back', [u1, v1], [u0, v1], 'v', v1, 0], ['left', [u0, v1], [u0, v0], 'u', u0, 1],
  ]
  return sides.flatMap(([side, p, q, axis, line, end]) => {
    const along = axis === 'v' ? 'u' : 'v'
    const k = along === 'u' ? 0 : 1
    const place = (t) => Math.abs(t - p[k])
    const [low, high] = [Math.min(p[k], q[k]), Math.max(p[k], q[k])]
    const near = all.filter((o) => o !== block && Math.abs(o[axis][end] - line) < 0.05 && o[along][0] < high - 0.02 && o[along][1] > low + 0.02)
    const stops = [...new Set([low, high, ...near.flatMap((o) => o[along]).filter((t) => t > low && t < high)])].sort((a, b) => a - b)
    const wall = leftToRight(at(...p), at(...q))
    return stops.slice(1).flatMap((t1, i) => {
      const t0 = stops[i]
      const hidden = near.filter((o) => o[along][0] < t1 - 0.02 && o[along][1] > t0 + 0.02)
      const [a, b] = [place(t0), place(t1)].sort((m, n) => m - n)
      return hidden.reduce((ranges, o) => cut(ranges, o.y), [block.y]).map(([y0, y1]) => ({ side, wall, a, b, y0, y1 }))
    })
  })
}
