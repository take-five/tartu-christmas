import { DOORS } from '../bus/size.js'
import { closestOnSegment } from '../geo/polygon.js'
import { KERB } from '../people/network.js'
import { rng } from '../random.js'
import { stopFrame } from './furniture.js'

/**
 * A stop has its own axes: s ahead along the street, and d towards the street. In them, the side of a bus is at
 * SIDE and its front door at DOOR. `addStop` and tools/town/clearLanes.mjs put the sign and the shelter there.
 */
const [SIDE, DOOR] = [0.95, 0.88]
/** People step out of a bus onto this line, in metres from its side. */
const STEP = 0.75
export const doorPlaces = DOORS.map((z) => [DOOR - (z - DOORS[0]), SIDE - STEP])
/** Places for people who wait: in front of the bench of the shelter, and along the platform. */
const SHELTERED = [-1.25, -0.4, 0.45, 1.2].map((s) => [s, -1.45])
const OPEN = [3.1, 0.6, -0.3, -2.4, -3.3, -4.4, -5.4, -6.5].flatMap((s, i) => [[s, i % 2 ? -0.75 : -1.05], [s - 0.4, i % 2 ? -1.9 : -2.2]])
const APART = 0.75
const MOST = 8
/** The next path may be this far from the platform, in metres. */
const WAY = 24
const NEAREST = 12
const STRIDE = 0.25
const CLIMB = 0.4
/** Where people leave the platform when they walk along the street itself, and the distance to the middle of that street. */
const ENDS = [[4.3, -0.4], [-9.6, -0.4], [4.3, -1.6], [-9.6, -1.6]]
const STREET = 9

/**
 * Where people stand at a stop, and the point where they come from and go to: { slots, out }, or null.
 * Each point is [x, z, doors]. The bits of `doors` tell from which doors of a bus the way to it is free.
 * `free(x, z, y)` tells whether a body fits, and `pieces` are the walkable paths near the stop.
 */
export function platformOf(stop, pieces, { free, slim, terrain }) {
  const { ground, walk } = terrain
  const frame = stopFrame(stop, ground)
  const at = ([s, d]) => {
    const [x, , z] = frame.at(s, 0, d)
    return [x, z]
  }
  /** A straight way without obstacles and without a step. */
  const isOpen = (a, b) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STRIDE))
    let y = walk(...a, ground(...a) + 0.3)
    for (let i = 0; i <= n; i++) {
      const [x, z] = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]
      const floor = walk(x, z, y)
      if (Math.abs(floor - y) > CLIMB || !slim(x, z, floor)) return false
      y = floor
    }
    return true
  }
  const doors = doorPlaces.map(at)
  const from = [stop.x, stop.z]
  const depth = (p) => (p[0] - stop.x) * frame.n[0] + (p[1] - stop.z) * frame.n[1]
  const reached = (p) => doors.reduce((bits, door, i) => bits | (isOpen(door, p) ? 1 << i : 0), 0)
  const ways = pieces.flatMap(({ line, kind }) => line.slice(1).map((b, i) => {
    const p = closestOnSegment(...from, line[i], b)
    const along = Math.abs((b[0] - line[i][0]) * frame.r[0] + (b[1] - line[i][1]) * frame.r[1]) / Math.hypot(b[0] - line[i][0], b[1] - line[i][1])
    return { p, away: Math.hypot(p[0] - from[0], p[1] - from[1]), street: KERB.has(kind) && along > 0.8 }
  })).sort((a, b) => a.away - b.away)
  const paths = ways.filter(({ p, away, street }) => !street && away < WAY && depth(p) < SIDE - 0.3).slice(0, NEAREST).map(({ p }) => p)
  const ends = ways.some(({ street, away }) => street && away < STREET) ? ENDS.map(at) : []
  let out = null
  for (const p of [...paths, ...ends]) {
    const open = free(...p, ground(...p)) ? reached(p) : 0
    if (open > (out?.[2] ?? 0)) out = [...p, open]
    if (open === 7) break
  }
  if (!out) return null
  const random = rng(stop.id)
  const slots = []
  for (const place of [...(stop.shelter ? SHELTERED : []), ...OPEN]) {
    if (slots.length === MOST) break
    // On the open platform people do not stand in a row.
    const p = at([place[0] + random.range(-0.15, 0.15), place[1] + random.range(-0.15, 0.1)])
    if (!free(...p, ground(...p)) || slots.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < APART)) continue
    const open = reached(p)
    if (open && isOpen(p, out)) slots.push([...p, open])
  }
  return slots.length ? { slots, out } : null
}
