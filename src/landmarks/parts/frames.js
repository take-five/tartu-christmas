import { wallFrame } from '../../geo/MeshBuilder.js'
import { pane } from './building.js'
import { facing } from './windowWall.js'

/** The same wall with positions that count the other way. */
export const flipped = (wall) => ({ ...wall, r: wall.r.map((v) => -v), at: (s, y, d = 0) => wall.at(-s, y, d) })

/** Frame inside another one: it starts at (s, d) and looks along `out`, which is [along, outwards] in the outer frame. */
export function within(frame, s, d, [u, v]) {
  const [x, , z] = frame.at(s, 0, d)
  const world = (a, b) => [frame.r[0] * a + frame.n[0] * b, frame.r[1] * a + frame.n[1] * b]
  return wallFrame([x, z], world(v, -u), world(u, v))
}

/** A window pane in a frame of either direction. The room behind it needs positions that count against the view. */
export function glass(ctx, wall, s0, s1, y0, y1, seed, level, d = 0) {
  const right = wall.r[0] * wall.n[1] - wall.r[1] * wall.n[0] > 0
  if (right) pane(ctx, flipped(wall), -s1, -s0, y0, y1, seed, level, d)
  else pane(ctx, wall, s0, s1, y0, y1, seed, level, d)
}

/** The same wall with positions from the left end for a person who looks at it from outside. */
export const fromLeft = (wall) => (wall.r[0] * wall.n[1] - wall.r[1] * wall.n[0] > 0 ? wall : { ...wall, r: wall.r.map((v) => -v), at: (s, y, d = 0) => wall.at(wall.length - s, y, d) })

/** A wall between two places [x, z] for a viewer outside. `s` counts from its left end, and in `raw` from its right end, as `windowWall` needs it. */
export function leftToRight(left, right) {
  const raw = facing(left, right, 0)
  return { ...fromLeft(raw), raw }
}
