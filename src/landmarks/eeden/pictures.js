import { inside } from '../../geo/polygon.js'

// The golden walls have round holes with lamps behind them. The holes are larger or smaller and show trees and animals.
// These pictures are our own drawings after photos. Each one is a function of a place in metres: `u` from the middle, `v` above its foot.
/** Distance between two holes, measured in a photo. */
export const PITCH = 0.21

const ellipse = (u, v, cx, cy, rx, ry) => ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 < 1
const polygon = (...points) => (u, v) => inside(points, u, v)
const any = (...shapes) => (u, v) => shapes.some((shape) => shape(u, v))
const trunk = (top, width = 0.2) => (u, v) => Math.abs(u) < width && v < top

/** Leaves of a palm around its top at the height `y`. */
const leaves = (y, r, count = 11) => (u, v) => {
  const [dy, far] = [v - y, Math.hypot(u, v - y)]
  if (far < r * 0.3) return true
  const wave = Math.cos(Math.atan2(dy, u) * count)
  return far < r * (dy < 0 ? 0.88 : 1) && wave > 1.6 * (far / r) - 0.9
}
export const palm = (height, r = 1.6) => any(leaves(height - r, r), trunk(height - r, 0.12))
export const shrubPalm = (height, r) => any(leaves(height - r, r, 13), trunk(height - r, 0.25))
/** Branches of a conifer in layers, each wider than the one above it. */
export const conifer = (height, half, layers = 5) => any(trunk(height, 0.12), (u, v) => {
  const down = (height - v) / (height * 0.86)
  if (down < 0 || down > 1) return false
  const layer = (down * layers) % 1
  return Math.abs(u) < half * (0.12 + 0.88 * down) * (0.45 + 0.55 * layer) + 0.1
})
/** Tall tree with leaves in flat groups. */
const GROUPS = [[0.1, 0.93, 0.5, 0.07], [-0.15, 0.84, 0.75, 0.05], [0.35, 0.76, 0.65, 0.06], [-0.45, 0.68, 0.55, 0.05], [0.5, 0.62, 0.5, 0.05], [-0.1, 0.55, 0.45, 0.035], [-0.6, 0.5, 0.4, 0.045], [0.55, 0.46, 0.35, 0.03]]
export const tree = (height, half) => any(trunk(height * 0.9, 0.12), ...GROUPS.map(([x, y, w, h]) => (u, v) => ellipse(u, v, x * half, y * height, w * half, h * height)))
/** Tree with one round crown. */
export const roundTree = (height, half) => any(trunk(height * 0.6, 0.12), (u, v) => ellipse(u, v, 0, height * 0.78, half, height * 0.24), (u, v) => ellipse(u, v, half * 0.3, height * 0.6, half * 0.8, height * 0.14))
/** Stems that spread from one place in the ground. */
export const fan = (height, half, stems = 7) => (u, v) => {
  const a = (Math.atan2(u / half, v / height + 0.05) / (Math.PI / 2)) * (stems / 1.7)
  return Math.hypot(u / half, v / height) < 1 && Math.abs(a - Math.round(a)) < 0.12 + 0.12 / (v + 0.3)
}
export const bush = (height, half) => (u, v) => ellipse(u, v, 0, 0, half, height)

export const giraffe = any(
  polygon([-2.7, 6.9], [-2.2, 7.2], [-1.9, 7.9], [-1.7, 7.2], [-1, 6.2], [-0.2, 5.2], [0.7, 4.7], [1.7, 4.1], [2.4, 3.5], [2.6, 2.6], [1.9, 2.7], [0.7, 2.7], [0, 2.6], [0, 3.8], [-0.6, 4.6], [-1.3, 5.6], [-1.9, 6.7], [-2.6, 6.6]),
  polygon([0, 2.8], [0.65, 2.8], [-0.3, 0], [-0.6, 0]), polygon([0.6, 2.8], [0.9, 2.8], [0.95, 0], [0.7, 0]),
  polygon([1.8, 2.8], [2.2, 2.8], [2.1, 0], [1.85, 0]), polygon([2.25, 2.8], [2.6, 2.8], [2.75, 0], [2.5, 0]),
)
export const elephant = any(
  polygon([-2.5, 4.9], [-2.2, 4.9], [-2.1, 3.6], [-1.7, 3.9], [-0.9, 4.1], [-0.3, 3.6], [0.9, 3.9], [1.7, 3.5], [2.1, 2.7], [2.1, 1.6], [-0.9, 1.6], [-1, 2.3], [-1.7, 2.2], [-2.3, 2.6], [-2.5, 3.6]),
  polygon([-1, 1.8], [-0.3, 1.8], [-0.35, 0], [-0.9, 0]), polygon([1.2, 1.8], [2.1, 1.8], [2, 0], [1.4, 0]), polygon([0.5, 1.8], [0.9, 1.8], [0.9, 0], [0.6, 0]),
)
/** Monkey with a long tail that is bent over its back. */
export const monkey = any(
  polygon([-0.6, 1.8], [1.2, 2.2], [1.7, 2.1], [1.7, 1.5], [1, 1.2], [-0.5, 1.1]), polygon([-0.6, 1.4], [-0.2, 1.4], [-0.3, 0], [-0.6, 0]), polygon([0.9, 1.4], [1.2, 1.4], [1.2, 0], [0.95, 0]),
  (u, v) => Math.abs(Math.hypot((u + 0.55) / 1.05, (v - 2.35) / 1.05) - 1) < 0.14 && !(u > 0.1 && v < 2.7) && v > 1.5,
)
export const heron = any(
  polygon([-1.3, 3.6], [-0.8, 3.7], [-0.7, 2.7], [-0.3, 2.2], [0.8, 2], [1.4, 1.6], [0.7, 1.2], [-0.3, 1.2], [-0.9, 1.8], [-1, 3.2]), polygon([-0.1, 1.4], [0.15, 1.4], [0.1, 0], [-0.1, 0]), polygon([0.4, 1.4], [0.65, 1.4], [0.6, 0], [0.4, 0]),
)
export const deer = any(
  polygon([-1.4, 1.5], [-1.2, 2.5], [0.5, 2.3], [0.9, 3.2], [1.6, 3], [1.4, 2.4], [1.1, 1.4]), polygon([-1.4, 1.7], [-1, 1.7], [-1.1, 0], [-1.35, 0]), polygon([0.7, 1.7], [1.1, 1.7], [1, 0], [0.75, 0]),
  polygon([0.95, 3.1], [1.15, 3.1], [0.8, 4.2], [0.6, 4.2]), polygon([1.2, 3.1], [1.4, 3.1], [1.7, 4.1], [1.5, 4.1]),
)
export const parrot = polygon([-1.4, 4.6], [-0.8, 5], [0, 4.7], [0.9, 3.6], [1.4, 2.2], [1.5, 0.4], [1.1, 0.4], [0.6, 1.4], [-0.3, 2.2], [-0.8, 3.2], [-0.9, 4.2])
export const bird = polygon([-1.2, 1.5], [-0.1, 1.6], [0.4, 2], [1.2, 1], [0.5, 1.1], [0.2, 0.2], [-0.1, 0], [-0.3, 0.9])

/**
 * The holes of a wall [x0, x1] that is `top` high, as [s, y, size] with sizes from 0 to 1. A figure is [shape, s, v, 1 or -1 for its direction].
 * Two rows of large holes run along the ground. `closed` are places [x0, x1, y1] without holes, for the doors.
 */
export function holes({ x0, x1, top, figures, closed = [] }) {
  const out = []
  const shown = (s, y) => figures.some(([shape, at, v = 0, turn = 1]) => Math.abs(s - at) < 4 && y >= v && shape((s - at) * turn, y - v))
  const columns = Math.floor((x1 - x0 - 0.3) / PITCH)
  for (let i = 0; i < columns; i++) {
    const s = x0 + 0.25 + i * PITCH
    for (let y = 0.2; y < top; y += PITCH) {
      if (closed.some(([a, b, high]) => s > a - 0.1 && s < b + 0.1 && y < high + 0.1)) continue
      const row = Math.round((y - 0.2) / PITCH)
      if (row < 2) out.push([s, y, row ? 0.8 : 1])
      else if (shown(s, y)) {
        const around = [[PITCH, 0], [-PITCH, 0], [0, PITCH], [0, -PITCH]].filter(([a, b]) => shown(s + a, y + b)).length
        out.push([s, y, 0.5 + around * 0.125])
      }
    }
  }
  return out
}
