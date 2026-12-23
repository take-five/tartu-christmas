// Second step of the town data, with the same rules as the centre: trunks leave the streets, lamps follow them, and bus stops stand beside them.
// Usage: node tools/town/finish.mjs   (after build.py, once)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { placeLamps } from '../../src/city/lamps.js'
import { hasVehicles, roadWidth } from '../../src/city/roads.js'
import { placeTrunks } from '../../src/city/trunks.js'
import { closestOnSegment, inside } from '../../src/geo/polygon.js'
import { CHUNK, Chunk } from '../../src/town/Chunk.js'
import { piecesOf } from '../../src/town/decks.js'
import { loadCity } from '../../test/centre.js'

const folder = new URL('../../public/town/', import.meta.url)
const centre = loadCity()
const { level } = centre.terrain
const KINDS = ['mast', 'park', 'lantern']
const DECK_SPACING = 30
const round = Math.round

/** Masts along the outer edge of a bridge for vehicles. */
function deckLamps(deck) {
  const length = deck.line.slice(1).reduce((sum, b, i) => sum + Math.hypot(b[0] - deck.line[i][0], b[1] - deck.line[i][1]), 0)
  if (!hasVehicles(deck) || length < DECK_SPACING || !deck.rails.includes(true)) return []
  const side = deck.rails[1] ? -1 : 1
  const out = []
  let [next, start] = [DECK_SPACING / 2, 0]
  deck.line.slice(1).forEach((b, i) => {
    const a = deck.line[i]
    const size = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [rx, rz] = [(b[0] - a[0]) / size, (b[1] - a[1]) / size]
    for (; next < start + size; next += DECK_SPACING) {
      const s = next - start
      const d = ((side > 0 ? deck.left : deck.right) - 0.3) * side
      out.push({ x: a[0] + rx * s - rz * d, z: a[1] + rz * s + rx * d, y: deck.heights[i] + ((deck.heights[i + 1] - deck.heights[i]) * s) / size, kind: 'mast', facing: [rz * side, -rx * side] })
    }
    start += size
  })
  return out
}

/** The place at the edge of the nearest street, and the direction to that street. */
function besideStreet({ x, z }, roads) {
  let best = { d: Infinity }
  for (const road of roads) if (hasVehicles(road) && !road.area && road.kind !== 'service') for (const [a, b] of piecesOf(road.line, 1e9)) {
    const [px, pz] = closestOnSegment(x, z, a, b)
    const d = Math.hypot(px - x, pz - z)
    if (d < best.d) best = { d, px, pz, reach: roadWidth(road) / 2 + 1.7 }
  }
  if (best.d > 25 || best.d < 0.3) return { x, z, turn: 0 }
  const [ux, uz] = [(x - best.px) / best.d, (z - best.pz) / best.d]
  const d = Math.max(best.d, best.reach)
  return { x: best.px + ux * d, z: best.pz + uz * d, turn: Math.atan2(ux, uz) }
}

let [lampCount, treeCount] = [0, 0]
for (const file of readdirSync(folder)) {
  const name = file.match(/^(-?\d+)_(-?\d+)\.json$/)
  if (!name) continue
  const [cx, cz] = name.slice(1).map(Number)
  const data = JSON.parse(readFileSync(new URL(file, folder)))
  if (!data.mapped && data.lamps) throw new Error(`${file} is finished already. Run build.py first.`)
  const chunk = new Chunk(cx, cz, data)
  const [x0, z0] = [cx * CHUNK, cz * CHUNK]
  const own = ({ x, z }) => x >= x0 && x < x0 + CHUNK && z >= z0 && z < z0 + CHUNK
  const terrain = { bed: chunk.bed, level, banks: centre.terrain.banks }
  const mapped = []
  for (let i = 0; i < (data.mapped ?? []).length; i += 2) mapped.push({ x: x0 + data.mapped[i] / 10, z: z0 + data.mapped[i + 1] / 10 })
  const roads = chunk.roads.filter((r) => !r.unlit && r.kind !== 'railway' && r.kind !== 'track')
  const lamps = [...chunk.decks.flatMap(deckLamps), ...placeLamps({ ...chunk, roads, decks: [], lamps: mapped, terrain })].filter((l) => own(l) && !inside(centre.area, l.x, l.z))
  const trees = placeTrunks({ ...chunk, barriers: [], terrain }).filter(([x, z]) => own({ x, z }))
  data.lamps = lamps.map(({ x, z, y, kind, facing }) => [round((x - x0) * 10), round((z - z0) * 10), KINDS.indexOf(kind), ...facing.map((v) => round(v * 100)), ...(y === undefined ? [] : [round(y * 100)])])
  data.trees = trees.flatMap(([x, z, height, crown, conifer]) => [round((x - x0) * 10), round((z - z0) * 10), height * 2, crown * 2, conifer])
  data.stops = chunk.stops.map((s) => {
    const { x, z, turn } = besideStreet(s, chunk.roads)
    return [s.id, s.name, round((x - x0) * 10), round((z - z0) * 10), Number(s.shelter), round(turn * 100) / 100]
  })
  delete data.mapped
  lampCount += lamps.length
  treeCount += trees.length
  writeFileSync(new URL(file, folder), JSON.stringify(data))
}
console.log(`${lampCount} lamps, ${treeCount} trees`)
