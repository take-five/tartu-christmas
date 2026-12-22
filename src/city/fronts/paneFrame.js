import { bar } from '../facade/windows.js'

/** The outer frame and one post and rail in front of a pane. */
export function paneFrame(ctx, wall, [s0, s1, y0, y1], d, colour) {
  const [k, m, h] = [0.07, (s0 + s1) / 2, y0 + (y1 - y0) * 0.7]
  for (const [a, b, c, e] of [[s0, s0 + k, y0, y1], [s1 - k, s1, y0, y1], [s0, s1, y0, y0 + k], [s0, s1, y1 - k, y1], [m - 0.04, m + 0.04, y0, y1], [s0, s1, h - 0.03, h + 0.03]]) bar(ctx.paint, wall, a, b, c, e, d, d + 0.04, colour)
}
