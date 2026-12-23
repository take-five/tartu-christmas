// Writes public/town/parked.json: places of parked cars in mapped car parks, along streets and in yards.
// Run it again after a change of the map, the landmarks, the trees or the traffic data.
// Usage: node tools/town/parkCars.mjs <map file from Overpass>
import { readFileSync, writeFileSync } from 'node:fs'
import { buildTrack } from '../../src/bus/Track.js'
import { BUS } from '../../src/bus/size.js'
import { onSquare } from '../../src/city/paths.js'
import { walkedLines } from '../../src/town/paths.js'
import { roadWidth } from '../../src/city/roads.js'
import { Lookup, boxOf } from '../../src/geo/Lookup.js'
import { area as areaOf, closestOnSegment, inside } from '../../src/geo/polygon.js'
import { inGarden } from '../../src/landmarks/garden/outline.js'
import { ENTRANCES } from '../../src/parking/entrances.js'
import { rng } from '../../src/random.js'
import { buildTile } from '../../src/tiles/buildTile.js'
import { TILE, keyOf, tileOf } from '../../src/tiles/grid.js'
import { Streets } from '../../src/traffic/Streets.js'
import { BLOCK, TURNS, lookAt } from '../../src/vehicles/parked/look.js'
import { distanceBetween, distanceTo, distanceToLine, outline } from '../../src/vehicles/outline.js'
import { VIEWS } from '../../src/views.js'
import { index, loadTown } from '../../test/town/town.js'
import { ROUTE } from '../route.mjs'
import { readMap } from './traffic/osm.mjs'
import { alongStreet, inCarPark, inYard, onDriveway } from './traffic/places.mjs'

/** Free room in metres, from the outline of a parked car. A person needs 0.7 m. */
const ROOM = { house: 1.5, garage: 0.55, obstacle: 0.35, car: 0.5, path: 0.3, lane: 1.2, street: 1.5, service: 1.35, bus: BUS.width / 2 + 0.45, stop: 4, ramp: 6, view: 4, route: 1.2, crossing: 3.5 }
/** A car at the edge of a street keeps this distance to a bus stop, a crossing and a junction. */
const AT_EDGE = { stop: 15, crossing: 5.5, junction: 7 }
/** Photos show no parked cars here: before the steps of Hotel Tartu, and between the gate and the door of Püha Georgi kirik. [x, z, radius]. */
const FORECOURTS = [[617, 277, 8], [271, -766, 6]]
/** The steepest ground under a parked car. */
const STEEP = 0.14
const FOOT = new Set(['footway', 'pedestrian', 'path', 'steps', 'cycleway'])

const folder = new URL('../../public/', import.meta.url)
const read = (name) => JSON.parse(readFileSync(new URL(name, folder)))
const map = readMap(process.argv[2])
const city = loadTown(...index.chunks)
const { terrain, town } = city
const chunks = [...town.chunks.values()]

const lookup = (items, points) => new Lookup(items, points)
const segments = (lines, more = () => ({})) => lines.flatMap((l) => l.line.slice(1).map((b, i) => ({ a: l.line[i], b, ...more(l) })))
const bySegment = (list) => lookup(list, ({ a, b }) => [a, b])

const traffic = new Streets(read('town/traffic.json'))
const poles = new Lookup(traffic.plans.flatMap(({ posts }) => posts.map(([x, z]) => [x / 10, z / 10])), (p) => [p])
const lanes = bySegment([
  ...traffic.list.flatMap(({ id, back }) => (back ? [id, -id] : [id]).flatMap((way) => traffic.lanes(way))),
  ...[...traffic.turns.keys()].flatMap((n) => traffic.junction(n).ways),
].flatMap(({ line }) => segments([{ line: Array.from(line.x, (x, i) => [x, line.z[i]]).filter((_, i, all) => i % 3 === 0 || i === all.length - 1) }])))
const rides = read('town/rides.json')
const tracks = bySegment(rides.patterns.flatMap((p) => {
  const { x, z } = buildTrack(rides.edges, p)
  return segments([{ line: Array.from(x, (v, i) => [v, z[i]]).filter((_, i) => i % 3 === 0) }])
}))
const roads = [...city.roads, ...chunks.flatMap((c) => c.roads)].filter((r) => !r.area)
const footways = bySegment(segments(roads.filter((r) => FOOT.has(r.kind)), (r) => ({ half: roadWidth(r) / 2 })))
const services = bySegment(segments(roads.filter((r) => r.kind === 'service')))
const isStreet = (tags) => /^(trunk|primary|secondary|tertiary|residential|unclassified|living_street)/.test(tags.highway ?? '')
const streets = [...map.ways.values()].filter((w) => isStreet(w.tags) && w.points.some(([x, z]) => inside(index.area, x, z)))
const middles = bySegment(segments(streets.map((w) => ({ line: w.points }))))
const rails = bySegment(segments(roads.filter((r) => r.kind === 'railway')))
const stops = lookup([...city.stops.map((s) => ({ x: s.x ?? s[0], z: s.z ?? s[1] })), ...chunks.flatMap((c) => c.stops)], (s) => [[s.x, s.z]])
const crossings = lookup([...map.nodes.values()].filter((n) => n.tags.highway === 'crossing'), (n) => [[n.x, n.z]])
const uses = new Map()
for (const w of streets) for (const n of w.nodes) uses.set(n, (uses.get(n) ?? 0) + 1)
const junctions = lookup(streets.flatMap((w) => w.nodes.flatMap((n, i) => (uses.get(n) > 1 ? [w.points[i]] : []))), (p) => [p])
const ramps = segments(ENTRANCES.map((e) => ({ line: [...e.points.map(([x, z]) => [x, z]), ...(e.via ?? [])] })))
const views = VIEWS.map(({ from: [x, , z] }) => [x, z])
const route = segments([{ line: ROUTE.map(({ x, z }) => [x, z]) }])
const paths = bySegment(segments(walkedLines(city).filter((p) => FOOT.has(p.kind)).map(({ line }) => ({ line }))))

const tiles = new Map()
/** Posts, fences, trees and landmarks near a place. */
function obstacles(x, z) {
  const [tx, tz] = tileOf(x, z)
  const out = []
  for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
    if (Math.max(Math.abs(x - (tx + i + 0.5) * TILE), Math.abs(z - (tz + k + 0.5) * TILE)) > TILE / 2 + 6) continue
    const key = keyOf(tx + i, tz + k)
    if (!tiles.has(key)) {
      const found = new Lookup()
      for (const c of buildTile(tx + i, tz + k, false, city).colliders) found.add(c, c.ring ? boxOf(c.ring) : c.from ? boxOf([c.from, c.to], c.r) : boxOf([[c.x, c.z]], c.r))
      tiles.set(key, found)
    }
    out.push(...tiles.get(key).at(x, z, 5))
  }
  return out
}

const parked = new Lookup()
const all = []
const refused = {}

/** The reason why a car can not stand at a place, or null. */
function problem(place, type) {
  const { x, z, kind } = place
  const ring = outline(place, type)
  if (!inside(index.area, x, z)) return 'outside'
  if (onSquare(x, z)) return 'square'
  if (FORECOURTS.some(([fx, fz, r]) => Math.hypot(x - fx, z - fz) < r)) return 'forecourt'
  // The map has the paths of the botanical garden as service roads, without a tag against cars.
  if (inGarden(x, z)) return 'garden'
  if (parked.at(x, z, 4).some((other) => distanceBetween(ring, other) < ROOM.car * (kind === 'park' ? 0.8 : 1))) return 'car'
  const nearLine = (list, reach, room) => list.at(x, z, reach).some((s) => distanceToLine(ring, s.a, s.b) < (typeof room === 'function' ? room(s) : room))
  if (nearLine(lanes, 8, ROOM.lane)) return 'lane'
  if (nearLine(tracks, 8, ROOM.bus)) return 'bus'
  if (nearLine(middles, 8, ROOM.street)) return 'street'
  if (nearLine(footways, 9, (s) => s.half + ROOM.path) || nearLine(paths, 8, 0.9)) return 'footway'
  if (nearLine(rails, 8, 3)) return 'railway'
  if (kind !== 'drive' && nearLine(services, 8, ROOM.service)) return 'service road'
  if (ramps.some((s) => distanceToLine(ring, s.a, s.b) < ROOM.ramp)) return 'ramp'
  if (route.some((s) => distanceToLine(ring, s.a, s.b) < ROOM.route) || views.some((p) => distanceTo(ring, ...p) < ROOM.view)) return 'player'
  const edge = kind === 'edge'
  const nearPoint = (list, reach, at) => list.at(x, z, reach + 5).some((p) => distanceTo(ring, ...at(p)) < reach)
  const xz = (p) => [p.x, p.z]
  if (nearPoint(stops, edge ? AT_EDGE.stop : ROOM.stop, xz)) return 'stop'
  if (nearPoint(crossings, edge ? AT_EDGE.crossing : ROOM.crossing, xz)) return 'crossing'
  if (edge && nearPoint(junctions, AT_EDGE.junction, (p) => p)) return 'junction'
  if (nearPoint(poles, 1, (p) => p)) return 'traffic light'
  const wall = kind === 'drive' ? ROOM.garage : ROOM.house
  if (city.buildingLookup.at(x, z, 6).some((b) => distanceBetween(ring, b.ring) < wall)) return 'house'
  const heights = ring.map((p) => terrain.ground(...p))
  if (Math.max(...heights) - Math.min(...heights) > STEEP * 4.6) return 'steep'
  if (ring.some((p) => terrain.water(...p) || Math.abs(terrain.walk(...p, 60) - terrain.ground(...p)) > 0.12)) return 'deck or water'
  if (obstacles(x, z).some((c) => {
    if (c.y0 > heights[0] + 2) return false
    if (c.ring) return distanceBetween(ring, c.ring) < ROOM.obstacle
    if (c.from) return distanceToLine(ring, c.from, c.to) < c.r + ROOM.obstacle
    return distanceTo(ring, c.x, c.z) < c.r + ROOM.obstacle
  })) return 'obstacle'
  return null
}

function put(place) {
  // The file has rounded numbers, and the look depends on them.
  const [x, z] = [place.x, place.z].map((v) => Math.round(v * 10) / 10)
  const turn = Math.round((Math.atan2(place.dz, place.dx) / Math.PI / 2) * TURNS + TURNS) % TURNS
  const a = (turn / TURNS) * Math.PI * 2
  const exact = { ...place, x, z, dx: Math.cos(a), dz: Math.sin(a) }
  const { type } = lookAt(x, z)
  const reason = problem(exact, type)
  if (reason) return void (refused[reason] = (refused[reason] ?? 0) + 1)
  parked.add(outline(exact, type), boxOf(outline(exact, type)))
  all.push([x, z, turn, place.kind])
}

const random = rng(1224)
const isOpen = (tags) => tags.amenity === 'parking' && !tags.building && ['surface', 'street_side', 'lane', undefined].includes(tags.parking) && tags.access !== 'no'
const aisles = bySegment([...map.ways.values()].filter((w) => w.tags.highway === 'service').flatMap((w) => segments([{ line: w.points }], () => ({ id: w.id }))))
for (const { tags, points } of [...map.ways.values(), ...map.areas]) if (isOpen(tags) && points.length > 3 && Math.abs(areaOf(points)) > 12) inCarPark(points, aisles, random).forEach(put)
for (const w of streets) alongStreet(w, roadWidth({ kind: w.tags.highway, lanes: Number.parseInt(w.tags.lanes, 10) || undefined, width: Number.parseFloat(w.tags.width) || undefined }), random).forEach(put)
const houses = (x, z, reach) => city.buildingLookup.at(x, z, reach)
for (const w of map.ways.values()) {
  if (w.tags.highway !== 'service' || ['no', 'private'].includes(w.tags.access) && w.tags.service !== 'driveway' || w.tags.tunnel || w.tags.bridge) continue
  if (w.tags.service === 'driveway') onDriveway(w, houses, random).forEach(put)
  else if (!w.tags.service || w.tags.service === 'alley') inYard(w, houses, random).forEach(put)
}

const blocks = {}
for (const [x, z, turn] of all) {
  const key = [x, z].map((v) => Math.floor(v / BLOCK)).join()
  ;(blocks[key] ??= []).push(Math.round((x - Math.floor(x / BLOCK) * BLOCK) * 10), Math.round((z - Math.floor(z / BLOCK) * BLOCK) * 10), turn)
}
const text = JSON.stringify(blocks)
writeFileSync(new URL('town/parked.json', folder), text)
console.log({ cars: all.length, ...Object.fromEntries([...Map.groupBy(all, (c) => c[3])].map(([k, v]) => [k, v.length])), refused, characters: text.length })
