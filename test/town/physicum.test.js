import test from 'node:test'
import assert from 'node:assert/strict'
import { chemicum, physicum } from '../../src/landmarks/index.js'
import { VIEWS } from '../../src/views.js'
import { LIMIT } from '../support/holes.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { samePlane } from '../support/samePlane.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const city = loadTown([-3, 1], [-3, 2])
const PLACES = [
  // The porch and the lecture hall stand outside the simplified outlines. The way goes to the yard below the bridge.
  { name: 'Physicum', module: physicum, limits: { top: 55.8, within: 0.3, outside: 3.8, budget: 30000 }, way: [[-1836.9, 1546.6]], door: [-1841.5, 1535.8] },
  { name: 'Chemicum', module: chemicum, limits: { top: 57.2, within: 0.8, outside: 4, budget: 30000 }, way: [[-1686.7, 1453.3]], door: [-1693, 1455.8] },
].map((place) => ({ ...place, ...outsideSite(city, place.module.ids[0]) }))

for (const { name, module, site, limits, way, door } of PLACES) {
  const { near, far } = checkLandmark(module, site, limits)

  test(`${name} replaces the house of the map`, () => {
    const houses = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.houses.values()].flat())
    assert.deepEqual(houses.filter(({ id }) => id === module.ids[0]), [])
  })

  test(`nobody sees through the walls of ${name}`, () => {
    for (const size of holesIn({ module, site })) assert.ok(size < LIMIT, `${size} m²`)
  })

  test(`no two surfaces of a different look lie in one plane in ${name}, because they would flicker`, () => {
    for (const { ctx } of [near, far]) {
      const pairs = samePlane(Object.entries(ctx.builders).map(([key, b]) => [key, b.arrays()]), { gap: 0.0005, least: 0.05 })
      assert.deepEqual(pairs.slice(0, 12).map(({ a, b, area, at }) => [a.name, b.name, +area.toFixed(1), ...at.map(Math.round)].join(' ')), [])
    }
  })

  test(`the menu leads to ${name}, and the player walks to the door and not through it`, () => {
    const { from: [x, y, z] } = VIEWS.find((view) => view.name === name)
    assert.ok(Math.abs(y - 1.68 - city.terrain.ground(x, z)) < 0.1, `ground ${city.terrain.ground(x, z)}`)
    const w = walkerIn(city)(x, z)
    for (const place of way) assert.ok(go(w, ...place), `stopped on the way to ${place}`)
    assert.ok(!go(w, ...door, 4))
  })
}

test('the player walks below the bridge into the yard of Physicum', () => {
  const w = walkerIn(city)(-1922.6, 1526.2)
  assert.ok(go(w, -1912.9, 1519))
  assert.ok(go(w, -1886.8, 1520.1))
})
