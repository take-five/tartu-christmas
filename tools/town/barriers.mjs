// Puts the fences, walls and hedges of the map into the files of the town. It can run again, and it does not change other data.
// Usage: node tools/town/barriers.mjs <map file from Overpass>   (after parkCars.mjs and tools/streets/pack.mjs)
import { readFileSync, writeFileSync } from 'node:fs'
import { roadWidth } from '../../src/city/roads.js'
import { Lookup, boxOf } from '../../src/geo/Lookup.js'
import { distanceToSegment, inside } from '../../src/geo/polygon.js'
import { tileOf } from '../../src/tiles/grid.js'
import { CHUNK, chunkOf } from '../../src/town/Chunk.js'
import { numbersOf } from '../../src/town/barrierKinds.js'
import { index, loadTown } from '../../test/town/town.js'
import { readMap } from './traffic/osm.mjs'

const STEP = 0.2
/** A shorter piece looks like a lost board. */
const SHORTEST = 0.8
/** Free room on each side of a way, in metres. The player is 0.7 m wide. */
const BESIDE_WAY = 0.6
const RAILS = 2.2
/** Open width of a gate for people and of a gate for vehicles. The map has both as one point. */
const GATE = { gate: 0.7, lift_gate: 2, swing_gate: 2, sliding_gate: 2, entrance: 0.8, kissing_gate: 0.7, bollard: 1 }
/** Two lines of the same fence, from the map and from data/streets, are not farther apart than this. */
const SAME = 1.6
const TIMBER = 1

const city = loadTown(...index.chunks)
const { centreArea, terrain, town } = city
const { ways, nodes } = readMap(process.argv[2])

const segments = (items, lineOf) => {
  const lookup = new Lookup()
  for (const item of items) lineOf(item).slice(1).forEach((b, i) => lookup.add({ item, a: lineOf(item)[i], b }, boxOf([lineOf(item)[i], b], 1)))
  return lookup
}
const roads = segments([...city.roads, ...[...town.chunks.values()].flatMap((c) => c.roads)].filter((r) => !r.area), (r) => r.line)
const described = segments(city.barriers, (b) => b.line)
const gates = new Lookup()
for (const { tags, x, z } of nodes.values()) if (GATE[tags.barrier]) gates.add({ x, z, half: GATE[tags.barrier] }, boxOf([[x, z]], 0.5))

const reach = ({ kind, ...road }) => (kind === 'railway' ? RAILS : roadWidth({ kind, ...road }) / 2 + BESIDE_WAY)
/** Whether a way, a house or another thing leaves no room for a barrier at a place. */
function taken(x, z) {
  if (inside(centreArea, x, z) || town.plots.covers(x, z) || !town.at(x, z) || terrain.water(x, z)) return true
  if (city.buildingLookup.at(x, z).some(({ ring }) => inside(ring, x, z))) return true
  if (roads.at(x, z, 8).some(({ item, a, b }) => distanceToSegment(x, z, a, b) < reach(item))) return true
  if (gates.at(x, z, 3).some((g) => Math.hypot(g.x - x, g.z - z) < g.half)) return true
  if (described.at(x, z, SAME).some(({ a, b }) => distanceToSegment(x, z, a, b) < SAME)) return true
  if (town.at(x, z).stops.some((s) => Math.hypot(s.x - x, s.z - z) < 3)) return true
  return city.standing(x - 4, x + 4, z - 4, z + 4).some((c) => (c.ring ? inside(c.ring, x, z) || c.ring.some((p, i) => distanceToSegment(x, z, p, c.ring[(i + 1) % c.ring.length]) < 0.2) : Math.hypot(c.x - x, c.z - z) < 0.5))
}

/** An even number from 0 to 1 for a way of the map, equal in each run. */
const chance = (id, salt) => {
  const v = Math.sin(id * 12.9898 + salt * 78.233) * 43758.5453
  return v - Math.floor(v)
}
const pick = (list, id, salt) => list[Math.floor(chance(id, salt) * list.length)]
const number = (text) => (Number.parseFloat(text) > 0.2 ? Math.min(4, Number.parseFloat(text)) : undefined)
const NAMED = { green: 'greenWood', brown: 'brownWood', red: 'redWood', yellow: 'yellowWood', grey: 'greyWood', gray: 'greyWood', black: 'darkWood' }

const nearTimber = (points) => points.some(([x, z]) => city.buildingLookup.at(x, z, 12).some((h) => h.type === TIMBER))

/** What stands along a way of the map. Most ways have no details, and GUESSES.md lists what is a guess here. */
function lookOf({ id, tags, points }) {
  const height = number(tags.height)
  const { barrier } = tags
  const type = tags.fence_type ?? tags.material ?? tags.wall ?? ''
  if (barrier === 'hedge') {
    const green = /evergreen/.test(tags.leaf_cycle ?? '') || /needle/.test(tags.leaf_type ?? '') || (!tags.leaf_type && !tags.leaf_cycle && chance(id, 1) < 0.35)
    return { kind: 'hedge', colour: green ? 'needles' : 'twigs', height: Math.min(3, height ?? 1 + chance(id, 2) * 0.8) }
  }
  if (barrier === 'wall') {
    const brick = /brick/.test(`${type}${tags.wall ?? ''}`)
    return { kind: 'wall', ...(brick && { material: 'brick' }), colour: brick ? 'brick' : /concrete/.test(type) ? 'concrete' : 'stone', height: height ?? 1.4 }
  }
  if (barrier === 'retaining_wall') return { kind: barrier, colour: 'stone', height: height ?? 0.5 }
  if (barrier === 'guard_rail') return { kind: barrier, colour: 'zinc', height: 0.75 }
  const fence = (material, colour, tall) => ({ kind: 'fence', material, colour: NAMED[tags.colour] ?? colour, height: height ?? Math.round(tall * 10) / 10 })
  if (/concrete|panel|stone/.test(type)) return { ...fence('panel', 'concrete', 1.8), colour: 'concrete' }
  if (/wire|chain|mesh/.test(type)) return { ...fence('mesh', '', 1.5), colour: pick(['zinc', 'greenWire'], id, 3) }
  if (/metal|railing|bars|steel|iron/.test(type) || barrier === 'handrail') return { ...fence('rods', '', barrier === 'handrail' ? 1 : 1.4), colour: 'iron' }
  if (/wood|slatted|pole|split/.test(type) || nearTimber(points)) return fence(chance(id, 4) < 0.8 ? 'boards' : 'planks', pick(['greyWood', 'greyWood', 'darkWood', 'brownWood', 'brownWood', 'redWood', 'greenWood', 'yellowWood'], id, 5), 1.4 + chance(id, 6) * 0.5)
  return { ...fence('mesh', '', 1.5), colour: pick(['zinc', 'greenWire'], id, 3) }
}

/** The points of a line without those that are close together. Round hedges have many of them, and a very short piece is not drawn. */
const spaced = (points) => points.reduce((kept, p, i) => {
  const near = kept.length > 1 && Math.hypot(p[0] - kept.at(-1)[0], p[1] - kept.at(-1)[1]) < 0.9
  // The end of the line stays, because another fence can begin there.
  if (near && i === points.length - 1) return [...kept.slice(0, -1), p]
  return near ? kept : [...kept, p]
}, [])

const WANTED = new Set(['fence', 'wall', 'hedge', 'retaining_wall', 'guard_rail', 'handrail'])
const found = new Map()
const total = {}
for (const way of ways.values()) {
  if (!WANTED.has(way.tags.barrier) || ['underground', 'underwater'].includes(way.tags.location) || way.tags.indoor === 'yes') continue
  const look = lookOf(way)
  const points = spaced(way.points)
  points.slice(1).forEach((b, i) => {
    const a = points[i]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const count = Math.ceil(length / STEP)
    const at = (k) => [a[0] + ((b[0] - a[0]) * k) / count, a[1] + ((b[1] - a[1]) * k) / count]
    let [from, tile] = [null, null]
    const end = (k) => {
      if (from !== null && ((k - from) * length) / count >= SHORTEST) {
        const line = [at(from), at(k)]
        const key = chunkOf(...at((from + k) / 2)).join()
        if (!found.has(key)) found.set(key, [])
        found.get(key).push(...numbersOf({ ...look, line }, ...key.split(',').map((v) => v * CHUNK)))
        total[look.material ?? look.kind] = (total[look.material ?? look.kind] ?? 0) + ((k - from) * length) / count
      }
      from = null
    }
    for (let k = 0; k <= count; k++) {
      const p = at(k)
      if (taken(...p)) {
        // The last free place is one step back.
        if (from !== null) end(k - 1)
        continue
      }
      const here = tileOf(...p).join()
      if (from !== null && here !== tile) end(k)
      if (from === null) [from, tile] = [k, here]
    }
    end(count)
  })
}

for (const [cx, cz] of index.chunks) {
  const file = new URL(`../../public/town/${cx}_${cz}.json`, import.meta.url)
  const { barriers, ...data } = JSON.parse(readFileSync(file))
  const own = found.get(`${cx},${cz}`)
  writeFileSync(file, JSON.stringify(own ? { ...data, barriers: own } : data))
}
console.log(Object.fromEntries(Object.entries(total).map(([name, metres]) => [name, `${(metres / 1000).toFixed(1)} km`])))
