import test from 'node:test'
import assert from 'node:assert/strict'
import { openHouses } from '../support/houseHoles.js'

test('no house has a hole in its walls or roof, near, part 1 of 2', () => {
  assert.deepEqual(openHouses({ near: true, part: 0, parts: 2 }), [])
})
