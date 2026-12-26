import test from 'node:test'
import assert from 'node:assert/strict'
import { closeUp, distanceTo } from '../../src/bus/closeUp.js'

/** A bus that looks to the north, with its right side to the east. */
const busAt = (x, z) => ({ place: { x, z, dx: 0, dz: -1 }, pose: {} })
const [a, b] = [busAt(0, 0), busAt(20, 0)]

test('the distance to a bus is that to its walls', () => {
  assert.ok(Math.abs(distanceTo(a, 4.275, 2) - 3) < 1e-9)
  assert.equal(distanceTo(a, 0.5, -3), 0)
  assert.ok(Math.abs(distanceTo(a, 0, -7.7) - 2) < 1e-9)
})

test('one bus has the detailed cabin: that of the player, or the one beside the player', () => {
  assert.equal(closeUp([a, b], { x: 20, z: 0 }, a, null), a)
  assert.equal(closeUp([a, b], { x: 18, z: 0 }, null, null), b)
  assert.equal(closeUp([a, b], { x: 10, z: 0 }, null, a), null)
  assert.equal(closeUp([{ ...a, pose: null }], { x: 2, z: 0 }, null, null), null)
})

test('a bus keeps the detailed cabin a little longer than it needs to get it', () => {
  const place = { x: 1.275 + 4.8, z: 0 }
  assert.equal(closeUp([a, b], place, null, null), null)
  assert.equal(closeUp([a, b], place, null, a), a)
})
