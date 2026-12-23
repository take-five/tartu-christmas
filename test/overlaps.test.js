import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withSteps, withoutCovered } from '../src/geo/overlaps.js'

const house = (id, x, size, rest) => ({ id, ring: [[x, 0], [x + size, 0], [x + size, size], [x, size]], base: 0, ...rest })
const large = house(1, 0, 20, { height: 10, roof: {} })
const kept = (...houses) => withoutCovered(houses).map(({ id }) => id)

test('a house inside a larger measured house is left out', () => {
  assert.deepEqual(kept(large, house(2, 0, 6, { height: 5 }), house(3, 8, 6)), [1])
})

test('a house stays when it is higher, beside the larger one, or when the larger one has no measured roof', () => {
  assert.deepEqual(kept(large, house(2, 0, 6, { height: 12 }), house(3, 17, 6), house(4, 30, 6)), [1, 2, 3, 4])
  assert.deepEqual(kept({ ...large, roof: undefined }, house(2, 0, 6)), [1, 2])
})

test('neighbours stand in different planes, and houses apart from each other on their outlines', () => {
  const [a, b, c, far] = withSteps([house(1, 0, 6), house(2, 6, 6), house(3, 12, 6), house(4, 50, 6)]).map(({ step }) => step)
  assert.ok(Math.abs(a - b) >= 0.008 && Math.abs(b - c) >= 0.008)
  assert.equal(far, 0)
})
