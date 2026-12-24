import test from 'node:test'
import assert from 'node:assert/strict'
import { loadCity } from '../centre.js'
import { walkerIn } from '../support/walk.js'

const walker = walkerIn(loadCity())
const hold = (w, code, seconds) => {
  w.held.add(code)
  for (let t = 0; t < seconds * 60; t++) w.update(1 / 60)
  w.held.delete(code)
}

test('Q turns to the left and R to the right, and the place stays', () => {
  const w = walker(0, 0)
  const { x, z, yaw } = w
  hold(w, 'KeyQ', 1)
  assert.ok(w.yaw - yaw > 1.2 && w.yaw - yaw < 1.7)
  hold(w, 'KeyR', 2)
  assert.ok(w.yaw < yaw - 1)
  assert.deepEqual([w.x, w.z], [x, z])
})

test('the keys turn a passenger too, and the seat stays', () => {
  const w = walker(0, 0)
  const seat = { x: 0, y: 2, z: 0 }
  w.sit(seat, 0, { place: { x: 0, z: 0, dx: 0, dz: -1 }, pose: { y: 0, pitch: 0, roll: 0 } })
  hold(w, 'KeyQ', 1)
  assert.ok(w.yaw > 1.2)
  assert.equal(w.seat, seat)
})

test('the view does not turn without a key', () => {
  const w = walker(0, 0)
  const { yaw } = w
  hold(w, 'KeyW', 1)
  assert.equal(w.yaw, yaw)
})
