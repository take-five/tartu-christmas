import { OFFICE } from '../../city/facade/glass.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { joined, roomLights } from './building.js'

const FRAME = rgb('#23282c')
const LAMP = [1.5, 1.65, 1.55]

/** Height of a line that bends at the given places, as [[s, y], ...]. */
export const along = (line) => (s) => {
  const i = Math.min(Math.max(1, line.findIndex(([at]) => at >= s)), line.length - 1)
  const k = s > line.at(-1)[0] ? line.length - 1 : i
  const [[a, p], [b, q]] = [line[k - 1], line[k]]
  return p + ((q - p) * (s - a)) / (b - a)
}

/**
 * One row of glass from the left end `s0` to `s1`, for a wall from `fromLeft`. `top` is a height or a line of `along`,
 * because some roofs slope. Rooms are several panes wide. `lamps` shows the square lamps on the ceiling of lit offices,
 * and `strip` a line of light below the ceiling. `office` has pale rooms, and `behind` is as in `curtain`, for a level top.
 */
export function ribbon(ctx, wall, { s0, s1, y0, top, bay = 1.4, d = 0, random, lit = 0.35, levels, run = 4, office = false, shelves = !office, behind, lamps, strip, colour = FRAME, far }) {
  const high = typeof top === 'number' ? () => top : top
  const bays = Math.max(1, Math.round((s1 - s0) / bay))
  const w = (s1 - s0) / bays
  const n = [wall.n[0], 0, wall.n[1]]
  // Each bay of an office shows another part of the room.
  const rooms = roomLights(bays, { random, lit, levels, run, drapes: false, shelves, behind })
  const pieces = behind ? joined(rooms) : rooms.map((room, k) => [room, k, k + 1])
  pieces.forEach(([{ seed, level }, k, end]) => {
    const [a, b] = [s0 + k * w, s0 + end * w]
    const [ya, yb] = [high(a), high(b)]
    const most = Math.max(ya, yb)
    const v = (y) => (y - y0) / (most - y0)
    ctx.window.poly([wall.at(a, y0, d), wall.at(b, y0, d), wall.at(b, yb, d), wall.at(a, ya, d)], n, [1, 1, 1], [[0, 0], [1, 0], [1, v(yb)], [0, v(ya)]], [b - a, most - y0, office ? OFFICE + ((seed + k * 0.37) % 1) : seed, level])
    const place = random()
    if (level < 0.1) return
    const quad = (u0, u1, v0, v1) => {
      const low = Math.min(ya, yb) - y0
      ctx.glow.poly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, t]) => wall.at(a + u * w, y0 + t * low, d + 0.015)), n, LAMP.map((c) => c * level))
    }
    if (strip) quad(0.04, 0.96, 0.86, 0.96)
    else if (lamps && place < 0.6) {
      quad(0.12 + place * 0.4, 0.42 + place * 0.4, 0.68, 0.84)
      if (!far && place < 0.35) quad(0.5 - place, 0.74 - place, 0.42, 0.54)
    }
  })
  if (far) return
  for (let k = 0; k <= bays; k++) {
    const s = s0 + k * w
    ctx.metal.box(wall, s - 0.025, s + 0.025, y0, high(s), d, d + 0.06, colour)
  }
}
