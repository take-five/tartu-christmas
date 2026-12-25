// Corrects single places in public/town where a way of the real town was closed: piers that the map data did not bring,
// ground that fills an underpass, a path in the river, a bus shelter on a footway, and parked cars at the end of a drive.
// The places are from the map and the aerial photos. A second run changes nothing. Run it after levelRoads.mjs and parkCars.mjs.
// Usage: node tools/ways/corrections.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { CHUNK } from '../../src/town/Chunk.js'
import { unpack } from '../../src/town/heights.js'
import { BLOCK } from '../../src/vehicles/parked/look.js'
import { index, loadTown } from '../../test/town/town.js'
import { packHeights } from '../town/packHeights.mjs'

/** Parts of a pier: the line of its middle, the heights at its ends in metres, and its width. The water is at -7.7. */
const PIERS = [
  { id: 1182544212, line: [[-497.7, -1204.6], [-501.3, -1198.5]], heights: [-6.75, -7.36], width: 1.4 },
  { id: 1182544212, line: [[-501.3, -1198.5], [-513.9, -1178]], heights: [-7.38, -7.38], width: 2.8 },
  { id: 1172030180, line: [[1497, 1300.4], [1496.9, 1297.4]], heights: [-7.2, -7.36], width: 2.2 },
  { id: 1172030180, line: [[1495.8, 1296.75], [1504.3, 1296.35]], heights: [-7.38, -7.38], width: 1.6 },
  { id: 1172030180, line: [[1504.3, 1296.5], [1516.8, 1296]], heights: [-7.4, -7.4], width: 3.5 },
]
/** Places on a path that lie in the river of the page, and the places on dry ground that replace them. The aerial photo shows the path on land. */
const PATHS = [
  { from: [[1476.6, 2636.9], [1494.2, 2600], [1526.7, 2573]], to: [[1485, 2637], [1495, 2618], [1514, 2600], [1527, 2586], [1548, 2568]] },
  // The same path in the next chunk, which begins at (1504, 2591.8) and has a corner at the place where the other one ends.
  { from: [[1504, 2591.8], [1526.7, 2573]], to: [[1514, 2600], [1527, 2586], [1548, 2568], [1568, 2549.1]] },
]
/** Cycleways below a road bridge, from one side of the road to the other. */
const UNDERPASSES = [
  [[3459, 756.2], [3483.5, 754.8]],
  [[3154.5, 1540.6], [3131, 1525.6]],
]
/** The road beside the bridge keeps its height when only this much ground to both sides of the cycleway goes down. */
const HALF = 4
const BESIDE = 5.7
/** The bridge at the second underpass ends 1.5 m later than on the map, because the lower ground beside it left a gap in the road. */
const LONGER = { id: 568600351, end: [3137.4, 1541.1], height: 0.33 }
/** Stops that the tool for the street edge moved onto a footway, and their places on the map. */
const STOPS = { 144359: [-478, -2218.4] }
/** Cars that stood at the end of a drive. */
const CARS = [[-2305.4, -2434], [-1474.8, 1536.2]]

const [STEP, UNIT] = [4, 0.02]
const NODES = CHUNK / STEP + 3
const folder = new URL('../../public/town/', import.meta.url)
const { terrain } = loadTown(...index.chunks)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** The ground at a node goes on from one side of the road to the other. */
function belowBridge(x, z) {
  for (const [a, b] of UNDERPASSES) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [rx, rz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    const [u, v] = [(x - a[0]) * rx + (z - a[1]) * rz, (z - a[1]) * rx - (x - a[0]) * rz]
    if (u < 0 || u > length || Math.abs(v) > HALF) continue
    // The ground is read outside the part that changes, so that a second run finds the same height.
    const [p, q] = [[a, -BESIDE], [b, BESIDE]].map(([end, d]) => terrain.ground(end[0] + rx * d - rz * v, end[1] + rz * d + rx * v))
    return p + ((q - p) * u) / length
  }
  return Infinity
}

for (const [cx, cz] of index.chunks) {
  const file = new URL(`${cx}_${cz}.json`, folder)
  const text = readFileSync(file, 'utf8')
  const data = JSON.parse(text)
  const [x0, z0] = [cx * CHUNK, cz * CHUNK]
  const packed = (line) => line.flatMap(([x, z]) => [Math.round((x - x0) * 10), Math.round((z - z0) * 10)])
  const isHere = ([x, z]) => x >= x0 && x < x0 + CHUNK && z >= z0 && z < z0 + CHUNK

  const piers = PIERS.filter(({ line }) => line.some(isHere))
  if (piers.length) data.decks = [...(data.decks ?? []).filter((d) => d.kind !== 'pier'), ...piers.map(({ id, line, heights, width }) => ({ id, kind: 'pier', line: packed(line), heights: heights.map((y) => Math.round(y * 100)), left: width / 2, right: width / 2, rails: [false, false] }))]

  for (const { from, to } of PATHS) for (const road of data.roads ?? []) {
    const old = packed(from)
    const at = road.line.findIndex((_, i) => i % 2 === 0 && old.every((v, k) => Math.abs(road.line[i + k] - v) <= 1))
    if (at >= 0) road.line.splice(at, old.length, ...packed(to))
  }

  const grid = Array.from(unpack(data.heights, NODES, NODES), (y) => Math.round(y / UNIT))
  const lower = grid.map((h, i) => Math.min(h, Math.round(belowBridge(x0 + ((i % NODES) - 1) * STEP, z0 + (Math.floor(i / NODES) - 1) * STEP) / UNIT)))
  if (!same(grid, lower)) data.heights = packHeights(lower, NODES)
  // openRails.mjs opened a railing here, because the ground was as high as the bridge.
  for (const deck of data.decks ?? []) if (deck.id === 618323724) delete deck.noRail
  for (const deck of data.decks ?? []) if (deck.id === LONGER.id) {
    deck.line.splice(-2, 2, ...packed([LONGER.end]))
    deck.heights.splice(-1, 1, LONGER.height * 100)
  }

  for (const stop of data.stops ?? []) if (STOPS[stop[0]]) stop.splice(2, 2, ...packed([STOPS[stop[0]]]))

  const next = JSON.stringify(data)
  if (next === text) continue
  writeFileSync(file, next)
  console.log(`${cx}_${cz}.json`)
}

const file = new URL('parked.json', folder)
const parked = JSON.parse(readFileSync(file))
for (const [x, z] of CARS) {
  const key = [x, z].map((v) => Math.floor(v / BLOCK)).join()
  const list = parked[key] ?? []
  const at = list.findIndex((v, i) => i % 3 === 0 && Math.hypot(v / 10 + Math.floor(x / BLOCK) * BLOCK - x, list[i + 1] / 10 + Math.floor(z / BLOCK) * BLOCK - z) < 0.3)
  if (at < 0) continue
  list.splice(at, 3)
  if (!list.length) delete parked[key]
  console.log(`a car at ${x}, ${z}`)
}
writeFileSync(file, JSON.stringify(parked))
