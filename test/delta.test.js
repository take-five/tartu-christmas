import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../src/geo/polygon.js'
import { delta } from '../src/landmarks/index.js'
import { atRiver } from '../src/landmarks/delta/plan.js'
import { VIEWS } from '../src/views.js'
import { loadCity } from './centre.js'
import { LIMIT } from './support/holes.js'
import { checkLandmark, holesIn } from './support/landmark.js'

const [ID, BLACK] = [771703015, 771703016]
const city = loadCity()
const site = city.landmarks.find(({ id }) => id === ID)
const { near, far } = checkLandmark(delta, site, { top: 15.1, within: 0.2, outside: 0.4, budget: 25000, farBudget: 6500 })

test('the black house beside it has its place, height and budget, and no holes', () => {
  const black = city.landmarks.find(({ id }) => id === BLACK)
  checkLandmark(delta, black, { top: 15.7, within: 0.2, outside: 0.4, budget: 9000, farBudget: 3000 })
  for (const size of holesIn({ module: delta, site: black })) assert.ok(size < LIMIT, `${size} m²`)
})

test('the Delta centre replaces the ordinary houses of the map', () => {
  assert.equal(site.module, delta)
  assert.deepEqual(city.buildings.filter(({ id }) => id === ID || id === BLACK), [])
})

test('nobody sees through the walls of the Delta centre', () => {
  const [close, distant] = holesIn({ module: delta, site })
  assert.ok(close < LIMIT, `${close} m²`)
  assert.ok(distant < LIMIT, `${distant} m² far away`)
})

test('golden fins cover the upper storeys on all sides, and none reach the ground', () => {
  for (const { ctx } of [near, far]) {
    const heights = ctx.metal.position.filter((_, i) => i % 3 === 1 && ctx.metal.color[i - 1] > 2.5 * ctx.metal.color[i + 1])
    assert.ok(heights.length > 3000, `${heights.length} corners`)
    assert.ok(Math.min(...heights) > -1 && Math.max(...heights) > 14.5)
  }
})

test('people walk below the upper storeys at the café and at the south tip, and not through the glass', () => {
  const blocked = ([x, z]) => near.ctx.colliders.some((c) => (c.ring ? inside(c.ring, x, z) : Math.hypot(c.x - x, c.z - z) < c.r + 0.3))
  for (const place of [atRiver(34, 2), atRiver(60, 2), atRiver(96, 4), atRiver(110, 5)]) assert.ok(!blocked(place), `${place}`)
  for (const place of [atRiver(60, 5), atRiver(10, 5), atRiver(38.1, 1)]) assert.ok(blocked(place), `${place}`)
})

test('the menu leads to the Delta centre', () => {
  const { from: [x, y, z] } = VIEWS.find(({ name }) => name === 'Delta centre')
  assert.ok(!inside(site.ring, x, z))
  assert.ok(Math.abs(y - city.terrain.ground(x, z) - 1.68) < 0.3, `${y - city.terrain.ground(x, z)} m above the ground`)
})
