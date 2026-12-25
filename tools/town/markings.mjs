// Writes public/town/markings.json: lines, stop lines, arrows and crossings on the asphalt.
// Usage: node tools/town/markings.mjs <map file from Overpass>   (after traffic.mjs)
import { readFileSync, writeFileSync } from 'node:fs'
import { CROSSINGS } from '../../src/city/markings/sizes.js'
import { Lookup, boxOf } from '../../src/geo/Lookup.js'
import { distanceToSegment } from '../../src/geo/polygon.js'
import { Streets } from '../../src/traffic/Streets.js'
import { index, loadTown } from '../../test/town/town.js'
import { findBays } from './markings/bays.mjs'
import { findCrossings } from './markings/crossings.mjs'
import { Ground } from './markings/ground.mjs'
import { Lanes, idOf } from './markings/lanes.mjs'
import { readMap } from './traffic/osm.mjs'

/** Arrows end 12 m before the stop line, and again 30 m farther back. The first distance is from the photo of Turu street. */
const ARROWS = [17, 47]

const folder = new URL('../../public/town/', import.meta.url)
const read = (name) => JSON.parse(readFileSync(new URL(name, folder)))
const map = readMap(process.argv[2])
const streets = read('streets.json')
const network = new Streets(read('traffic.json'))
const city = loadTown(...index.chunks)
const ground = new Ground(streets.edges, city, map)

const { crossings, blocked } = findCrossings(map, ground)
const nearby = new Lookup()
for (const c of crossings) nearby.add(c, boxOf([[c.x, c.z]]))
const lanes = new Lanes(network, ground, nearby)

/** Leaves out points that are nearly on the straight line between their neighbours. */
function thin(line, most = 0.02) {
  let [far, at] = [0, 0]
  line.forEach((p, i) => {
    const d = distanceToSegment(...p, line[0], line.at(-1))
    if (d > far) [far, at] = [d, i]
  })
  return far > most ? [...thin(line.slice(0, at + 1)).slice(0, -1), ...thin(line.slice(at))] : [line[0], line.at(-1)]
}
const cm = (v) => Math.round(v * 100)
const mrad = (dx, dz) => Math.round(Math.atan2(dz, dx) * 1000)
const deckBit = (deck) => (deck ? 1 : 0)

const file = { source: streets.source, lines: [], stops: [], crossings: [], arrows: [], bays: [] }
const length = {}
for (const street of network.list) {
  for (const { kind, deck, points } of lanes.lines(street)) {
    const line = thin(points).map((p) => p.map(cm))
    file.lines.push([idOf(kind), deckBit(deck), ...line[0], ...line.slice(1).flatMap(([x, z], i) => [x - line[i][0], z - line[i][1]])])
    length[kind] = (length[kind] ?? 0) + points.length - 1
  }
  for (const id of street.back ? [street.id, -street.id] : [street.id]) {
    const list = network.lanes(id)
    for (const s of lanes.stops(list)) file.stops.push([0, deckBit(s.deck), cm(s.x), cm(s.z), mrad(s.dx, s.dz), cm(s.half)])
    for (const a of lanes.arrows(list, ARROWS)) file.arrows.push([a.bits, deckBit(a.deck), cm(a.x), cm(a.z), mrad(a.dx, a.dz)])
  }
}
for (const c of crossings) file.crossings.push([CROSSINGS[c.kind].id, deckBit(ground.isDeck(c.x, c.z, Boolean(c.street.bridge))), cm(c.x), cm(c.z), mrad(c.dx, c.dz), cm(c.half)])

file.bays = findBays(map, city, nearby).map(({ x, z, dx, dz, count }) => [Math.round(x * 10), Math.round(z * 10), mrad(dx, dz), count])

const text = JSON.stringify(file)
writeFileSync(new URL('markings.json', folder), text)
console.log({ ...length, stops: file.stops.length, crossings: Object.groupBy(crossings, (c) => c.kind).zebra.length, allCrossings: crossings.length, crossingsLeftOut: blocked.length, arrows: file.arrows.length, rowsOfSpaces: file.bays.length, ...lanes.stats, onDecks: ['lines', 'stops', 'crossings', 'arrows'].map((k) => file[k].filter((i) => i[1]).length), characters: text.length })
