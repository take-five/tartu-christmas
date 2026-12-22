// Fills the short gaps that the lidar has in a road where a tunnel for pedestrians leads under it.
// Usage: node tools/town/levelRoads.mjs   (after finish.mjs and rides.py, before clearLanes.mjs)
import { readFileSync, writeFileSync } from 'node:fs'
import { buildTrack } from '../../src/bus/Track.js'
import { CHUNK } from '../../src/town/Chunk.js'
import { unpack } from '../../src/town/heights.js'
import { index, loadTown } from '../../test/town/town.js'

const folder = new URL('../../public/town/', import.meta.url)
const rides = JSON.parse(readFileSync(new URL('rides.json', folder)))
const { terrain } = loadTown(...index.chunks)
const [STEP, UNIT, BASE] = [4, 0.02, 90]
const NODES = CHUNK / STEP + 3
/** A gap is at most this long, and at least this deep, in metres. */
const [LONGEST, DEEP] = [34, 0.2]
/** A real road has no slope like this. It tells a gap from a valley. */
const STEEP = 0.12
/** Half of the road, and the slope beside it. */
const [HALF, BANK] = [6, 0.45]

/** The greatest or least value in a window to both sides. */
const over = (list, reach, pick) => list.map((_, i) => pick(...list.slice(Math.max(0, i - reach), i + reach + 1)))

const goals = new Map()
const filled = new Set()
for (const pattern of rides.patterns) {
  const track = buildTrack(rides.edges, pattern)
  const now = Array.from(track.x, (x, i) => (track.deck[i] ? terrain.walk(x, track.z[i], 1e3) : terrain.ground(x, track.z[i])))
  const whole = over(over(now, LONGEST / 2, Math.max), LONGEST / 2, Math.min)
  const steep = over(now.map((y, i) => Math.abs((now[i + 4] ?? y) - y) / 4), LONGEST / 2, Math.max)
  now.forEach((y, i) => {
    if (track.deck[i] || whole[i] - y < DEEP || steep[i] < STEEP) return
    filled.add(`${Math.round(track.x[i] / 40) * 40},${Math.round(track.z[i] / 40) * 40}`)
    const [cx, cz] = [Math.round(track.x[i] / STEP), Math.round(track.z[i] / STEP)]
    for (let a = cx - 3; a <= cx + 3; a++) for (let b = cz - 3; b <= cz + 3; b++) {
      const away = Math.hypot(a * STEP - track.x[i], b * STEP - track.z[i])
      const goal = whole[i] - Math.max(0, away - HALF) * BANK
      goals.set(`${a},${b}`, Math.max(goals.get(`${a},${b}`) ?? -Infinity, goal))
    }
  })
}

const ALPHABET = Array.from({ length: BASE + 3 }, (_, i) => i + 35).filter((c) => c !== 92).slice(0, BASE).map((c) => String.fromCharCode(c))
/** The other direction of `unpack`. */
function pack(grid) {
  let out = ''
  for (let k = 0, i = 0; k < NODES; k++) for (let c = 0; c < NODES; c++, i++) {
    const rest = grid[i] - (c ? grid[i - 1] : 0) - (k ? grid[i - NODES] : 0) + (c && k ? grid[i - NODES - 1] : 0)
    const n = rest < 0 ? -2 * rest - 1 : 2 * rest
    out += n < BASE ? ALPHABET[n] : `~${ALPHABET[Math.floor(n / BASE / BASE)]}${ALPHABET[Math.floor(n / BASE) % BASE]}${ALPHABET[n % BASE]}`
  }
  return out
}

let raised = 0
for (const [cx, cz] of index.chunks) {
  const file = new URL(`${cx}_${cz}.json`, folder)
  const data = JSON.parse(readFileSync(file))
  const grid = Array.from(unpack(data.heights, NODES, NODES), (y) => Math.round(y / UNIT))
  if (pack(grid) !== data.heights) throw new Error('The packing differs from tools/town/ground.py')
  let changed = false
  for (let k = 0, i = 0; k < NODES; k++) for (let c = 0; c < NODES; c++, i++) {
    const goal = goals.get(`${(cx * CHUNK) / STEP - 1 + c},${(cz * CHUNK) / STEP - 1 + k}`)
    if (goal === undefined || goal / UNIT <= grid[i]) continue
    grid[i] = Math.round(goal / UNIT)
    changed = true
    raised++
  }
  if (changed) writeFileSync(file, JSON.stringify({ ...data, heights: pack(grid) }))
}
console.log({ raised, places: [...filled].join('  ') })
