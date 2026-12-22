// Last step of the town data: nothing stands where a bus drives, and each sign stands beside the front door of the bus.
// Usage: node tools/town/clearLanes.mjs   (after finish.mjs, rides.py and levelRoads.mjs)
import { readFileSync, writeFileSync } from 'node:fs'
import { BUS, DOOR_AHEAD, FRONT, REAR } from '../../src/bus/size.js'
import { beside, insideOf, placeAt } from '../../src/bus/place.js'
import { STEP, buildTrack } from '../../src/bus/Track.js'
import { Lookup, boxOf } from '../../src/geo/Lookup.js'
import { inside } from '../../src/geo/polygon.js'
import { CHUNK, chunkOf } from '../../src/town/Chunk.js'
import { index, loadTown } from '../../test/town/town.js'

const folder = new URL('../../public/town/', import.meta.url)
const file = (key) => new URL(`${key.replace(',', '_')}.json`, folder)
/** Free room beside the mirrors, and between a bus and the edge of the platform. */
const [ROOM, PLATFORM] = [0.35, 0.95]
/** `addStop` puts the sign this far ahead of the place of a stop. */
const SIGN = 1.98
const SIGN_BEFORE_DOOR = 1.1

const rides = JSON.parse(readFileSync(new URL('rides.json', folder)))
const tracks = rides.patterns.map((p) => buildTrack(rides.edges, p))
const city = loadTown(...index.chunks)
const { terrain, town } = city
const decks = [...town.chunks.values()].flatMap((c) => c.decks.map((deck) => ({ deck, key: c.key })))

const places = new Lookup()
for (const track of tracks) for (let s = 8; s < track.length - 3; s += 1.5) {
  const place = placeAt(track, s)
  places.add({ ...place, deck: track.deck[Math.round(s / STEP)] }, boxOf([[place.x, place.z]], 7))
}
/** How far a post must move to leave the way of all buses there: { by, place }, or null when it is not in the way. */
function inTheWay(x, z, room = ROOM, level = () => true) {
  let worst = null
  for (const place of places.at(x, z)) {
    const [right, back] = insideOf(place, x, z)
    const by = BUS.width / 2 + room - Math.abs(right)
    if (by > 0 && back > FRONT - room && back < REAR + room && level(place) && by > (worst?.by ?? 0)) worst = { by, place, side: Math.sign(right) || 1 }
  }
  return worst
}

const count = { trees: 0, lamps: 0, stops: 0, shelters: 0, rails: 0, piers: 0, lost: 0 }
const files = new Map([...town.chunks.keys()].map((key) => [key, JSON.parse(readFileSync(file(key)))]))
const origin = (key) => key.split(',').map((v) => v * CHUNK)

for (const [key, data] of files) {
  const [x0, z0] = origin(key)
  const trees = []
  for (let i = 0; i < (data.trees ?? []).length; i += 5) {
    const tree = data.trees.slice(i, i + 5)
    if (inTheWay(x0 + tree[0] / 10, z0 + tree[1] / 10, 0.7)) count.trees++
    else trees.push(...tree)
  }
  if (data.trees) data.trees = trees
  data.lamps = data.lamps?.flatMap((lamp) => {
    let [x, z] = [x0 + lamp[0] / 10, z0 + lamp[1] / 10]
    if (!inTheWay(x, z)) return [lamp]
    count.lamps++
    for (let k = 0; k < 6; k++) {
      const hit = inTheWay(x, z)
      if (!hit) return [[Math.round((x - x0) * 10), Math.round((z - z0) * 10), ...lamp.slice(2)]]
      ;[x, z] = [x - hit.place.dz * hit.side * (hit.by + 0.1), z + hit.place.dx * hit.side * (hit.by + 0.1)]
    }
    count.lost++
    return []
  })
}

const stopPlaces = new Map()
rides.patterns.forEach((pattern, k) => pattern.stops.forEach(([id], i) => {
  if (!stopPlaces.has(id)) stopPlaces.set(id, placeAt(tracks[k], tracks[k].stops[i] - DOOR_AHEAD))
}))
const sheltered = new Map([...town.chunks.values()].flatMap((c) => c.stops).map((s) => [s.id, s.shelter]))
for (const data of files.values()) if (data.stops) data.stops = data.stops.filter(([id]) => !stopPlaces.has(id))
for (const [id, place] of stopPlaces) {
  const back = -3 - DOOR_AHEAD - SIGN_BEFORE_DOOR + SIGN
  const at = (right, along = 0) => beside(place, right, back + along)
  let right = BUS.width / 2 + PLATFORM
  while (right < 6 && (inTheWay(...at(right, -SIGN), 0.5) || inTheWay(...at(right + 0.8), 0.3))) right += 0.25
  const corners = [[1, -1.9], [1, 1.9], [2.6, 1.9], [2.6, -1.9], [1.8, 0]].map(([r, along]) => at(right + r, along))
  const wall = corners.some(([x, z]) => city.buildingLookup.at(x, z, 0.3).some((b) => inside(b.ring, x, z)) || terrain.water(x, z) || inTheWay(x, z, 0.2))
  const shelter = (sheltered.get(id) ?? false) && !wall
  if (sheltered.get(id) && wall) count.shelters++
  const [x, z] = at(right)
  const key = chunkOf(x, z).join()
  const [x0, z0] = origin(key)
  const data = files.get(key)
  data.stops ??= []
  data.stops.push([id, rides.stops[id], Math.round((x - x0) * 10), Math.round((z - z0) * 10), Number(shelter), Math.round(Math.atan2(-place.dz, place.dx) * 100) / 100])
  count.stops++
  // No tree in the shelter or at the door.
  if (!data.trees) continue
  const kept = []
  for (let i = 0; i < data.trees.length; i += 5) {
    const [r, b] = insideOf(place, x0 + data.trees[i] / 10, z0 + data.trees[i + 1] / 10)
    if (r > 0 && r < right + 3 && b > back - 4 && b < back + 3) count.trees++
    else kept.push(...data.trees.slice(i, i + 5))
  }
  data.trees = kept
}

for (const { deck, key } of decks) {
  const written = files.get(key).decks.find((d) => d.id === deck.id && d.line.length === deck.line.length * 2)
  deck.line.slice(1).forEach((b, i) => {
    const a = deck.line[i]
    const size = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (!size) return
    const [rx, rz] = [(b[0] - a[0]) / size, (b[1] - a[1]) / size]
    const at = (t, right) => [a[0] + (b[0] - a[0]) * t - rz * right, a[1] + (b[1] - a[1]) * t + rx * right]
    const height = (deck.heights[i] + deck.heights[i + 1]) / 2
    const floor = ({ x, z, deck: on }) => terrain.walk(x, z, on ? 1e3 : terrain.ground(x, z) + 0.3)
    const [level, below] = [(p) => Math.abs(floor(p) - height) < 1.5, (p) => floor(p) < height - 2.5]
    // The data calls the side `left` that is on the right on the map, because z grows to the south.
    ;[deck.left - 0.08, 0.08 - deck.right].forEach((right, side) => {
      if (!deck.rails[side] || ![0, 0.25, 0.5, 0.75, 1].some((t) => inTheWay(...at(t, right), 0.05, level))) return
      written.noRail ??= [[], []]
      written.noRail[side].push(i)
      count.rails++
    })
    for (let right = -deck.right; right <= deck.left; right += 0.5) if (inTheWay(...at(0.5, right), 0.6, below)) {
      written.noPier = [...new Set([...(written.noPier ?? []), i])]
      count.piers++
      break
    }
  })
}
for (const [key, data] of files) writeFileSync(file(key), JSON.stringify(data))
console.log(count)
