import { inside } from './polygon.js'

const HEADER = 5 * Int32Array.BYTES_PER_ELEMENT
const STEP_UP = 0.5

const boxOf = (ring) => {
  const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])]
  return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
}

/** A test for points inside a ring that rejects distant points quickly. */
function within(ring) {
  const [x0, x1, z0, z1] = boxOf(ring)
  return (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && inside(ring, x, z)
}

/** Position along a line as a share of its length, 0 to 1, at the nearest point. */
function share(line) {
  const parts = []
  let length = 0
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const size = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (size) parts.push({ a, dir: [(b[0] - a[0]) / size, (b[1] - a[1]) / size], size, start: length })
    length += size
  }
  return (x, z) => {
    let best = Infinity
    let along = 0
    for (const { a, dir, size, start } of parts) {
      const t = Math.max(0, Math.min(size, (x - a[0]) * dir[0] + (z - a[1]) * dir[1]))
      const d = Math.hypot(x - a[0] - dir[0] * t, z - a[1] - dir[1] * t)
      if (d < best) [best, along] = [d, start + t]
    }
    return along / length
  }
}

/** Height between values that are evenly spaced from t = 0 to t = 1. */
function between(heights, t) {
  const k = Math.min(heights.length - 2, Math.floor(t * (heights.length - 1)))
  return heights[k] + (heights[k + 1] - heights[k]) * (t * (heights.length - 1) - k)
}

function surface(ring, line, heights) {
  const [covers, along] = [within(ring), share(line)]
  return { covers, height: (x, z) => between(heights, along(x, z)) }
}

/**
 * The ground of the centre. `heights` is the ArrayBuffer of heights.bin and `city` is the parsed city.json.
 * It has no DOM use, because the city is also built in a Web Worker.
 */
export function createTerrain(heights, city) {
  const [x0, z0, step, nx, nz] = new Int32Array(heights, 0, 5)
  const grid = new Int16Array(heights, HEADER, nx * nz)
  const river = city.water.find((w) => w.kind === 'river')
  const inRiver = within(river.ring)
  const decks = city.decks.map((d) => surface(d.ring, [d.from, d.to], d.heights))
  const raised = [...decks, ...city.stairs.map((s) => surface(s.ring, s.line, [s.bottom, s.top]))]

  /** Like `ground`, but goes below the water level in the river. A mesh of `bed` cuts a flat water surface along the shoreline. */
  function bed(x, z) {
    const column = Math.max(0, Math.min(nx - 1, (x - x0) / step))
    const row = Math.max(0, Math.min(nz - 1, (z - z0) / step))
    const [c, r] = [Math.min(nx - 2, Math.floor(column)), Math.min(nz - 2, Math.floor(row))]
    const [s, t] = [column - c, row - r]
    const i = r * nx + c
    return ((grid[i] * (1 - s) + grid[i + 1] * s) * (1 - t) + (grid[i + nx] * (1 - s) + grid[i + nx + 1] * s) * t) / 100
  }

  /** Terrain height without bridges and stairs. The river is flat. */
  const ground = (x, z) => Math.max(river.level, bed(x, z))

  /** The highest surface that a person at height `fromY` can step on. */
  function walk(x, z, fromY) {
    const floor = ground(x, z)
    let best = floor <= fromY + STEP_UP ? floor : -Infinity
    for (const { covers, height } of raised) {
      if (!covers(x, z)) continue
      const y = height(x, z)
      if (y > best && y <= fromY + STEP_UP) best = y
    }
    return best === -Infinity ? floor : best
  }

  const water = (x, z) => inRiver(x, z) && !decks.some((d) => d.covers(x, z))

  return { ground, bed, walk, water, level: river.level, bounds: { x0, z0, x1: x0 + (nx - 1) * step, z1: z0 + (nz - 1) * step, step } }
}
