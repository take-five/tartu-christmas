import test from 'node:test'
import assert from 'node:assert/strict'
import { place } from '../src/square/layout.js'
import { Sight } from '../src/square/sight.js'
import { loadCity } from './centre.js'

const { buildingLookup } = loadCity()
const from = (x, y, z) => {
  const sight = new Sight(buildingLookup)
  for (let i = 0; i < 20; i++) sight.update({ x, y, z })
  return [sight.market, sight.people]
}

test('the market and its people are drawn only where they can be seen', () => {
  const [x, z] = place(40, 0)
  assert.deepEqual(from(x, 1.7, z), [true, true], 'on the square')
  assert.deepEqual(from(-10, 1.5, -37), [true, true], 'in the opening of Rüütli street')
  assert.deepEqual(from(170, -1, -64), [true, true], 'at the river')
  assert.deepEqual(from(215, 46, -122), [true, true], 'above the roofs')
  assert.deepEqual(from(-122, 1.8, -152), [true, false], 'behind the houses at the University')
  assert.deepEqual(from(-384, 27, -48), [false, false], 'at the cathedral')
})
