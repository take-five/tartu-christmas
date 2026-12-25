// Lists the places where the player gets stuck on a footpath, a pavement, steps or a service road, with the reason.
// Usage: node tools/ways/check.mjs [centre|town] [--json file] [--map <map file from Overpass>] [--threads 2]
// It only counts the places that are closed in reality too, see closed.mjs. With the map file it also leaves out private ways,
// for example the lanes of the bus station.
import { writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { parseArgs } from 'node:util'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { Lookup, boxOf } from '../../src/geo/Lookup.js'
import { distanceToSegment } from '../../src/geo/polygon.js'
import { index, loadTown } from '../../test/town/town.js'
import { readMap } from '../town/traffic/osm.mjs'
import { closedBecause } from './closed.mjs'
import { blocksOn, reasonOf, seenFromOutside } from './follow.mjs'
import { centreWays, halfWidth, townWays } from './ways.mjs'
import { createWorld } from './world.mjs'

const PART = 24
/** The player walks more and more slowly from 14 m before the edge of the map. A way beside the edge looks blocked then. */
const EDGE = 16
const lengthOf = (line) => line.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0)

const { values, positionals: [where = 'centre'] } = parseArgs({ allowPositionals: true, options: { json: { type: 'string' }, map: { type: 'string' }, threads: { type: 'string', default: '2' } } })

if (isMainThread) {
  const count = Math.max(1, Math.min(Number(values.threads), availableParallelism() - 3))
  const parts = await Promise.all(Array.from({ length: count }, (_, part) => new Promise((done, failed) => {
    new Worker(new URL(import.meta.url), { workerData: { part, count, where } }).once('message', done).once('error', failed)
  })))
  const isClosed = values.map ? closedWays(readMap(values.map)) : () => false
  const found = parts.flatMap((p) => p.blocks)
  const atEdge = ({ x, z }) => index.area.some((p, i, all) => distanceToSegment(x, z, p, all[(i + 1) % all.length]) < EDGE)
  const inside = found.filter((b) => !atEdge(b))
  const open = inside.filter((b) => !b.closed)
  const blocks = open.filter((b) => !isClosed(b))
  const reasons = Map.groupBy(blocks, (b) => b.reason)
  console.log(`${parts.reduce((sum, p) => sum + p.ways, 0)} ways, ${Math.round(parts.reduce((sum, p) => sum + p.length, 0) / 1000)} km. ${blocks.length} places are blocked, ${inside.length - open.length} more are closed in reality too, ${open.length - blocks.length} are on private ways, and ${found.length - inside.length} are at the edge of the map.`)
  for (const [reason, list] of [...reasons].sort((a, b) => b[1].length - a[1].length)) console.log(`${String(list.length).padStart(5)} ${reason}`)
  if (values.json) writeFileSync(values.json, `[\n${blocks.map((b) => JSON.stringify(b)).join(',\n')}\n]\n`)
  process.exit()
} else {
  const { part, count, where } = workerData
  const city = loadTown(...index.chunks)
  const world = createWorld(city)
  // Neighbours go to the same worker, because each one builds its own tiles.
  const all = (where === 'town' ? townWays(city) : centreWays(city)).map((way) => ({ way, at: way.line[way.line.length >> 1] }))
  const lines = new Lookup()
  for (const { way } of all) lines.add(way, boxOf(way.line))
  const cell = (v) => Math.floor(v / 256)
  all.sort((a, b) => cell(a.at[0]) - cell(b.at[0]) || cell(a.at[1]) - cell(b.at[1]))
  const mine = all.filter((_, i) => Math.floor(i / PART) % count === part).map(({ way }) => way)
  const blocks = mine.flatMap((way) => {
    const half = halfWidth(way)
    const there = blocksOn(world.walker, way, half)
    const line = way.line.toReversed()
    const back = blocksOn(world.walker, { ...way, line }, half).filter((b) => !there.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < 4 + b.to - b.s))
    return [...there.map((b) => seenFromOutside(b, way)), ...back.map((b) => seenFromOutside(b, { ...way, line }))].map(([b, w]) => {
      const block = { kind: way.kind, name: way.name, x: +b.x.toFixed(1), z: +b.z.toFixed(1), long: +(b.to - b.s).toFixed(1), toEnd: b.to >= lengthOf(w.line) - 0.5, ...reasonOf(world, w, b) }
      const [x, z] = w.line.at(-1)
      return { ...block, closed: closedBecause(block, w, lines.at(x, z, 1)) ?? undefined }
    })
  })
  parentPort.postMessage({ blocks, ways: mine.length, length: mine.reduce((sum, w) => sum + lengthOf(w.line), 0) })
}

/** Tells whether a place is on a way that the map marks as private or closed. */
function closedWays({ ways }) {
  const lines = new Lookup()
  for (const { tags, points } of ways.values()) {
    if (!tags.highway) continue
    const closed = ['private', 'no'].includes(tags.foot ?? tags.access) || ['construction', 'proposed'].includes(tags.highway)
    points.slice(1).forEach((b, i) => lines.add({ a: points[i], b, closed }, boxOf([points[i], b])))
  }
  return ({ x, z }) => {
    const near = lines.at(x, z, 1).map((l) => ({ ...l, d: distanceToSegment(x, z, l.a, l.b) })).filter((l) => l.d < 1).sort((a, b) => a.d - b.d)
    return near.length > 0 && near.filter((l) => l.d < near[0].d + 0.1).every((l) => l.closed)
  }
}
