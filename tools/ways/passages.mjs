// Prints the passages through houses that the map has and src/passages/list.js can take.
// Usage: node tools/ways/passages.mjs <map file from Overpass>
import { inside } from '../../src/geo/polygon.js'
import { endsOf } from '../../src/passages/cut.js'
import { index, loadTown } from '../../test/town/town.js'
import { readMap } from '../town/traffic/osm.mjs'

/** Heights and widths without a tag are guesses: a gateway for cars, and one for people on foot. */
const USUAL = { service: { width: 3.4, height: 3.2 }, footway: { width: 2.2, height: 2.5 } }
const [SHORTEST, BEND] = [2, 0.4]

const city = loadTown(...index.chunks)
const round = (p) => p.map((v) => Math.round(v * 100) / 100)
const houseAt = (p) => city.buildingLookup.at(...p).find((b) => inside(b.ring, ...p))

/**
 * The parts of a way below houses. Some ways have no `tunnel` tag and go on outside. They have a layer below zero,
 * because the house stands above them.
 */
function belowHouses(points) {
  const places = points.slice(1).flatMap((b, i) => {
    const a = points[i]
    const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 10)
    return Array.from({ length: count }, (_, k) => [0, 1].map((n) => a[n] + ((b[n] - a[n]) * k) / count))
  })
  const parts = []
  let last
  for (const p of places) {
    const house = houseAt(p)
    if (house && house === last) parts.at(-1).push(p)
    else if (house) parts.push([p])
    last = house
  }
  return parts
}

for (const { id, tags, points } of readMap(process.argv[2]).ways.values()) {
  if (!USUAL[tags.highway] || !points.some((p) => inside(city.area, ...p))) continue
  const isTagged = ['building_passage', 'yes', 'covered'].includes(tags.tunnel) || tags.covered === 'yes'
  if (!isTagged && (!(Number(tags.layer) < 0) || tags.indoor || tags.level)) continue
  for (const part of isTagged ? [points] : belowHouses(points)) print(id, tags, part, isTagged)
}

function print(id, tags, part, isTagged) {
  const usual = USUAL[tags.highway]
  const [from, to] = [part[0], part.at(-1)]
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  if (length < SHORTEST) return
  const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
  const house = houseAt(middle)
  if (!house) return
  const passage = { line: [round(from), round(to)], width: Number.parseFloat(tags.width) || usual.width, height: Number.parseFloat(tags.maxheight?.replace(',', '.')) || usual.height }
  const bend = Math.max(...part.map((p) => Math.abs(((p[0] - from[0]) * (to[1] - from[1]) - (p[1] - from[1]) * (to[0] - from[0])) / length)))
  const outside = [[from, -1], [to, 1]].map(([p, k]) => [p[0] + ((to[0] - from[0]) / length) * 1.2 * k, p[1] + ((to[1] - from[1]) / length) * 1.2 * k])
  const blocked = outside.flatMap((p) => city.buildingLookup.at(...p).filter((b) => inside(b.ring, ...p)).map((b) => b.id))
  const closed = ['private', 'no'].includes(tags.foot ?? tags.access)
  const problem = closed ? 'private' : house.landmark ? 'landmark' : bend > BEND ? 'has a bend' : blocked.length ? `other end in house ${blocked}` : endsOf(house.ring, passage) ? null : 'does not go through'
  console.log(problem ? `-- ${problem}:` : 'ok', JSON.stringify({ house: house.id, way: id, ...passage }), `${length.toFixed(1)} m, house ${house.height ?? '?'} m, ${tags.highway} ${tags.tunnel ?? (isTagged ? 'covered' : 'layer')}`)
}
