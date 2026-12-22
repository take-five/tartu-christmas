import test from 'node:test'
import assert from 'node:assert/strict'
import { waterNear, windOf } from '../../src/sound/Air.js'
import { loadCity } from '../centre.js'

test('the wind is stronger in a flight at every moment', () => {
  for (let t = 0; t < 100; t += 0.5) {
    assert.ok(windOf(t, 40, 24).gain > 3 * windOf(t, 0, 0).gain)
    assert.ok(windOf(t, 0, 0).gain > 0.01)
  }
})

test('the river is heard at its bank and not on the square', () => {
  const { water } = loadCity().terrain
  const near = waterNear(water, 160, -61)
  assert.ok(near.distance <= 16 && near.x > 160)
  assert.equal(waterNear(water, 20, 0), null)
})
