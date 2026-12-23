import test from 'node:test'
import assert from 'node:assert/strict'
import { openHouses } from '../support/houseHoles.js'

test('no house has a hole in its walls or roof, far', () => {
  assert.deepEqual(openHouses({ near: false, part: 0, parts: 1 }), [])
})
