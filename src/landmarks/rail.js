import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { wound } from './classic.js'

const SNOW = rgb('#c9d2e0')

/**
 * Fence or railing along a line of points. It follows the ground. `rails` are heights of
 * the horizontal bars, `postThick` is half the width of a post, and `step` is the distance between the upright bars.
 */
export function fence(ctx, site, line, { high = 1, rails = [0.12, high], step = 0, post = 2.4, thick = 0.02, postThick = thick * 1.6, colour, near, closed = false, collide = true, builder = ctx.metal }) {
  const points = closed ? [...line, line[0]] : line
  for (let k = 1; k < points.length; k++) {
    const [a, b] = [points[k - 1], points[k]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const r = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    const wall = wallFrame(a, r, [r[1], -r[0]])
    const y = (s) => site.ground(a[0] + r[0] * s, a[1] + r[1] * s)
    const n = Math.max(1, Math.round(length / post))
    for (let i = 0; i < n; i++) {
      const [s0, s1] = [(length * i) / n, (length * (i + 1)) / n]
      const [h0, h1] = [y(s0), y(s1)]
      builder.box(wall, s0 - postThick, s0 + postThick, h0 - 0.2, h0 + high + 0.06, -postThick, postThick, colour, { back: true })
      const bar = (h, t) => {
        for (const [d, sign] of [[t, 1], [-t, -1]]) builder.poly([wall.at(s0, h0 + h - t, d), wall.at(s1, h1 + h - t, d), wall.at(s1, h1 + h + t, d), wall.at(s0, h0 + h + t, d)], [wall.n[0] * sign, 0, wall.n[1] * sign], colour)
      }
      for (const h of rails) bar(h, thick)
      const top = Math.max(...rails)
      ctx.snow.poly([wall.at(s0, h0 + top + thick, -thick - 0.01), wall.at(s1, h1 + top + thick, -thick - 0.01), wall.at(s1, h1 + top + thick, thick + 0.01), wall.at(s0, h0 + top + thick, thick + 0.01)], [0, 1, 0], SNOW)
      if (step && near) for (let s = s0 + step; s < s1 - step / 2; s += step) {
        const h = h0 + ((h1 - h0) * (s - s0)) / (s1 - s0)
        for (const sign of [1, -1]) builder.poly([wall.at(s - thick / 2, h, 0), wall.at(s + thick / 2, h, 0), wall.at(s + thick / 2, h + high, 0), wall.at(s - thick / 2, h + high, 0)], [wall.n[0] * sign, 0, wall.n[1] * sign], colour)
      }
    }
    if (collide) ctx.colliders.push({ ring: wound([wall.at(0, 0, 0.08), wall.at(0, 0, -0.08), wall.at(length, 0, -0.08), wall.at(length, 0, 0.08)].map(([x, , z]) => [x, z])) })
  }
}
