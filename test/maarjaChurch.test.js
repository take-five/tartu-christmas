import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../src/geo/polygon.js'
import * as maarjaChurch from '../src/landmarks/maarjaChurch.js'
import { loadCity } from './centre.js'
import { checkLandmark } from './support/landmark.js'

const city = loadCity()
const { module, ...site } = city.landmarks.find((l) => l.id === maarjaChurch.ids[0])

test('Maarja kirik has its new tower in place of the old house', () => {
  // The weathercock is 55 m above the ground, and the steps reach 2.6 m out.
  const { near } = checkLandmark(maarjaChurch, site, { top: 82.4, outside: 3.2, budget: 20000 })
  assert.equal(module, maarjaChurch)
  assert.ok(near.ctx.colliders.some(({ ring }) => ring && inside(ring, -335, 424)))
  assert.deepEqual(city.buildings.filter((b) => b.id === site.id), [])
})

test('only the rebuilt front of Maarja kirik has lit windows', () => {
  const { near } = checkLandmark(maarjaChurch, site, { top: 82.4, outside: 3.2 })
  const { win, position } = near.ctx.window
  /** Metres behind the front. */
  const places = (lit) => win.flatMap((v, i) => (i % 4 === 3 && v > 0.1 === lit ? [i >> 2] : [])).map((k) => (position[k * 3] + 347.05) * 0.4657 + (position[k * 3 + 2] - 402.05) * 0.885)
  assert.ok(places(true).length > 0 && places(false).length > 0)
  assert.ok(Math.max(...places(true)) < 9.4)
  assert.ok(Math.min(...places(false)) > 9.4)
})
