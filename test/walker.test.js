import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { inside } from '../src/geo/polygon.js'
import { buildTile } from '../src/tiles/buildTile.js'
import { keyOf, tileOf } from '../src/tiles/grid.js'
import { loadCity } from './centre.js'

globalThis.addEventListener ??= () => {}
globalThis.document ??= {}
const { Walker } = await import('../src/player/Walker.js')
const city = loadCity()
const { ground, level, bed } = city.terrain

const loaded = new Map()
const collidersAt = (tx, tz) => {
  const key = keyOf(tx, tz)
  if (!loaded.has(key)) loaded.set(key, buildTile(tx, tz, false, city).colliders)
  return loaded.get(key)
}
const world = {
  city,
  isOpen: () => true,
  collidersAround: (x, z) => {
    const [tx, tz] = tileOf(x, z)
    return [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((k) => collidersAt(tx + i, tz + k)))
  },
}
const walker = (x, z, extra = {}) => {
  const w = new Walker(new THREE.PerspectiveCamera(), { addEventListener() {} }, { ...world, ...extra })
  w.show({ from: [x, city.terrain.walk(x, z, 50) + 1.68, z], to: [x + 1, 0, z] })
  return w
}
/** Walks towards a point until it is reached or the time is over. */
function go(w, x, z, seconds = 60) {
  w.held.add('KeyW')
  for (let t = 0; t < seconds * 60; t++) {
    if (Math.hypot(x - w.x, z - w.z) < 0.5) return true
    w.yaw = Math.atan2(w.x - x, w.z - z)
    w.update(1 / 60)
  }
  return false
}

test('water stops the player, and the Kaarsild leads over it', () => {
  const swimmer = walker(152, -75)
  assert.equal(go(swimmer, 215, -60, 40), false)
  assert.ok(bed(swimmer.x, swimmer.z) >= level)
  const [start, end] = [[164, -60.5], [228, -90.6]]
  const w = walker(...start)
  assert.equal(go(w, ...end), true)
  assert.ok(ground(196, -75.5) === level)
})

test('the player cannot leave a bridge into the river', () => {
  const w = walker(196, -75.5)
  assert.equal(go(w, 206, -40, 15), false)
  assert.ok(city.terrain.walk(w.x, w.z, w.floor) > level + 3)
})

test('the eyes follow the height of the ground', () => {
  const w = walker(-32, -104)
  assert.equal(go(w, -54, -177), true)
  assert.ok(Math.abs(w.y - 1.68 - ground(w.x, w.z)) < 0.2)
})

test('the player stops before the edge of the area', () => {
  const w = walker(-600, 380)
  const { area } = city
  go(w, -760, 560, 200)
  assert.ok(inside(area, w.x, w.z))
})

test('a tile that is not loaded is closed', () => {
  const w = walker(120, 0, { isOpen: (x) => x < 128 })
  go(w, 160, 0, 20)
  assert.ok(w.x < 128)
})

test("the player walks over Angel's Bridge and under it", () => {
  const over = walker(-272.5, 72)
  assert.equal(go(over, -294, 41.5), true)
  const under = walker(-262, 47.5)
  assert.ok(under.floor < 17)
  assert.equal(go(under, -304, 63.5), true)
  assert.ok(under.floor < 21)
})

test("the player walks over the Devil's Bridge and under it", () => {
  const [a, b] = [[-398.5, 122], [-372.5, 136]]
  assert.equal(go(walker(...a), ...b), true)
  const deck = city.decks.find((d) => d.name === 'Kuradisild')
  const [x, z] = [(deck.from[0] + deck.to[0]) / 2, (deck.from[1] + deck.to[1]) / 2]
  const w = walker(x + 7, z - 14)
  assert.equal(go(w, x - 7, z + 14), true)
})

test('the player can enter the nave of the cathedral but not its walls', () => {
  const w = walker(-424, -16)
  assert.ok(inside(w.world.city.landmarks.find((l) => l.id === 68815).ring, w.x, w.z))
  assert.equal(go(w, -480, -16, 40), false)
})

test('a wall blocks only its range of heights', () => {
  const ring = [[240, -270], [241, -270], [241, -250], [240, -250]]
  const at = (extra) => {
    const w = walker(234, -260, { collidersAround: () => [{ ring, ...extra }] })
    return go(w, 246, -260, 20)
  }
  const floor = ground(240, -260)
  assert.equal(at({}), false)
  assert.equal(at({ y0: floor + 3 }), true)
  assert.equal(at({ y1: floor - 3 }), true)
})

test('every large bridge can be crossed on both sides, in both directions', () => {
  for (const deck of city.decks.filter((d) => d.landmark && d.width > 7)) {
    const { from, to, width, name } = deck
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    const r = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
    // The middle of the pavement, or of one of the two paths of Kaarsild.
    const aside = width > 10 ? width / 2 - 1.3 : 2
    for (const d of [-aside, aside]) {
      const at = (s) => [from[0] + r[0] * s - r[1] * d, from[1] + r[1] * s + r[0] * d]
      const [a, b] = [at(-5), at(length + 5)]
      assert.equal(go(walker(...a), ...b, 120), true, `${name} at ${d}`)
      assert.equal(go(walker(...b), ...a, 120), true, `${name} back at ${d}`)
    }
  }
})
