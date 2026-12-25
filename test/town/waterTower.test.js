import test from 'node:test'
import assert from 'node:assert/strict'
import { waterTower } from '../../src/landmarks/index.js'
import { VIEWS } from '../../src/views.js'
import { LIMIT } from '../support/holes.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { samePlane } from '../support/samePlane.js'
import { walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const city = loadTown([-1, 0])
const { module, site } = outsideSite(city, waterTower.ids[0])
/** The parapet is at 57.5 m, and the pole of the flag is 8.6 m higher. */
const { near, far } = checkLandmark(module, site, { top: 66.1, within: 0.3, outside: 1.1, budget: 16000, farBudget: 1900 })

test('the tower replaces the house of the map', () => {
  const houses = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.houses.values()].flat())
  assert.deepEqual(houses.filter(({ id }) => id === waterTower.ids[0]), [])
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

test('the menu leads to free ground beside the tower', () => {
  const { from: [x, y, z] } = VIEWS.find(({ name }) => name === 'Water tower')
  assert.ok(Math.abs(y - 1.68 - city.terrain.ground(x, z)) < 0.1, `ground ${city.terrain.ground(x, z)}`)
  assert.deepEqual(walkerIn(city)(x, z).pushed(x, z), [x, z])
})
