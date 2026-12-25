// Writes public/town/traffic.json: the streets, junctions and signals for cars.
// Usage: node tools/town/traffic.mjs <map file from Overpass>   (after build.py)
import { readFileSync, writeFileSync } from 'node:fs'
import { buildTrack } from '../../src/bus/Track.js'
import { bodyOf } from '../../src/bus/Queue.js'
import { placeAt } from '../../src/bus/place.js'
import { BUS } from '../../src/bus/size.js'
import { Lookup, boxOf } from '../../src/geo/Lookup.js'
import { distanceToSegment, inside } from '../../src/geo/polygon.js'
import { KERB } from '../../src/people/network.js'
import { walkedLines } from '../../src/town/paths.js'
import { Streets } from '../../src/traffic/Streets.js'
import { index, loadTown } from '../../test/town/town.js'
import { BEHIND, FAR, chains, findJunctions, markSignals, readEdges, withoutDeadEnds } from './traffic/graph.mjs'
import { bitsOf, turnsOf } from './markings/lanes.mjs'
import { partHalves } from './traffic/halves.mjs'
import { findPlans } from './traffic/plans.mjs'
import { readMap } from './traffic/osm.mjs'
import { postsOf } from './traffic/posts.mjs'
import { findTurns } from './traffic/turns.mjs'

const folder = new URL('../../public/town/', import.meta.url)
const read = (name) => JSON.parse(readFileSync(new URL(name, folder)))
const map = readMap(process.argv[2])
const streets = read('streets.json')
const { area } = index
const round = Math.round
/** Half of a car and its mirrors, in metres. A lane that is nearer to a house is not used. */
const HALF = 1.15

/** Cars may leave the map where the player can not see it. */
const isFar = (node) => {
  const [, x, z] = streets.nodes[node]
  return !inside(area, x, z) && Math.min(...area.map((p, i) => distanceToSegment(x, z, p, area[(i + 1) % area.length]))) > FAR - 100
}

/** Leaves out points that are nearly on the straight line between their neighbours. */
function thin(line, most = 0.12) {
  let [far, at] = [0, 0]
  line.forEach((p, i) => {
    const d = distanceToSegment(...p, line[0], line.at(-1))
    if (d > far) [far, at] = [d, i]
  })
  return far > most ? [...thin(line.slice(0, at + 1)).slice(0, -1), ...thin(line.slice(at))] : [line[0], line.at(-1)]
}

/** The turns that the arrows on the lanes allow at the end of each street, from the right lane to the left one, where the map has as many lanes as the page. */
function arrowsOf(outer) {
  return Object.fromEntries(outer.flatMap((e, i) => [[i + 1, e.ways.at(-1), e.there], [-i - 1, -e.ways[0], e.back]].flatMap(([id, part, count]) => {
    const { way, oneway } = streets.edges[Math.abs(part) - 1]
    const lanes = turnsOf(map.ways.get(way).tags, oneway === -1 ? -Math.sign(part) : Math.sign(part))?.split('|').map(bitsOf).reverse()
    return count > 1 && lanes?.length === count && lanes.every(Boolean) ? [[id, lanes]] : []
  })))
}

/** The data for the page, without the streets in `closed`. */
function build(closed) {
  const usable = withoutDeadEnds(readEdges(streets, map).filter((e) => !closed.has(e.id)), isFar)
  markSignals(usable, map)
  const { junctionOf, isJunction, lines } = findJunctions(usable)
  const gates = new Map(lines.map((l) => [`${l.id}|${l.edge.id}|${l.way}`, l]))
  // The stop lines go along with their street when streets are joined.
  for (const e of usable) e.marks = e.marks.flatMap((m) => (m.kind === 'crossing' ? [m] : [1, -1].flatMap((way) => {
    const line = gates.get(`${m.node}|${e.id}|${way}`)
    return line ? [{ ...m, way, junction: line.junction === undefined ? null : junctionOf(line.junction) }] : []
  })))
  const isInner = (e) => isJunction(e.a) && isJunction(e.b) && e.a !== e.b && junctionOf(e.a) === junctionOf(e.b) && e.length < BEHIND + 12
  // A turning lane that comes back to the junction where it began is part of that junction.
  const isShortcut = (e) => e.length < 70 && isJunction(e.a) && isJunction(e.b) && e.a !== e.b && junctionOf(e.a) === junctionOf(e.b)
  const [inner, outer] = [usable.filter(isInner), chains(usable.filter((e) => !isInner(e)), isJunction).filter((e) => !isShortcut(e))]

  const { turns, numbers } = findTurns({ inner, outer, junctionOf, isJunction, bans: streets.bans, ways: streets.edges.map((e) => e.way), nodes: streets.nodes })
  const plans = findPlans({ outer, inner, map, junctionOf })

  const parted = partHalves(outer)
  const packed = outer.map((e, i) => {
    const line = thin(parted[i]).flat().map((v) => round(v * 10))
    const deltas = [...line.slice(0, 2), ...line.slice(2).map((v, i) => v - line[i])]
    return [deltas, round(e.width * 10), e.there, e.back, e.speed, e.round ? 9 : e.rank, e.busy, numbers.get(e.a) ?? -1, numbers.get(e.b) ?? -1, ...(e.decks.length ? [e.decks.flat().map(round)] : [])]
  })
  return { data: { source: streets.source, streets: packed, turns, plans, arrows: arrowsOf(outer) }, outer }
}

const city = loadTown(...index.chunks)
/** Distance to the nearest house that is not a landmark. */
const gap = (x, z) => Math.min(HALF, ...city.buildingLookup.at(x, z, HALF).filter((b) => !b.landmark).map(({ ring }) => (inside(ring, x, z) ? 0 : Math.min(...ring.map((p, i) => distanceToSegment(x, z, p, ring[(i + 1) % ring.length]))))))
const isTight = ({ x, z }) => x.some((v, i) => gap(v, z[i]) < HALF)

/** Streets where a car would touch a house. At a junction it is the smaller one of the two streets. */
function tightStreets({ data, outer }) {
  const network = new Streets(data)
  const found = new Set()
  for (const { id, back } of network.list) for (const way of back ? [id, -id] : [id]) if (network.lanes(way).some(({ line }) => isTight(line))) found.add(id)
  for (const number of network.turns.keys()) for (const { from, to, line } of network.junction(number).ways) {
    if (!found.has(from.street.id) && !found.has(to.street.id) && isTight(line)) found.add((from.rank < to.rank ? from : to).street.id)
  }
  return [...found].map((id) => outer[id - 1])
}

const closed = new Set()
let result = build(closed)
for (let tight = tightStreets(result); tight.length; tight = tightStreets(result)) {
  for (const { line, name, ways } of tight) {
    console.log('without', name ?? 'a street', line[0].map(round).join())
    for (const way of ways) closed.add(Math.abs(way) - 1)
  }
  result = build(closed)
}
const { data, outer } = result
// In a narrow bend two cars that meet would touch, and cars come there only when no other way is left.
const network = new Streets(data)
for (const { id, there, back } of network.list) {
  if (!there || !back) continue
  const [mine, others] = [id, -id].map((way) => network.lanes(way).at(-1).line)
  const isNarrow = mine.x.some((x, i) => others.x.some((v, k) => Math.hypot(v - x, others.z[k] - mine.z[i]) < 2.2))
  if (isNarrow) data.streets[id - 1][6] = 0
}
console.log('narrow bends', data.streets.filter((s) => !s[6]).length, data.streets.filter((s) => !s[6] && s[5] > 1).map((s) => s[0].slice(0, 2).map((v) => v / 10).join()))
// Long buses need more room in a turn, and the cars of the other street stop before that.
const rides = read('rides.json')
const swept = new Lookup()
const taken = new Set()
for (const pattern of rides.patterns) {
  const track = buildTrack(rides.edges, pattern)
  for (let s = 6; s < track.length; s += 2) {
    const [place, key] = [placeAt(track, s), `${Math.round(track.x[s])},${Math.round(track.z[s])}`]
    if (taken.has(key)) continue
    taken.add(key)
    const [head, tail] = bodyOf({ size: BUS, place })
    swept.add({ head, tail, dx: place.dx, dz: place.dz }, boxOf([head, tail]))
  }
}
data.holds = {}
for (const { id, back } of network.list) for (const way of back ? [id, -id] : [id]) for (const lane of network.lanes(way)) {
  if (lane.to < 0) continue
  const [dx, dz] = lane.line.direction(1)
  const most = Math.min(18, lane.line.length - 6)
  const isFree = (hold) => [0, 2, 4].every((back) => {
    const [x, z] = lane.line.pointAt(lane.line.length - hold - 0.9 - back)
    return swept.at(x, z, 3).every((b) => distanceToSegment(x, z, b.head, b.tail) > BUS.width / 2 + 1.25 || b.dx * dx + b.dz * dz > 0.8)
  })
  let hold = 0
  while (hold < most && !isFree(hold)) hold += 1
  if (hold && hold < most) data.holds[`${way},${lane.index}`] = hold
}
console.log('stop lines moved for buses', Object.keys(data.holds).length)
const lines = [...network.list.flatMap(({ id, back }) => (back ? [id, -id] : [id]).flatMap((way) => network.lanes(way))), ...[...network.turns.keys()].flatMap((n) => network.junction(n).ways)].map(({ line }) => line)
const driven = new Lookup()
for (const { x, z } of lines) for (let i = 1; i < x.length; i++) driven.add([[x[i - 1], z[i - 1]], [x[i], z[i]]], boxOf([[x[i - 1], z[i - 1]], [x[i], z[i]]]))
const walked = new Lookup()
for (const { kind, line } of walkedLines(city)) if (!KERB.has(kind)) line.slice(1).forEach((b, i) => walked.add([line[i], b], boxOf([line[i], b])))
/** People need this much room beside a pole on their path, in metres. */
const PASS = 1
/** Free places for a pole: beside all lanes, the ways of the buses, the paths of people and the houses. */
const isClear = (x, z) => driven.at(x, z, 2).every(([a, b]) => distanceToSegment(x, z, a, b) > 1.5)
  && walked.at(x, z, PASS).every(([a, b]) => distanceToSegment(x, z, a, b) > PASS)
  && swept.at(x, z, 2).every(({ head, tail }) => distanceToSegment(x, z, head, tail) > BUS.width / 2 + 0.4)
  && city.buildingLookup.at(x, z, 0.5).every(({ ring }) => !inside(ring, x, z) && ring.every((p, i) => distanceToSegment(x, z, p, ring[(i + 1) % ring.length]) > 0.4))
for (const plan of data.plans) {
  plan.posts = postsOf(plan, network, isClear)
  plan.gates = plan.gates.map((g) => g.slice(0, 3))
}
console.log('poles', data.plans.reduce((sum, p) => sum + p.posts.length, 0))
const text = JSON.stringify(data)
writeFileSync(new URL('traffic.json', folder), text)
console.log({ streets: outer.length, km: round(outer.reduce((s, e) => s + e.length, 0) / 1000), junctions: data.turns.length, turns: data.turns.reduce((s, t) => s + t.length / 2, 0), signals: data.plans.length, characters: text.length })
