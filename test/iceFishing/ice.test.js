import test from 'node:test'
import assert from 'node:assert/strict'
import { addIce, Pieces } from '../../src/iceFishing/iceMesh.js'
import { EDGE, HOLES, RISE, SEATS, UNDER, iceFloor, toMap } from '../../src/iceFishing/sheet.js'
import { addThings, obstacles } from '../../src/iceFishing/things.js'
import { distanceToSegment } from '../../src/geo/polygon.js'
import { loadCity } from '../centre.js'
import { go, walkerIn } from '../support/walk.js'

const city = loadCity()
const { terrain } = city
const { level } = terrain
const floor = iceFloor(level)
const collidersAround = () => obstacles()
const walker = walkerIn(city)
const places = []
for (let s = 5; s <= 54; s += 1.5) for (let d = UNDER; d < 11; d += 0.75) {
  const at = toMap(s, d)
  if (floor.covers(...at)) places.push({ s, d, at })
}

test('the ice carries the player at its own height, and the river beside it does not', () => {
  const onRiver = places.filter(({ d }) => d > 1.5)
  assert.ok(onRiver.length > 100)
  for (const { at } of onRiver) {
    assert.equal(terrain.water(...at), false)
    assert.ok(Math.abs(terrain.walk(...at, level + 0.3) - level - RISE) < 1e-6)
  }
  for (const [s, d] of EDGE) if (d > 1.5) assert.equal(terrain.water(...toMap(s, d + 0.3)), true)
})

test('from every place on the ice the player can walk back to the bank', () => {
  for (const { s, d, at } of places) {
    if (obstacles().some(({ x, z, r }) => Math.hypot(x - at[0], z - at[1]) < r + 0.36)) continue
    const w = walker(...at, { collidersAround })
    const isBack = [0, -3, 3].some((aside) => go(w, ...toMap(s + aside, -4), 14))
    assert.ok(isBack, `the player stays at ${s}, ${d}`)
    assert.ok(terrain.bed(w.x, w.z) > level)
  }
})

test('the player does not walk off the ice into the river', () => {
  for (let s = 8; s < 52; s += 4) {
    const w = walker(...toMap(s, -3))
    assert.equal(go(w, ...toMap(s, 20), 15), false)
    assert.equal(terrain.water(w.x, w.z), false)
    assert.ok(w.floor > level + 0.05)
  }
})

test('bridges, quays, boats, streets and trees are away from the ice', () => {
  for (const { d, at: [x, z] } of places) {
    assert.ok(city.decks.every(({ ring }) => ring.every(([a, b]) => Math.hypot(a - x, b - z) > 60)))
    assert.ok(!(Math.abs(terrain.banks.at(x, z)?.d ?? 99) < 8))
    assert.ok(city.boats.length && city.boats.every((boat) => Math.hypot(boat.x - x, boat.z - z) > 40))
    if (d < 0) continue
    assert.ok(city.trees.every(([a, b]) => Math.hypot(a - x, b - z) > 1))
    for (const { line, kind } of city.roadLookup.at(x, z, 6)) assert.ok(line.slice(1).every((q, i) => distanceToSegment(x, z, line[i], q) > 4), kind)
  }
})

test('every hole is on the thick ice, and nobody sits on the hole of another person', () => {
  for (const [x, z] of HOLES) {
    for (const a of [0, 1.5, 3, 4.5]) assert.ok(floor.covers(x + Math.cos(a) * 0.5, z + Math.sin(a) * 0.5))
    assert.ok(terrain.bed(x, z) < level - 0.8, 'the water below is deep')
    assert.ok(SEATS.every((seat) => Math.hypot(seat.x - x, seat.z - z) > 0.7))
  }
})

test('the ice and its things are a small mesh above the water', () => {
  const pieces = new Pieces(level)
  addIce(pieces)
  addThings(pieces)
  assert.ok(pieces.index.length / 3 < 9000, `${pieces.index.length / 3} triangles`)
  assert.ok(pieces.position.every(Number.isFinite))
  const { boundingSphere } = pieces.geometry()
  assert.ok(boundingSphere.radius < 40)
})
