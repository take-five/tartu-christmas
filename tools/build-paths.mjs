// Finds where people can walk in the whole city. Run it again after a change of the map, the trees, a landmark or its obstacles.
// Usage: node tools/build-paths.mjs
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { gzipSync } from 'node:zlib'
import { busLanes } from '../src/town/busLanes.js'
import { regionOf } from '../src/people/PathFiles.js'
import { pack, packStops } from '../src/people/pathFormat.js'
import { busynessOf, chunkOfLine, joined, piecesOf, platformsOf, walkedLines } from '../src/town/paths.js'
import { index, loadTown } from '../test/town/town.js'

const folder = new URL('../public/town/paths/', import.meta.url)
const city = loadTown(...index.chunks)

if (isMainThread) {
  const count = Math.max(1, availableParallelism() - 3)
  const workers = Array.from({ length: count }, (_, part) => new Worker(new URL(import.meta.url), { workerData: { part, count } }))
  const answers = async () => (await Promise.all(workers.map((w) => new Promise((done, failed) => w.once('message', done).once('error', failed))))).flat()
  // The order does not depend on the number of threads.
  const byKey = (a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.order - b.order)
  const pieces = joined((await answers()).sort(byKey))
  const byChunk = Map.groupBy(pieces, (p) => p.key)
  // The platforms of the bus stops need the paths of all neighbours.
  for (const w of workers) w.postMessage(byChunk)
  const platforms = new Map((await answers()).map(({ key, list }) => [key, list]))
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(folder, { recursive: true })
  let bytes = 0
  // The page asks for the files of all parts of the city, also of those without paths.
  const files = Map.groupBy(index.chunks, (chunk) => regionOf(...chunk))
  for (const [name, chunks] of files) {
    const content = chunks.map(String).filter((key) => byChunk.has(key)).map((key) => [key, { ...pack(byChunk.get(key), city.terrain), stops: packStops(platforms.get(key)) }])
    const data = gzipSync(JSON.stringify(Object.fromEntries(content)), { level: 9 })
    bytes += data.length
    writeFileSync(new URL(`${name}.json.gz`, folder), data)
  }
  console.log(`${pieces.length} pieces and ${[...platforms.values()].flat().length} stops in ${files.size} files, ${Math.round(bytes / 1000)} kB`)
} else {
  const { part, count } = workerData
  const isMine = (_, i) => i % count === part
  const lines = walkedLines(city)
  const crowd = busynessOf(city, lines, JSON.parse(readFileSync(new URL('town/places.json', import.meta.url))))
  const known = new Map()
  const isDriven = busLanes(JSON.parse(readFileSync(new URL('../public/town/rides.json', import.meta.url))))
  const found = [...Map.groupBy(lines, chunkOfLine)].sort(([a], [b]) => (a < b ? -1 : 1)).filter(isMine)
    .flatMap(([key, mine]) => piecesOf(city, mine, { crowd, known }).map((piece, order) => ({ ...piece, key, order })))
  parentPort.once('message', (byChunk) => {
    parentPort.postMessage(index.chunks.filter(isMine).map(([cx, cz]) => {
      const around = [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((k) => byChunk.get(`${cx + i},${cz + k}`) ?? []))
      return { key: `${cx},${cz}`, list: platformsOf(city, city.town.chunks.get(`${cx},${cz}`), around, { known, isDriven }) }
    }))
  })
  parentPort.postMessage(found)
}
