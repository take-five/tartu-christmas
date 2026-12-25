import test from 'node:test'
import assert from 'node:assert/strict'
import { buildTile } from '../../src/tiles/buildTile.js'
import { inside } from '../../src/geo/polygon.js'
import { layoutOf } from '../../src/windowGuests/layout.js'
import { guestPlaces, overlap } from '../../src/windowGuests/places.js'
import { loadCity } from '../centre.js'

const city = loadCity()
const { ground } = city.terrain
/** The tiles with Raekoja plats, Rüütli, Küüni and Ülikooli. */
const tiles = [[-1, -2], [-1, -1], [-1, 0], [0, -1], [0, 0]].map(([tx, tz]) => buildTile(tx, tz, true, city))
const places = tiles.flatMap(({ places }) => places)
const at = ({ origin, right, into }, [u, v]) => origin.map((c, i) => c + right[i] * u + into[i] * v)
const corners = (p) => [[p.from, 0.05], [p.to, 0.05], [p.to, p.deep], [p.from, p.deep]].map((c) => at(p, c))

test('most cafes, pubs and restaurants on the streets of the centre have a room for real guests', () => {
  assert.ok(places.length >= 45, `${places.length} places`)
  const near = (x, z) => places.some((p) => Math.hypot(...at(p, [p.length / 2, 0]).map((v, i) => v - [x, z][i])) < 8)
  for (const [name, x, z] of [['Raekoja plats 9', 53, -3], ['Raekoja plats 10', 26, -32], ['Raekoja plats 16', 88, -48], ['Rüütli', -18, -80], ['Küüni', 47, 38], ['Ülikooli', -105, -86]]) assert.ok(near(x, z), name)
})

test('a room stays inside its house, above the ground and away from the other rooms', () => {
  const houses = [...city.byTile.buildings.values(), ...city.byTile.landmarks.values()].flat().map(({ ring }) => ring).filter(Boolean)
  for (const p of places) {
    assert.ok(houses.some((ring) => corners(p).every((c) => inside(ring, ...c))), `${p.kind} at ${p.origin}`)
    for (const c of corners(p)) assert.ok(p.floor > ground(...c), `the ground comes through the floor of ${p.kind} at ${p.origin}`)
    assert.ok(p.low - p.floor < 0.9 && p.top - p.floor > 2.6)
  }
  for (const { places: own } of tiles) for (const [i, a] of own.entries()) for (const b of own.slice(0, i)) assert.ok(!overlap(a, b))
})

test('tables and guests have space between the glass and the walls', () => {
  for (const p of places) {
    const { tables, chairs, guests } = layoutOf(p)
    for (const { at: [u, v] } of [...chairs, ...guests]) assert.ok(u > p.from + 0.25 && u < p.to - 0.25 && v > 0.8 && v < p.deep - 0.25, `${p.kind} at ${p.origin}: ${u}, ${v}`)
    for (const [i, a] of tables.entries()) for (const b of tables.slice(0, i)) assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) > 1.4)
    for (const [i, a] of guests.entries()) for (const b of guests.slice(0, i)) assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) > 0.7, `two guests of ${p.kind} at ${p.origin}`)
  }
  const filled = places.filter((p) => layoutOf(p).guests.length >= 2)
  assert.ok(filled.length > places.length * 0.9, `${filled.length} of ${places.length}`)
})

test('two places have different tables, and one place has the same tables at each visit', () => {
  const [a, b] = places.filter(({ kind }) => kind === 'pub')
  assert.deepEqual(layoutOf(a), layoutOf(a))
  assert.notDeepEqual(layoutOf(a).guests, layoutOf(b).guests)
})
