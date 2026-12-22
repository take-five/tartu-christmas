import test from 'node:test'
import assert from 'node:assert/strict'
import { crowdAround } from '../../src/sound/Crowd.js'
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

const ring = (count, r) => Array.from({ length: count }, (_, i) => ({ x: r * Math.cos(i), y: 0, z: r * Math.sin(i) }))

test('many people murmur, a single one hardly does, and nobody makes no sound', () => {
  const [none, one, crowd] = [[], ring(1, 3), ring(40, 8)].map((people) => crowdAround(ear, people).level)
  assert.equal(none, 0)
  assert.ok(one < 0.03)
  assert.ok(crowd > 0.6 && crowd <= 1)
  assert.ok(crowdAround(ear, ring(40, 60)).level < 0.05)
})

test('the murmur comes from the side of the crowd', () => {
  const people = ring(30, 4).map((p) => ({ ...p, x: p.x + 15 }))
  assert.ok(crowdAround(ear, people).pan > 0.3)
})
