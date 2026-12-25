import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../../src/geo/polygon.js'
import { eeden } from '../../src/landmarks/index.js'
import { BAY, PYLON, WALLS } from '../../src/landmarks/eeden/plan.js'
import { VIEWS } from '../../src/views.js'
import { LIMIT } from '../support/holes.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { samePlane } from '../support/samePlane.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const city = loadTown([2, 0], [2, 1])
const { module, site } = outsideSite(city, eeden.ids[0])
const [px, pz] = PYLON.at
const pylon = [[px - 2, pz - 2], [px + 2, pz - 2], [px + 2, pz + 2], [px - 2, pz + 2]]
/** The name on the roof of the cinema reaches 18.2 m. */
const { near, far } = checkLandmark(module, site, { top: 18.2, within: 0.6, outside: 0.6, rings: [pylon], budget: 40000, farBudget: 5000 })
const blocked = (x, z) => near.ctx.colliders.some(({ ring }) => ring && inside(ring, x, z))

test('the shopping centre replaces the house of the map', () => {
  const houses = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.houses.values()].flat())
  assert.deepEqual(houses.filter(({ id }) => id === eeden.ids[0]), [])
})

test('nobody sees through its walls', () => {
  for (const size of holesIn({ module, site })) assert.ok(size < LIMIT, `${size} m²`)
})

test('no two surfaces of a different look lie in one plane, because they would flicker', () => {
  for (const { ctx } of [near, far]) {
    const pairs = samePlane(Object.entries(ctx.builders).map(([name, b]) => [name, b.arrays()]), { gap: 0.0005, least: 0.05 })
    assert.deepEqual(pairs.slice(0, 12).map(({ a, b, area, at }) => [a.name, b.name, +area.toFixed(1), ...at.map(Math.round)].join(' ')), [])
  }
})

test('the player stops at the walls and can stand before each entrance', () => {
  const doors = [['tower', 3.4], ['notchBack', 3.2], ['north', 10.3], ['north', 16], ['north', 35.6], ['corner', 2.7], ['corner', 7], ['high', 8.5], ['slot', 2.2], ['west', 11.6], ['west', 22.7], ['west', 26.3], ['low', 39]]
  for (const [wall, s] of doors) {
    const [front, back] = [1, -1].map((d) => WALLS[wall].at(s, 0, d))
    assert.ok(!blocked(front[0], front[2]), `in front of ${wall} at ${s} m`)
    assert.ok(blocked(back[0], back[2]), `behind ${wall} at ${s} m`)
  }
})

test('the bay for deliveries is open', () => {
  const [x, , z] = WALLS.west.at((BAY.from + BAY.to) / 2, 0, -2)
  assert.ok(!blocked(x, z))
})

test('the menu leads to free ground in front of the main entrance', () => {
  const { from } = VIEWS.find(({ name }) => name === 'Eeden')
  const [x, y, z] = from
  assert.ok(!blocked(x, z))
  const [tx, , tz] = WALLS.tower.at(3.4, 0, 1.2)
  assert.ok(go(walkerIn(city)(x, z), tx, tz), 'the player walks from there to the doors')
  assert.ok(Math.abs(y - 1.68 - city.terrain.ground(x, z)) < 0.1, `eyes ${y - city.terrain.ground(x, z)} m above the ground`)
})
