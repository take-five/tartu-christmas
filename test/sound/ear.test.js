import test from 'node:test'
import assert from 'node:assert/strict'
import { hear } from '../../src/sound/ear.js'

// The player looks to the north, towards -z, so the east is on the right.
const ear = { x: 0, y: 0, z: 0, yaw: 0 }
const at = (x, z, from = ear) => hear(from, { x, y: 0, z, near: 5, reach: 100 })

test('a sound is on the side where its source is', () => {
  assert.ok(at(20, 0).pan > 0.5)
  assert.ok(at(-20, 0).pan < -0.5)
  assert.ok(Math.abs(at(0, -20).pan) < 1e-9)
  assert.ok(at(20, 0, { ...ear, yaw: Math.PI }).pan < -0.5)
})

test('a far sound is quieter and duller, and is silent at its reach', () => {
  const [near, middle, far, out] = [3, 20, 60, 100].map((d) => at(d, 0))
  assert.equal(near.gain, 1)
  assert.ok(near.gain > middle.gain && middle.gain > far.gain && far.gain > 0)
  assert.ok(near.cutoff > middle.cutoff && middle.cutoff > far.cutoff)
  assert.equal(out.gain, 0)
})
