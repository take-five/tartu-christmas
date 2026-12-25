import test from 'node:test'
import assert from 'node:assert/strict'
import { buildTile } from '../../src/tiles/buildTile.js'
import { ROOMS } from '../../src/rooms/list.js'
import { hallParts } from '../../src/rooms/mall/hall.js'
import { inside } from '../../src/geo/polygon.js'
import { layoutOf } from '../../src/windowGuests/layout.js'
import { hallPlaces, overlap } from '../../src/windowGuests/places.js'
import { chunkOf } from '../../src/town/Chunk.js'
import { loadCity } from '../centre.js'
import { loadTown } from '../town/town.js'

const city = loadCity()
const { ground } = city.terrain
/** The tiles with Raekoja plats, Rüütli, Küüni and Ülikooli. */
const tiles = [[-1, -2], [-1, -1], [-1, 0], [0, -1], [0, 0]].map(([tx, tz]) => buildTile(tx, tz, true, city))
const places = tiles.flatMap(({ places }) => places)
const at = ({ origin, right, into }, [u, v]) => origin.map((c, i) => c + right[i] * u + into[i] * v)
const corners = (p) => [[p.from, 0.05], [p.to, 0.05], [p.to, p.deep], [p.from, p.deep]].map((c) => at(p, c))

/** WindowGuests.js hides all panes of this kind of shop in the box around the glass of a place, so that glass must have each one of them. */
function keepsPanes({ origin, right, into, length, glass }, { position, win }) {
  const heights = glass.position.filter((_, i) => i % 3 === 1)
  const [low, high] = [Math.min(...heights) - 0.02, Math.max(...heights) + 0.02]
  const isHere = ([x, y, z]) => {
    const [u, v] = [right, into].map(([a, b]) => (x - origin[0]) * a + (z - origin[1]) * b)
    return Math.abs(v) < 0.15 && u > -0.01 && u < length + 0.01 && y > low && y < high
  }
  const kindOf = (seed) => Math.floor(seed % 32)
  const cornersIn = (list, wins) => new Set(Array.from({ length: list.length / 3 }, (_, i) => [...list.subarray(i * 3, i * 3 + 3)]).filter((c, i) => wins[i * 4 + 3] > 1.1 && kindOf(wins[i * 4 + 2]) === kindOf(glass.win[2]) && isHere(c)).map((c) => c.map((n) => n.toFixed(2)).join())).size
  return cornersIn(glass.position, glass.win) === cornersIn(position, win)
}

test('most cafes, pubs and restaurants on the streets of the centre have a room for real guests', () => {
  assert.ok(places.length >= 50, `${places.length} places`)
  const near = (x, z) => places.some((p) => Math.hypot(...at(p, [p.length / 2, 0]).map((v, i) => v - [x, z][i])) < 8)
  for (const [name, x, z] of [['Raekoja plats 9', 53, -3], ['Raekoja plats 10', 26, -32], ['Raekoja plats 16', 88, -48], ['Rüütli', -18, -80], ['Küüni', 47, 38], ['Ülikooli', -105, -86]]) assert.ok(near(x, z), name)
})

test('a room stays inside its house, above the ground and away from the other rooms', () => {
  const houses = [...city.byTile.buildings.values(), ...city.byTile.landmarks.values()].flat().map(({ ring }) => ring).filter(Boolean)
  for (const p of places) {
    const taken = [...layoutOf(p).guests, ...layoutOf(p).chairs].flatMap(({ at: [u, v] }) => [[-0.3, 0], [0.3, 0], [0, 0.3], [0, -0.3]].map(([a, b]) => at(p, [u + a, v + b])))
    assert.ok(houses.some((ring) => taken.every((c) => inside(ring, ...c))), `${p.kind} at ${p.origin}`)
    for (const c of corners(p)) assert.ok(p.floor > ground(...c), `the ground comes through the floor of ${p.kind} at ${p.origin}`)
    assert.ok(p.low - p.floor < 0.9 && p.floor - p.low < 0.6 && p.top - p.floor > 2.6)
  }
  for (const { places: own, parts } of tiles) for (const p of own) assert.ok(keepsPanes(p, parts.window.arrays), `${p.kind} at ${p.origin} loses a pane`)
  for (const { places: own } of tiles) for (const [i, a] of own.entries()) for (const b of own.slice(0, i)) assert.ok(!overlap(a, b))
})

test('tables and guests have space between the glass and the walls', () => {
  for (const p of places) {
    const { tables, chairs, guests } = layoutOf(p)
    for (const { at: [u, v] } of [...chairs, ...guests]) assert.ok(u > p.clear[0] + 0.25 && u < p.clear[1] - 0.25 && v > 0.75 && v < p.deep - 0.25, `${p.kind} at ${p.origin}: ${u}, ${v}`)
    for (const [i, a] of tables.entries()) for (const b of tables.slice(0, i)) assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) > 1.4)
    for (const [i, a] of guests.entries()) for (const b of guests.slice(0, i)) assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) > 0.7, `two guests of ${p.kind} at ${p.origin}`)
  }
  const filled = places.filter((p) => layoutOf(p).guests.length >= 2)
  assert.ok(filled.length > places.length * 0.95, `${filled.length} of ${places.length}`)
})

test('two places have different tables, and one place has the same tables at each visit', () => {
  const [a, b] = places.filter(({ kind }) => kind === 'pub')
  assert.deepEqual(layoutOf(a), layoutOf(a))
  assert.notDeepEqual(layoutOf(a).guests, layoutOf(b).guests)
})

test('the cafes in the malls have rooms that do not reach into the hall or out of the house', async () => {
  let count = 0
  for (const room of ROOMS.filter(({ hall }) => hall)) {
    const town = loadTown(chunkOf(...room.frame.at(0, 0)))
    for (const { from: k, to, goods } of await hallParts(room, 0)) {
      if (k !== to || !goods.index.length) continue
      const { sides, y } = room.hall.storeys[k]
      const ring = sides.map(({ from }) => room.frame.at(...from))
      for (const p of hallPlaces(goods, { room, k, floor: 0, buildings: town.buildingLookup })) {
        count++
        assert.ok(keepsPanes(p, goods.arrays()), `${p.kind} of ${room.name} loses a pane`)
        for (const c of [...corners(p).slice(2), ...layoutOf(p).guests.map(({ at: spot }) => at(p, spot))]) {
          assert.ok(!inside(ring, ...c), `${p.kind} of ${room.name} is in the hall`)
          assert.ok(town.buildingLookup.at(...c).some((b) => inside(b.ring, ...c)), `${p.kind} of ${room.name} is outside`)
        }
        assert.ok(p.floor > y && Math.abs(p.floor - p.low) < 0.01)
      }
    }
  }
  assert.ok(count >= 15, `${count} places`)
})
