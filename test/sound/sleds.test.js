import test from 'node:test'
import assert from 'node:assert/strict'
import { sledsHeard } from '../../src/sound/Sleds.js'

const ear = { x: 0, y: 1.7, z: 0, yaw: 0 }

test('the two loudest sleds are heard, a quick one more than a slow one', () => {
  const sleds = [{ order: 1, x: 5, y: 0, z: 0, v: 6 }, { order: 2, x: 5, y: 0, z: 0, v: 2 }, { order: 3, x: -12, y: 0, z: 0, v: 6 }, { order: 4, x: 60, y: 0, z: 0, v: 6 }]
  const heard = sledsHeard(ear, sleds)
  assert.equal(heard.length, 2)
  assert.equal(heard[0].key, 1)
  assert.ok(heard[0].pan > 0 && heard[0].gain > heard[1].gain)
})

test('a sled that stands or is far away makes no sound', () => {
  assert.deepEqual(sledsHeard(ear, [{ order: 1, x: 3, y: 0, z: 0, v: 0 }, { order: 2, x: 0, y: 0, z: 46, v: 7 }]), [])
})
