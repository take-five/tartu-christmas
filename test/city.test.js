import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { area, inside, distanceToSegment } from '../src/geo/polygon.js'
import { locate } from '../src/square/layout.js'

const url = (path) => new URL(`../${path}`, import.meta.url)
const read = (path) => JSON.parse(readFileSync(url(path)))
const city = read('public/city.json')
const plats = read('src/data/plats.json')
const byId = new Map(city.buildings.map((b) => [b.id, b]))
// The polygon of the centre plus 100 m, as in tools/centre/area.py.
const [X0, Z0, X1, Z1] = [-918, -858, 726, 568]

const distanceTo = (ring, x, z) => Math.min(...ring.map((p, i) => distanceToSegment(x, z, p, ring[(i + 1) % ring.length])))

test('the file is small and has no broken numbers', () => {
  assert.ok(statSync(url('public/city.json')).size <= 1.5e6)
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') Object.values(v).forEach(walk)
    else assert.ok(typeof v !== 'number' ? v !== null : Number.isFinite(v))
  }
  walk(city)
})

test('buildings by the square keep their approved ring, and their height unless they have a survey roof', () => {
  const square = plats.buildings.filter((b) => b.ring.some(([x, z]) => {
    const [u, v] = locate(x, z)
    return u > -75 && u < 150 && Math.abs(v) < 75
  }))
  assert.ok(square.length > 30)
  for (const old of square) {
    const now = byId.get(old.id)
    assert.ok(now, `building ${old.id}`)
    assert.deepEqual([now.ring, now.levels], [old.ring, old.levels], `building ${old.id}`)
    if (!now.roof) assert.equal(now.height, old.height, `building ${old.id}`)
  }
})

test('every ring is inside the terrain and has the usual direction', () => {
  const { buildings, water, parks, grass, courts, decks, stairs } = city
  for (const item of [...buildings, ...water, ...parks, ...grass, ...courts, ...decks, ...stairs]) {
    assert.ok(item.ring.length >= 3)
    assert.ok(area(item.ring) > 0, `direction of ${item.id ?? item.kind}`)
    for (const [x, z] of item.ring) assert.ok(x >= X0 && x <= X1 && z >= Z0 && z <= Z1, `${item.id ?? item.kind}`)
  }
})

test('roof faces lie over their ring and reach the building height', () => {
  const roofed = city.buildings.filter((b) => b.roof)
  assert.ok(roofed.length > 450)
  for (const { id, ring, height, roof } of roofed) {
    for (const i of [...roof.faces, ...roof.walls].flat()) {
      const [x, y, z] = roof.points[i]
      assert.ok(inside(ring, x, z) || distanceTo(ring, x, z) < 0.3, `building ${id}: roof beyond the walls`)
      assert.ok(y >= 0 && y <= height + 0.01, `building ${id}: roof height ${y}`)
    }
    assert.ok(Math.abs(Math.max(...roof.points.map((p) => p[1])) - height) < 0.05, `building ${id}: height`)
  }
})

test('the university main building has its real height', () => {
  assert.equal(byId.get(245967087).height, 27)
})

test('the landmarks of both banks and the hill are there', () => {
  const named = (list, name) => list.some((o) => o.name === name)
  for (const name of ['Tartu toomkirik', 'Tartu tähetorn', 'Jaani kirik', 'Raekoda']) assert.ok(named(city.buildings, name), name)
  for (const name of ['Toomemägi', 'Ülejõe park', 'Keskpark']) assert.ok(named(city.parks, name), name)
  for (const name of ['Inglisild', 'Kuradisild', 'Kaarsild', 'Vabadussild', 'Rahu sild', 'Kroonuaia sild']) assert.ok(named(city.decks, name), name)
  for (const name of ['Karl Ernst von Baer', 'Kristjan Jaak Peterson', 'Suudlevad tudengid']) assert.ok(named(city.statues, name), name)
  assert.equal(city.courts.filter((c) => c.sport === 'tennis').length, 5)
})

test('the river, stairs, trees and lamps are there', () => {
  assert.equal(city.water.filter((w) => w.kind === 'river').length, 1)
  assert.ok(city.stairs.length > 100)
  for (const s of city.stairs) assert.ok(s.top >= s.bottom, `stairs ${s.id}`)
  assert.ok(city.trees.length > 4000 && city.lamps.length > 40)
})

test('no tree stands in a building', () => {
  const blocked = city.trees.filter(([x, z]) => city.buildings.some((b) => inside(b.ring, x, z) && distanceTo(b.ring, x, z) > 0.3 && !b.holes))
  assert.deepEqual(blocked, [])
})
