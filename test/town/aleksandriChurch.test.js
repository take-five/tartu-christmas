import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../../src/geo/polygon.js'
import { aleksandriChurch } from '../../src/landmarks/index.js'
import { DECK_RING, FLOOR, heightAt } from '../../src/landmarks/aleksandriChurch/plan.js'
import { VIEWS } from '../../src/views.js'
import { LIMIT } from '../support/holes.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { samePlane } from '../support/samePlane.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const city = loadTown([0, 2])
const { module, site } = outsideSite(city, aleksandriChurch.ids[0])
// The blocks beside the stairs stand up to 4 m in front of the outline.
const { near, far } = checkLandmark(module, site, { top: 50.3, within: 0.6, outside: 4.2, budget: 30000, farBudget: 5000 })

test('the church replaces the house of the map', () => {
  const houses = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.houses.values()].flat())
  assert.deepEqual(houses.filter(({ id }) => id === aleksandriChurch.ids[0]), [])
})

test('the ground of the town stays below the stairs', () => {
  for (let x = 343.3; x < 346; x += 0.5) for (let z = 1751; z < 1770; z += 0.5) {
    if (inside(DECK_RING, x, z)) assert.ok(heightAt(x, z) > city.terrain.ground(x, z) - 0.05, `${x}, ${z}`)
  }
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

test('the menu leads to the front, and the player climbs to the main door, does not pass it, and goes down on the other side', () => {
  const { from: [x, y, z] } = VIEWS.find(({ name }) => name === 'Aleksandri kirik')
  assert.ok(Math.abs(y - 1.68 - city.terrain.ground(x, z)) < 0.1, `ground ${city.terrain.ground(x, z)}`)
  const w = walkerIn(city)(x, z)
  for (const place of [[337, 1774], [344.5, 1773], [344.5, 1760.4]]) assert.ok(go(w, ...place), `stopped on the way to ${place}`)
  assert.ok(Math.abs(w.y - 1.68 - FLOOR) < 0.1, `${w.y}`)
  assert.ok(!go(w, 352, 1760.4, 4))
  for (const place of [[344.5, 1760], [344.5, 1747]]) assert.ok(go(w, ...place), `stopped on the way to ${place}`)
})
