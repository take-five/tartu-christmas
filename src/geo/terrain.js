import { Cuttings } from '../parking/Cuttings.js'
import { Banks, NEAR } from '../river/Banks.js'
import { Ponds } from './Ponds.js'
import { insideOf } from './polygon.js'

const HEADER = 5 * Int32Array.BYTES_PER_ELEMENT
const STEP_UP = 0.5
/** Ground of a landmark that lies lower than in the survey, because the grid is too coarse for a wall between two levels. */
function level(grid, grades, { x0, z0, step, nx, nz }) {
  for (const { ring, height } of grades) {
    const covers = insideOf(ring)
    const [xs, zs] = [0, 1].map((k) => ring.map((p) => p[k]))
    const span = (values, from, count) => [Math.max(0, Math.ceil((Math.min(...values) - from) / step)), Math.min(count - 1, Math.floor((Math.max(...values) - from) / step))]
    const [[c0, c1], [r0, r1]] = [span(xs, x0, nx), span(zs, z0, nz)]
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const [x, z] = [x0 + c * step, z0 + r * step]
      if (covers(x, z)) grid[r * nx + c] = Math.min(grid[r * nx + c], Math.round(height(x, z) * 100))
    }
  }
}

/** Length of the bank that is filled in front of a bridge. */
const BANK = 8
const ABUTMENT = 2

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

function deckSurface(ring, line, heights) {
  const [covers, along] = [insideOf(ring), share(line)]
  return { covers, height: (x, z) => between(heights, along(x, z)) }
}

/**
 * The ground model is cut away under a bridge and for some metres in front of it.
 * The banks are filled up to the deck, or a person would walk under the bridge. Where a
 * promenade goes under the bridge, the fill ends inside the abutment.
 */
function raiseBanks(grid, banks, { x0, z0, step, nx, nz }, { from, to, width, heights }) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const dir = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
  for (const [end, sign, level] of [[from, 1, heights[0]], [to, -1, heights.at(-1)]]) {
    const [c, r] = [Math.round((end[0] - x0) / step), Math.round((end[1] - z0) / step)]
    const reach = Math.ceil((width / 2 + BANK) / step) + 1
    for (let k = Math.max(0, r - reach); k <= Math.min(nz - 1, r + reach); k++) {
      for (let i = Math.max(0, c - reach); i <= Math.min(nx - 1, c + reach); i++) {
        const [dx, dz] = [x0 + i * step - end[0], z0 + k * step - end[1]]
        const along = (dx * dir[0] + dz * dir[1]) * sign
        if (along < -BANK || along > (banks.at(x0 + i * step, z0 + k * step) ? 0.9 : 2.5) || Math.abs(dz * dir[0] - dx * dir[1]) > width / 2 + 1.5) continue
        grid[k * nx + i] = Math.max(grid[k * nx + i], Math.round(level * 100) - 3)
      }
    }
  }
}

/** The floor of a bridge goes on over its abutments, because the grid of the ground is too coarse for their edge. */
function withEnds({ ring, from, to }) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const [dx, dz] = [((to[0] - from[0]) / length) * ABUTMENT, ((to[1] - from[1]) / length) * ABUTMENT]
  const isStart = ([x, z]) => (x - from[0]) * dx + (z - from[1]) * dz < (length * ABUTMENT) / 2
  return ring.map(([x, z]) => (isStart([x, z]) ? [x - dx, z - dz] : [x + dx, z + dz]))
}

/**
 * The ground of the centre. `city.floors` are more places to walk on: { covers(x, z), height(x, z) }, and `city.ice` is such a place on the river. `heights` is the ArrayBuffer of heights.bin and `city` is the parsed city.json.
 * `city.grades` are places where a landmark lowers the ground: { ring, height(x, z) }.
 * `city.cellars` are outlines without ground, because a room there lies lower than the street or than the ground of the survey below its house.
 * It has no DOM use, because the city is also built in a Web Worker.
 */
export function createTerrain(heights, city) {
  const [x0, z0, step, nx, nz] = new Int32Array(heights, 0, 5)
  const grid = new Int16Array(heights, HEADER, nx * nz).slice()
  level(grid, city.grades ?? [], { x0, z0, step, nx, nz })
  const river = city.water.find((w) => w.kind === 'river')
  const ponds = new Ponds(city.water)
  ponds.level(grid, { x0, z0, step, nx, nz })
  const banks = new Banks(city.quays ?? [])
  const behind = banks.level(grid, { x0, z0, step, nx, nz }, river.level)
  for (const deck of city.decks) if (deck.landmark && !deck.flat) raiseBanks(grid, banks, { x0, z0, step, nx, nz }, deck)
  const cuttings = new Cuttings(city.carParks ?? [], city.cellars)
  cuttings.level(grid, { x0, z0, step, nx, nz })
  const inRiver = insideOf(river.ring)
  const decks = city.decks.map((d) => deckSurface(d.landmark && !d.flat ? withEnds(d) : d.ring, [d.from, d.to], d.heights))
  const raised = [...decks, ...city.stairs.map((s) => deckSurface(s.ring, s.line, [s.bottom, s.top])), ...(city.floors ?? []), ...(city.ice ? [city.ice] : []), ...cuttings.ramps.map((r) => ({ covers: r.isBelowGround, height: surface }))]

  function bilinear(x, z, at) {
    const column = Math.max(0, Math.min(nx - 1, (x - x0) / step))
    const row = Math.max(0, Math.min(nz - 1, (z - z0) / step))
    const [c, r] = [Math.min(nx - 2, Math.floor(column)), Math.min(nz - 2, Math.floor(row))]
    const [s, t] = [column - c, row - r]
    const i = r * nx + c
    return ((at(i) * (1 - s) + at(i + 1) * s) * (1 - t) + (at(i + nx) * (1 - s) + at(i + nx + 1) * s) * t) / 100
  }

  /** The land as if it went on behind the wall of a quay. Only for places close to a quay. */
  const land = (x, z) => bilinear(x, z, (i) => behind.get(i) ?? grid[i])

  /** Like `bed`, but without the ramps and tunnels of the car parks. */
  function surface(x, z) {
    const natural = bilinear(x, z, (i) => grid[i])
    const edge = banks.at(x, z)
    if (!edge || Math.abs(edge.d) > NEAR) return natural
    return edge.d < 0 ? Math.min(natural, river.level - 0.3) : land(x, z)
  }

  /** Like `ground`, but goes below the water level in the river. A mesh of `bed` cuts a flat water surface along the shoreline. */
  const bed = (x, z) => cuttings.floor(x, z) ?? surface(x, z)

  const ice = (x, z) => ponds.ice(x, z)

  /** Terrain height without bridges and stairs. The river and the ponds are flat. */
  const ground = (x, z) => Math.max(river.level, bed(x, z), ice(x, z))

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

  const water = (x, z) => inRiver(x, z) && !city.ice?.covers(x, z) && !decks.some((d) => d.covers(x, z)) && !(banks.at(x, z)?.built && banks.at(x, z).d >= 0)

  return { ground, bed, ice, ponds: ponds.list, surface, land, banks, cuttings, walk, water, level: river.level, bounds: { x0, z0, x1: x0 + (nx - 1) * step, z1: z0 + (nz - 1) * step, step } }
}
