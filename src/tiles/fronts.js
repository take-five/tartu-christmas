import { boxOf } from '../geo/Lookup.js'
import { closestOnSegment, inside } from '../geo/polygon.js'
import { EYE } from '../player/eye.js'

/** What a front is made of. Rods, signs and lamps are thin, and nobody looks through them into a house. */
const WALLS = ['plaster', 'brick', 'printed', 'window', 'wood']
/** A player stops 0.35 m from an outline. A wall that stands out by less than NEAR stays outside the 0.22 m that the camera leaves out. */
const [NEAR, FAR] = [0.12, 0.9]
/** A player comes a little nearer to a front than to an outline, so that narrow ways stay open. */
const SLIM = -0.1
/** Shorter pieces are details of a wall, in metres. The sides of a round column are longer. */
const SHORT = 0.05
/** Walls are cut at heights with this distance. A ledge a little above or below the eyes is as near as one at their height. */
const STEP = 0.15
/** A front stops only people whose floor is about as high as the ground there. */
const FLOOR = 1.5

/**
 * Obstacles for the walls that stand in front of the outline of their house, because a player beside the outline would stand in them
 * and see through the house. They come from the drawn triangles at the height of the eyes, so doors and passages stay open.
 * `figures` are left out: the page hides them when a room opens.
 */
export function frontColliders(parts, outlines, walk, figures = []) {
  const rings = outlines.map((ring) => ({ ring, box: boxOf(ring, FAR) }))
  const lines = new Map()
  const floors = new Map()
  const floorAt = (x, z) => {
    const key = `${Math.round(x * 2)},${Math.round(z * 2)}`
    if (!floors.has(key)) floors.set(key, walk(x, z))
    return floors.get(key)
  }
  for (const name of WALLS) {
    if (!parts[name]) continue
    const { position, normal, index } = parts[name].arrays
    const hidden = figures.flatMap(({ spans }) => (spans[name] ? [spans[name]] : []))
    for (let i = 0; i < index.length; i += 3) {
      const at = index[i] * 3
      if (Math.abs(normal[at + 1]) > 0.3 || hidden.some(([start, count]) => i >= start && i < start + count)) continue
      const heights = [0, 1, 2].map((k) => floorAt(position[index[i + k] * 3], position[index[i + k] * 3 + 2]))
      // Along a slope the eyes are at another height at each metre of a wall.
      for (let floor = Math.min(...heights) - STEP; floor <= Math.max(...heights) + STEP; floor += STEP) {
        const cut = cutAt(position, index, i, floor + EYE)
        for (const piece of cut ? pieces(cut) : []) {
          const middle = [(piece[0][0] + piece[1][0]) / 2, (piece[0][1] + piece[1][1]) / 2]
          if (Math.abs(floorAt(...middle) - floor) > STEP) continue
          const deep = standsOut(rings, middle, normal[at], normal[at + 2])
          if (deep) collect(lines, piece, normal[at], normal[at + 2], floor, deep)
        }
      }
    }
  }
  return [...lines.values()].flatMap(joined)
}

/** The two ends of a triangle at a height, or null. */
function cutAt(position, index, i, y) {
  const ends = []
  for (let k = 0; k < 3; k++) {
    const [a, b] = [index[i + k] * 3, index[i + ((k + 1) % 3)] * 3]
    const [ya, yb] = [position[a + 1] - y, position[b + 1] - y]
    if (ya < 0 === yb < 0) continue
    const t = ya / (ya - yb)
    ends.push([position[a] + (position[b] - position[a]) * t, position[a + 2] + (position[b + 2] - position[a + 2]) * t])
  }
  return ends.length === 2 ? ends : null
}

/** A long wall is not always parallel to the outline, so each metre has its own answer. */
function pieces([[ax, az], [bx, bz]]) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az))
  const at = (k) => [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]
  return Array.from({ length: n }, (_, k) => [at(k), at(k + 1)])
}

/** How far a place on a wall is in front of the nearest outline, or 0 when it is not a front. */
function standsOut(rings, [x, z], nx, nz) {
  let best = null
  for (const { ring, box: [x0, x1, z0, z1] } of rings) {
    if (x < x0 || x > x1 || z < z0 || z > z1) continue
    if (inside(ring, x, z)) return 0
    ring.forEach((a, i) => {
      const [cx, cz] = closestOnSegment(x, z, a, ring[(i + 1) % ring.length])
      const d = Math.hypot(x - cx, z - cz)
      if (!best || d < best.d) best = { d, faces: (x - cx) * nx + (z - cz) * nz > 0.7 * d }
    })
  }
  return best?.faces && best.d > NEAR && best.d < FAR ? best.d : 0
}

/** Pieces of one straight front share a key, so that a wall of many triangles becomes one obstacle. */
function collect(lines, cut, nx, nz, floor, deep) {
  const size = Math.hypot(nx, nz)
  ;[nx, nz] = [nx / size, nz / size]
  const out = cut[0][0] * nx + cut[0][1] * nz
  const key = `${Math.round(Math.atan2(nz, nx) * 50)},${Math.round(out * 20)}`
  if (!lines.has(key)) lines.set(key, { nx, nz, out, deep, spans: [] })
  const line = lines.get(key)
  line.deep = Math.min(line.deep, deep)
  const [a, b] = cut.map(([x, z]) => z * nx - x * nz).sort((p, q) => p - q)
  line.spans.push([a, b, floor])
}

function joined({ nx, nz, out, deep, spans }) {
  const long = []
  for (const [a, b, floor] of spans.sort((p, q) => p[0] - q[0])) {
    const last = long.at(-1)
    if (last && a < last[1] + 0.05 && Math.abs(floor - last[2]) < 1) last[1] = Math.max(last[1], b)
    else long.push([a, b, floor])
  }
  const at = (s) => [nx * out - nz * s, nz * out + nx * s]
  return long.filter(([a, b]) => b - a > SHORT).map(([a, b, floor]) => ({ from: at(a), to: at(b), r: SLIM, faces: [nx, nz], deep, y0: floor - FLOOR, y1: floor + FLOOR }))
}
